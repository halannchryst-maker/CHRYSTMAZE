import type { BubbleType, CharacterId, CharacterProfile, DecorThemeId, DifficultyConfig, DifficultyId } from './types';

export const TILE_SIZE = 48;
export const PLAYER_SIZE = 34;
export const PLAYER_BASE_SPEED = 215; // px/s
export const BEST_SCORE_KEY = 'labyrinthe_bulles_best_score';
export const THEME_STORAGE_KEY = 'chrystmaze_decor_theme';

export interface DecorThemeMeta {
  id: DecorThemeId;
  label: string;
  accent: string;
  swatch: string;
  desc: string;
}

export const DECOR_THEMES: DecorThemeMeta[] = [
  { id: 'classic', label: 'Classique', accent: '#f59e0b', swatch: '#64748b', desc: 'Sanctuaire de pierre & or (Chevalier)' },
  { id: 'horror', label: 'Crypte Maudite', accent: '#ef4444', swatch: '#7f1d1d', desc: 'Crânes, bougies & runes d’ombre (Sorcier)' },
  { id: 'ice', label: 'Palais de Glace', accent: '#38bdf8', swatch: '#0284c7', desc: 'Givre, cristaux & lune pâle (Sorcière)' },
  { id: 'magma', label: 'Forge Volcanique', accent: '#f97316', swatch: '#9a3412', desc: 'Basalte, lave & braises (Mercenaire)' },
  { id: 'emerald', label: 'Temple Englouti', accent: '#34d399', swatch: '#047857', desc: 'Mousse, lianes & lucioles (Archer)' },
  { id: 'cyber', label: 'Citadelle Néon', accent: '#06b6d4', swatch: '#0891b2', desc: 'Acier, circuits & LED cyan (Robot)' },
  { id: 'astral', label: 'Palais des Songes', accent: '#e879f9', swatch: '#9333ea', desc: 'Nacre, prismes & poussière d’étoiles (Magicienne)' },
];

export const DECOR_THEME_BY_ID: Record<DecorThemeId, DecorThemeMeta> = DECOR_THEMES.reduce(
  (acc, t) => {
    acc[t.id] = t;
    return acc;
  },
  {} as Record<DecorThemeId, DecorThemeMeta>,
);

/** Unique 1-to-1 classic theme matched to each character's universe. */
export const CHARACTER_CLASSIC_THEME: Record<CharacterId, DecorThemeId> = {
  Chevalier: 'classic',
  Sorcier: 'horror',
  Sorciere: 'ice',
  Mercenaire: 'magma',
  Archer: 'emerald',
  Robot: 'cyber',
  Magicienne: 'astral',
};

export const CHARACTERS: CharacterProfile[] = [
  {
    id: 'Sorcier',
    label: 'Sorcier',
    image: '/assets/characters/perso1.jpg',
    accent: '#38bdf8',
    role: 'Éclaireur',
    bonusLabel: 'Lumière de torche accrue',
    speedMult: 1.0,
    maxHp: 3,
    fireCooldown: 0.48,
    lightBonus: 45,
    magnetRadius: 0,
    projectileSpeed: 420,
    projectileColor: '#38bdf8',
    freezeHit: false,
    shieldRecharge: 18,
    abilityName: 'Flash solaire',
    abilityDesc: 'Révèle largement le labyrinthe pendant 4 s',
    abilityCooldown: 9,
  },
  {
    id: 'Archer',
    label: 'Archer',
    image: '/assets/characters/perso2.jpg',
    accent: '#34d399',
    role: 'Tireur rapide',
    bonusLabel: 'Cadence rapide et tir véloce',
    speedMult: 1.05,
    maxHp: 3,
    fireCooldown: 0.28,
    lightBonus: 0,
    magnetRadius: 0,
    projectileSpeed: 540,
    projectileColor: '#34d399',
    freezeHit: false,
    shieldRecharge: 18,
    abilityName: 'Flèche perforante',
    abilityDesc: 'Traverse les murs et transperce les ennemis (2 dégâts)',
    abilityCooldown: 6,
  },
  {
    id: 'Mercenaire',
    label: 'Mercenaire',
    image: '/assets/characters/perso3.jpg',
    accent: '#f59e0b',
    role: 'Agile',
    bonusLabel: 'Vitesse de déplacement +18%',
    speedMult: 1.18,
    maxHp: 3,
    fireCooldown: 0.42,
    lightBonus: 10,
    magnetRadius: 0,
    projectileSpeed: 450,
    projectileColor: '#fbbf24',
    freezeHit: false,
    shieldRecharge: 17,
    abilityName: 'Dash éclair',
    abilityDesc: 'Bond rapide avec invincibilité brève',
    abilityCooldown: 5,
  },
  {
    id: 'Sorciere',
    label: 'Sorcière',
    image: '/assets/characters/perso4.jpg',
    accent: '#c084fc',
    role: 'Givrante',
    bonusLabel: 'Ses tirs ralentissent les ennemis',
    speedMult: 1.02,
    maxHp: 3,
    fireCooldown: 0.45,
    lightBonus: 15,
    magnetRadius: 0,
    projectileSpeed: 430,
    projectileColor: '#c084fc',
    freezeHit: true,
    shieldRecharge: 18,
    abilityName: 'Onde de givre',
    abilityDesc: 'Gèle et blesse les ennemis autour d’elle',
    abilityCooldown: 10,
  },
  {
    id: 'Robot',
    label: 'Robot',
    image: '/assets/characters/perso5.jpg',
    accent: '#60a5fa',
    role: 'Blindé',
    bonusLabel: '4 PV et bouclier rechargé plus vite',
    speedMult: 0.96,
    maxHp: 4,
    fireCooldown: 0.38,
    lightBonus: 20,
    magnetRadius: 0,
    projectileSpeed: 480,
    projectileColor: '#60a5fa',
    freezeHit: false,
    shieldRecharge: 11,
    abilityName: 'Impulsion',
    abilityDesc: 'Réactive le bouclier et détruit les tirs proches',
    abilityCooldown: 11,
  },
  {
    id: 'Chevalier',
    label: 'Chevalier',
    image: '/assets/characters/perso6.jpg',
    accent: '#f87171',
    role: 'Résistant',
    bonusLabel: '5 points de vie au départ',
    speedMult: 0.94,
    maxHp: 5,
    fireCooldown: 0.5,
    lightBonus: 10,
    magnetRadius: 0,
    projectileSpeed: 410,
    projectileColor: '#fb7185',
    freezeHit: false,
    shieldRecharge: 15,
    abilityName: 'Charge vaillante',
    abilityDesc: 'Fonce bouclier levé et blesse les ennemis touchés',
    abilityCooldown: 8,
  },
  {
    id: 'Magicienne',
    label: 'Magicienne',
    image: '/assets/characters/perso7.jpg',
    accent: '#2dd4bf',
    role: 'Collectrice',
    bonusLabel: 'Attire les bulles à proximité',
    speedMult: 1.04,
    maxHp: 3,
    fireCooldown: 0.44,
    lightBonus: 25,
    magnetRadius: 96,
    projectileSpeed: 440,
    projectileColor: '#2dd4bf',
    freezeHit: false,
    shieldRecharge: 17,
    abilityName: 'Vortex de bulles',
    abilityDesc: 'Attire les bulles lointaines et booste la vitesse',
    abilityCooldown: 9,
  },
];

export const CHARACTER_BY_ID: Record<CharacterId, CharacterProfile> = CHARACTERS.reduce(
  (acc, profile) => {
    acc[profile.id] = profile;
    return acc;
  },
  {} as Record<CharacterId, CharacterProfile>,
);

export const DIFFICULTIES: DifficultyConfig[] = [
  {
    id: 'facile',
    label: 'Facile',
    cols: 27,
    rows: 19,
    baseEnemies: 3,
    enemySpeed: 88,
    enemyVision: 220,
    enemyShootCooldown: 2.8,
    lightRadius: 245,
    darknessAlpha: 0.62,
    bubbleQuotaRatio: 0.45,
  },
  {
    id: 'normale',
    label: 'Normale',
    cols: 33,
    rows: 23,
    baseEnemies: 4,
    enemySpeed: 112,
    enemyVision: 270,
    enemyShootCooldown: 2.1,
    lightRadius: 210,
    darknessAlpha: 0.7,
    bubbleQuotaRatio: 0.55,
  },
  {
    id: 'difficile',
    label: 'Difficile',
    cols: 39,
    rows: 27,
    baseEnemies: 6,
    enemySpeed: 132,
    enemyVision: 320,
    enemyShootCooldown: 1.55,
    lightRadius: 185,
    darknessAlpha: 0.77,
    bubbleQuotaRatio: 0.65,
  },
];

export const DIFFICULTY_BY_ID: Record<DifficultyId, DifficultyConfig> = DIFFICULTIES.reduce(
  (acc, cfg) => {
    acc[cfg.id] = cfg;
    return acc;
  },
  {} as Record<DifficultyId, DifficultyConfig>,
);

export const BUBBLE_META: Record<
  BubbleType,
  { color: string; glow: string; label: string; points: number }
> = {
  point: { color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.45)', label: '+15', points: 15 },
  bonus: { color: '#34d399', glow: 'rgba(52, 211, 153, 0.45)', label: 'Vitesse +', points: 25 },
  malus: { color: '#f87171', glow: 'rgba(248, 113, 113, 0.45)', label: 'Ralenti', points: 10 },
  lumiere: { color: '#fbbf24', glow: 'rgba(251, 191, 36, 0.5)', label: 'Lumière +', points: 20 },
  gel: { color: '#67e8f9', glow: 'rgba(103, 232, 249, 0.5)', label: 'Gel 4s', points: 30 },
  piege: { color: '#e879f9', glow: 'rgba(232, 121, 249, 0.5)', label: 'Piège +1', points: 20 },
  cle: { color: '#facc15', glow: 'rgba(250, 204, 21, 0.72)', label: 'Fragment de clé', points: 45 },
};
