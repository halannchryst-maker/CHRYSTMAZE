import { describe, expect, it } from 'vitest';
import {
  createEmptyCustomLevel,
  exportCustomLevelJson,
  importCustomLevelJson,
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
});
