import { describe, expect, it } from 'vitest';
import {
  createEmptyCustomLevel,
  exportCustomLevelJson,
  importCustomLevelJson,
  MAX_CUSTOM_COLS,
  MAX_CUSTOM_JSON_BYTES,
  MAX_CUSTOM_ROWS,
  validateCustomLevel,
} from '../customLevel';

describe('Custom level editor schema & validation', () => {
  it('creates a valid playable default level', () => {
    const level = createEmptyCustomLevel('Chambre Test', 13, 9);
    const validation = validateCustomLevel(level);
    expect(validation.valid).toBe(true);
    expect(validation.errors).toHaveLength(0);
  });

  it('rejects a level whose exit or key is walled off', () => {
    const level = createEmptyCustomLevel('Murée', 11, 9);
    for (let r = 1; r < level.rows - 1; r++) {
      level.grid[r][5] = 1;
    }
    const validation = validateCustomLevel(level);
    expect(validation.valid).toBe(false);
    expect(validation.errors.length).toBeGreaterThan(0);
  });

  it('round-trips JSON export/import safely', () => {
    const original = createEmptyCustomLevel('Exportable', 15, 11);
    const json = exportCustomLevelJson(original);
    const res = importCustomLevelJson(json);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.level.name).toBe('Exportable');
      expect(res.level.cols).toBe(15);
      expect(res.level.rows).toBe(11);
      expect(validateCustomLevel(res.level).valid).toBe(true);
    }
    expect(importCustomLevelJson('{}').ok).toBe(false);
  });

  it('rejects oversized JSON payloads and oversized grids', () => {
    const huge = ' '.repeat(MAX_CUSTOM_JSON_BYTES + 1);
    expect(importCustomLevelJson(huge).ok).toBe(false);

    const tooWideCols = MAX_CUSTOM_COLS + 2;
    const tooWideGrid = Array.from({ length: 9 }, () => Array(tooWideCols).fill(0));
    expect(
      importCustomLevelJson(
        JSON.stringify({ name: 'Large', cols: tooWideCols, rows: 9, grid: tooWideGrid }),
      ).ok,
    ).toBe(false);

    const tooTallRows = MAX_CUSTOM_ROWS + 2;
    const tooTallGrid = Array.from({ length: tooTallRows }, () => Array(11).fill(0));
    expect(
      importCustomLevelJson(
        JSON.stringify({ name: 'Haut', cols: 11, rows: tooTallRows, grid: tooTallGrid }),
      ).ok,
    ).toBe(false);
  });

  it('enforces solid border walls while preserving exit tiles and clamping entrance inside', () => {
    const level = createEmptyCustomLevel('Frontières', 11, 9);
    // Open borders on top/left/bottom and put entrance out of bounds
    level.grid[0][3] = 0;
    level.grid[4][0] = 0;
    level.grid[level.rows - 1][5] = 0;
    level.entrance = { row: 0, col: 0 };

    const res = importCustomLevelJson(JSON.stringify(level));
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.level.grid[0][3]).toBe(1);
      expect(res.level.grid[4][0]).toBe(1);
      expect(res.level.grid[res.level.rows - 1][5]).toBe(1);
      // Exit tiles (value 2) on right border must remain preserved
      expect(res.level.exitTiles.length).toBeGreaterThan(0);
      for (const exit of res.level.exitTiles) {
        expect(res.level.grid[exit.row][exit.col]).toBe(2);
      }
      // Entrance clamped strictly inside borders
      expect(res.level.entrance.row).toBeGreaterThanOrEqual(1);
      expect(res.level.entrance.row).toBeLessThanOrEqual(res.level.rows - 2);
      expect(res.level.entrance.col).toBeGreaterThanOrEqual(1);
      expect(res.level.entrance.col).toBeLessThanOrEqual(res.level.cols - 2);
    }
  });
});
