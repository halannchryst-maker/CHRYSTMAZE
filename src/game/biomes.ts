import type { DecorThemeId } from './types';

export interface BiomeTint {
  floorOverlay: string;
  wallOverlay: string;
  wallCap: string;
  fogColor: string;
}

export const BIOMES: BiomeTint[] = [
  { floorOverlay: 'rgba(11, 14, 20, 0.42)', wallOverlay: 'rgba(18, 22, 30, 0.28)', wallCap: '#475569', fogColor: '11, 14, 20' },
  { floorOverlay: 'rgba(10, 28, 42, 0.46)', wallOverlay: 'rgba(14, 34, 52, 0.30)', wallCap: '#38bdf8', fogColor: '8, 18, 28' },
  { floorOverlay: 'rgba(38, 18, 14, 0.44)', wallOverlay: 'rgba(42, 22, 18, 0.28)', wallCap: '#f59e0b', fogColor: '20, 10, 10' },
  { floorOverlay: 'rgba(10, 32, 28, 0.46)', wallOverlay: 'rgba(12, 38, 32, 0.30)', wallCap: '#34d399', fogColor: '8, 20, 18' },
];

export const THEME_BIOMES: Record<Exclude<DecorThemeId, 'classic'>, BiomeTint> = {
  horror: { floorOverlay: 'rgba(14, 16, 18, 0.22)', wallOverlay: 'rgba(18, 16, 20, 0.18)', wallCap: '#7f1d1d', fogColor: '8, 8, 12' },
  ice: { floorOverlay: 'rgba(14, 62, 108, 0.34)', wallOverlay: 'rgba(56, 138, 198, 0.28)', wallCap: '#7dd3fc', fogColor: '8, 22, 40' },
  magma: { floorOverlay: 'rgba(48, 14, 8, 0.30)', wallOverlay: 'rgba(36, 12, 10, 0.26)', wallCap: '#f97316', fogColor: '22, 8, 6' },
  emerald: { floorOverlay: 'rgba(8, 52, 38, 0.34)', wallOverlay: 'rgba(14, 66, 48, 0.28)', wallCap: '#34d399', fogColor: '6, 22, 16' },
};

export function resolveBiomeTint(theme: DecorThemeId, level: number): BiomeTint {
  if (theme !== 'classic') return THEME_BIOMES[theme];
  const idx = Math.max(0, level - 1) % BIOMES.length;
  return BIOMES[idx];
}
