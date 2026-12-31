import { describe, expect, it } from 'vitest';
import { BIOMES, THEME_BIOMES, resolveBiomeTint } from '../biomes';

describe('Biome tint resolution', () => {
  it('cycles classic biomes by level index safely', () => {
    expect(resolveBiomeTint('classic', 1)).toBe(BIOMES[0]);
    expect(resolveBiomeTint('classic', 2)).toBe(BIOMES[1]);
    expect(resolveBiomeTint('classic', 5)).toBe(BIOMES[0]);
    expect(resolveBiomeTint('classic', 0)).toBe(BIOMES[0]);
  });

  it('returns dedicated biome tint for themed modes', () => {
    expect(resolveBiomeTint('horror', 3)).toBe(THEME_BIOMES.horror);
    expect(resolveBiomeTint('ice', 1)).toBe(THEME_BIOMES.ice);
    expect(resolveBiomeTint('magma', 2)).toBe(THEME_BIOMES.magma);
    expect(resolveBiomeTint('emerald', 4)).toBe(THEME_BIOMES.emerald);
  });
});
