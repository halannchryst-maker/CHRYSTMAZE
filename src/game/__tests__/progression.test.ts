import { describe, expect, it } from 'vitest';
import { DIFFICULTIES } from '../config';
import {
  CAMPAIGN_LEVELS,
  CAMPAIGN_LEVEL_COUNT,
  CHAPTERS,
  getChapterProgress,
  getChapterUnlockRequirement,
  getLevelSpec,
  getLevelsForChapter,
  isChapterComplete,
} from '../levels';
import { computeDistanceMap, generateValidatedMaze, validateMaze } from '../maze';
import type { LevelProgress } from '../types';

describe('Campaign chapters, pacing curve & validated maze generation', () => {
  it('structures 5 cohesive chapters totaling 30 distinct levels plus endless scaling', () => {
    expect(CHAPTERS).toHaveLength(5);
    expect(CAMPAIGN_LEVEL_COUNT).toBe(30);
    expect(CAMPAIGN_LEVELS).toHaveLength(30);

    for (const ch of CHAPTERS) {
      const levels = getLevelsForChapter(ch.id);
      expect(levels).toHaveLength(6);
      // Every chapter includes a breathing level and ends with a chapter boss
      expect(levels.some((l) => l.phase === 'breathing')).toBe(true);
      expect(levels[5].isChapterBoss).toBe(true);
      expect(levels[5].objective).toBe('guardian');
      if (ch.number === 1) {
        expect(levels[0].phase).toBe('discovery');
        expect(getChapterUnlockRequirement(ch)).toBeNull();
      } else {
        expect(levels[0].phase).toBe('renewal');
        expect(getChapterUnlockRequirement(ch)).toContain(`chapitre ${ch.number - 1}`);
      }
    }

    // Endless depths beyond level 30 remain fairly capped & playable
    for (let lvl = 31; lvl <= 42; lvl++) {
      const spec = getLevelSpec(lvl);
      expect(spec.isEndless).toBe(true);
      expect(spec.enemySpeedMult).toBeLessThanOrEqual(1.42);
      expect(spec.lightMult).toBeGreaterThanOrEqual(0.74);
      expect(spec.gridBonusCols).toBeLessThanOrEqual(8);
    }
  });

  it('produces varied objectives and non-monotonic breathing difficulty curve', () => {
    const objectives = new Set(CAMPAIGN_LEVELS.map((l) => l.objective));
    expect(objectives.size).toBeGreaterThanOrEqual(4);

    // Ensure breathing recovery dips below surrounding challenge levels
    for (const ch of CHAPTERS) {
      const levels = getLevelsForChapter(ch.id);
      const breathing = levels.find((l) => l.phase === 'breathing');
      const challenge = levels.find((l) => l.phase === 'challenge');
      expect(breathing).toBeDefined();
      expect(challenge).toBeDefined();
      expect(breathing!.enemySpeedMult).toBeLessThan(challenge!.enemySpeedMult);
      expect(breathing!.lightMult).toBeGreaterThan(challenge!.lightMult);
    }
  });

  it('validates generated mazes across all 30 campaign levels × 3 difficulties with guaranteed solvability', () => {
    for (const diff of DIFFICULTIES) {
      for (let lvl = 1; lvl <= CAMPAIGN_LEVEL_COUNT; lvl++) {
        const spec = getLevelSpec(lvl);
        const { maze, validation } = generateValidatedMaze({
          level: lvl,
          cols: Math.min(47, diff.cols + spec.gridBonusCols),
          rows: Math.min(33, diff.rows + spec.gridBonusRows),
          seedOffset: 7331 + lvl * 31,
          loopFactor: spec.loopFactor,
          minPathRatio: spec.minPathRatio,
          requiredFloorCells: 48 + Math.max(0, spec.enemyCountDelta) * 4,
        });

        expect(validation.valid).toBe(true);
        expect(validation.errors).toHaveLength(0);
        expect(validation.reachableCount).toBeGreaterThanOrEqual(48);
        expect(validation.shortestPathLen ?? 0).toBeGreaterThanOrEqual(10);

        const check = validateMaze(maze);
        expect(check.valid).toBe(true);
        const dist = computeDistanceMap(maze);
        const exitDist = maze.exitTiles
          .map((t) => dist[t.row * maze.cols + t.col])
          .filter((d) => d >= 0);
        expect(exitDist.length).toBeGreaterThan(0);
      }
    }
  });

  it('handles boss, rare, and extreme small-grid constraints via safe fallback', () => {
    const { maze, validation } = generateValidatedMaze({
      level: 30,
      cols: 11,
      rows: 9,
      seedOffset: 99999,
      loopFactor: 0.2,
      minPathRatio: 0.79, // deliberately strict to trigger fallback cleanly
      requiredFloorCells: 999,
      maxAttempts: 3,
    });
    expect(validation.usedFallback).toBe(true);
    expect(validateMaze(maze).valid).toBe(true);
  });

  it('tracks chapter progress and completion independently per difficulty', () => {
    const levels: Record<string, LevelProgress> = {};
    const ch1 = CHAPTERS[0];
    for (let lvl = ch1.startLevel; lvl <= ch1.endLevel; lvl++) {
      levels[`normale:${lvl}`] = {
        completed: true,
        stars: lvl === ch1.endLevel ? 3 : 2,
        bestTimeSec: 45,
        bestScore: 500,
        plays: 1,
      };
    }

    expect(isChapterComplete(levels, 'normale', ch1)).toBe(true);
    expect(isChapterComplete(levels, 'difficile', ch1)).toBe(false);

    const prog = getChapterProgress(levels, 'normale', ch1);
    expect(prog.completed).toBe(6);
    expect(prog.total).toBe(6);
    expect(prog.stars).toBe(13);
    expect(prog.maxStars).toBe(18);
  });

  it('uses corrected French spelling and grammatical guardian boss names', () => {
    for (const lvl of CAMPAIGN_LEVELS) {
      expect(lvl.name).not.toContain('Mirroir');
    }
    expect(CAMPAIGN_LEVELS.some((l) => l.name.includes('Miroir de Glace'))).toBe(true);

    const bossNames = CAMPAIGN_LEVELS.map((l) => getLevelSpec(l.level).bossName);
    expect(bossNames).toContain('Gardien de la Crypte');
    expect(bossNames).toContain('Gardien de la Forge');
    for (const name of bossNames) {
      expect(name).not.toMatch(/Gardien du (Forge|Crypte)\b/);
    }
  });
});
