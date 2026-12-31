import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BUBBLE_META,
  CHARACTER_BY_ID,
  CHARACTER_CLASSIC_THEME,
  CHARACTERS,
  DECOR_THEME_BY_ID,
  DECOR_THEMES,
  DIFFICULTIES,
  DIFFICULTY_BY_ID,
  PLAYER_BASE_SPEED,
  PLAYER_SIZE,
  TILE_SIZE,
} from '../config';

describe('Game configuration integrity', () => {
  it('defines 7 distinct playable heroes with existing portrait assets', () => {
    expect(CHARACTERS).toHaveLength(7);
    const ids = new Set(CHARACTERS.map((c) => c.id));
    const abilities = new Set(CHARACTERS.map((c) => c.abilityName));
    expect(ids.size).toBe(7);
    expect(abilities.size).toBe(7);

    for (const hero of CHARACTERS) {
      expect(CHARACTER_BY_ID[hero.id]).toBe(hero);
      expect(hero.maxHp).toBeGreaterThanOrEqual(3);
      expect(hero.speedMult).toBeGreaterThan(0.5);
      expect(hero.fireCooldown).toBeGreaterThan(0);
      expect(hero.projectileSpeed).toBeGreaterThan(0);
      expect(hero.shieldRecharge).toBeGreaterThan(0);
      expect(hero.abilityCooldown).toBeGreaterThan(0);

      const diskPath = path.resolve(process.cwd(), 'public', hero.image.replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing hero portrait: ${hero.image}`).toBe(true);
    }
  });

  it('defines 3 progressive difficulties with valid odd maze dimensions', () => {
    expect(DIFFICULTIES.map((d) => d.id)).toEqual(['facile', 'normale', 'difficile']);
    expect(PLAYER_SIZE).toBeLessThan(TILE_SIZE);
    expect(PLAYER_BASE_SPEED).toBeGreaterThan(0);

    for (const diff of DIFFICULTIES) {
      expect(DIFFICULTY_BY_ID[diff.id]).toBe(diff);
      expect(diff.cols % 2).toBe(1);
      expect(diff.rows % 2).toBe(1);
      expect(diff.baseEnemies).toBeGreaterThan(0);
      expect(diff.enemySpeed).toBeGreaterThan(0);
      expect(diff.darknessAlpha).toBeGreaterThan(0);
      expect(diff.darknessAlpha).toBeLessThan(1);
    }
    expect(DIFFICULTIES[0].baseEnemies).toBeLessThanOrEqual(DIFFICULTIES[1].baseEnemies);
    expect(DIFFICULTIES[1].baseEnemies).toBeLessThanOrEqual(DIFFICULTIES[2].baseEnemies);
    expect(DIFFICULTIES[0].enemySpeed).toBeLessThan(DIFFICULTIES[2].enemySpeed);
  });

  it('defines 7 visual themes uniquely matched to the 7 heroes and all 7 bubble types', () => {
    expect(DECOR_THEMES).toHaveLength(7);
    for (const theme of DECOR_THEMES) {
      expect(DECOR_THEME_BY_ID[theme.id]).toBe(theme);
    }
    const assignedThemes = new Set(CHARACTERS.map((hero) => CHARACTER_CLASSIC_THEME[hero.id]));
    expect(assignedThemes.size).toBe(7);
    for (const hero of CHARACTERS) {
      expect(DECOR_THEME_BY_ID[CHARACTER_CLASSIC_THEME[hero.id]]).toBeDefined();
    }

    const expectedBubbles = ['point', 'bonus', 'malus', 'lumiere', 'gel', 'piege', 'cle'] as const;
    for (const type of expectedBubbles) {
      expect(BUBBLE_META[type].points).toBeGreaterThan(0);
      expect(BUBBLE_META[type].label.length).toBeGreaterThan(0);
    }
  });
});
