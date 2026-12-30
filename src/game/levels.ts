export interface LevelMeta {
  level: number;
  name: string;
}

export const CAMPAIGN_LEVELS: LevelMeta[] = [
  { level: 1, name: 'Seuil des Ombres' },
  { level: 2, name: 'Galerie Murmurante' },
  { level: 3, name: 'Salle des Échos' },
  { level: 4, name: 'Crypte des Clés' },
  { level: 5, name: 'Bastion du Gardien' },
  { level: 6, name: 'Couloir d’Obsidienne' },
  { level: 7, name: 'Carrefour Brumeux' },
  { level: 8, name: 'Voûte des Pièges' },
  { level: 9, name: 'Sanctuaire Oublié' },
  { level: 10, name: 'Tour du Veilleur' },
  { level: 11, name: 'Abîme Doré' },
  { level: 12, name: 'Grande Porte Finale' },
];

export const CAMPAIGN_LEVEL_COUNT = CAMPAIGN_LEVELS.length;

export function getLevelName(level: number): string {
  const safeLevel = Math.max(1, Math.floor(level));
  const meta = CAMPAIGN_LEVELS.find((l) => l.level === safeLevel);
  return meta ? meta.name : `Profondeur ${safeLevel}`;
}
