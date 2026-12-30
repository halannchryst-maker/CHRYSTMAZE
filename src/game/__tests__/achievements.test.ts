import { describe, expect, it } from 'vitest';
import { evaluateNewAchievements } from '../achievements';
import { createDefaultStats } from '../storage';

describe('Achievements evaluator', () => {
  it('unlocks matching achievements without duplicating already unlocked ones', () => {
    const stats = createDefaultStats();
    stats.totalWins = 1;
    stats.totalKeysCollected = 10;
    stats.totalBossesDefeated = 1;

    const first = evaluateNewAchievements({
      stats,
      alreadyUnlocked: [],
      levelCompletedNow: true,
      levelTimeSec: 39,
      levelDamageTaken: 0,
    });
    const ids = first.map((a) => a.id);
    expect(ids).toContain('first_escape');
    expect(ids).toContain('key_collector');
    expect(ids).toContain('boss_slayer');
    expect(ids).toContain('perfect_run');
    expect(ids).toContain('speed_runner');

    const second = evaluateNewAchievements({
      stats,
      alreadyUnlocked: ids,
      levelCompletedNow: true,
      levelTimeSec: 39,
      levelDamageTaken: 0,
    });
    expect(second).toHaveLength(0);
  });
});
