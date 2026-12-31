import { createRng } from './maze';
import type { CharacterId, DecorThemeId } from './types';

export type HeroAmbientStyle =
  | 'astral'
  | 'leaves'
  | 'embers'
  | 'shards'
  | 'sparks'
  | 'banners'
  | 'pearls';

export interface HeroDecor {
  id: string;
  name: string;
  themeHint: DecorThemeId;
  useHorrorTexture: boolean;
  isDefault?: boolean;
  floorOverlay: string;
  wallOverlay: string;
  wallCap: string;
  fogColor: string;
  stoneBase: string;
  stoneDark: string;
  stoneTrim: string;
  ambientRgb: string;
  ambientAltRgb: string;
  ambientStyle: HeroAmbientStyle;
  torchColor: string;
}

export type HeroDecorSet = [
  HeroDecor,
  HeroDecor,
  HeroDecor,
  HeroDecor,
  HeroDecor,
  HeroDecor,
  HeroDecor,
];

/**
 * Fixed canonical starting seed per hero so every user starting a new game
 * with the same character experiences the exact same opening maze, entities,
 * and decor. Progression only diverges once the player acts inside the game.
 */
export const CANONICAL_HERO_START_SEEDS: Record<CharacterId, number> = {
  Sorcier: 110473,
  Archer: 220817,
  Mercenaire: 331159,
  Sorciere: 441521,
  Robot: 551883,
  Chevalier: 662249,
  Magicienne: 772613,
};

/**
 * 49 completely distinct decors (7 per hero), strictly matching each hero's universe:
 * - Sorcier: sinistres style labyrinthe hanté
 * - Archer: forêt style Robin des Bois
 * - Mercenaire: désert
 * - Sorcière: gothique
 * - Robot: technologie futuriste
 * - Chevalier: royaume
 * - Magicienne: conte de fée
 */
export const HERO_DECORS: Record<CharacterId, HeroDecorSet> = {
  Sorcier: [
    {
      id: 'sorcier_couloir_ames_perdues',
      name: 'Couloir des Âmes Perdues',
      themeHint: 'horror',
      useHorrorTexture: true,
      floorOverlay: 'rgba(18, 10, 32, 0.50)',
      wallOverlay: 'rgba(34, 18, 56, 0.38)',
      wallCap: '#a855f7',
      fogColor: '9, 5, 16',
      stoneBase: '#3b0764',
      stoneDark: '#12051f',
      stoneTrim: '#c084fc',
      ambientRgb: '192, 132, 252',
      ambientAltRgb: '100, 116, 139',
      ambientStyle: 'astral',
      torchColor: '#a855f7',
    },
    {
      id: 'sorcier_ossuaire_brouillard',
      name: 'Ossuaire du Brouillard',
      themeHint: 'horror',
      useHorrorTexture: true,
      floorOverlay: 'rgba(20, 22, 24, 0.52)',
      wallOverlay: 'rgba(38, 40, 44, 0.40)',
      wallCap: '#cbd5e1',
      fogColor: '10, 12, 14',
      stoneBase: '#475569',
      stoneDark: '#111827',
      stoneTrim: '#e2e8f0',
      ambientRgb: '226, 232, 240',
      ambientAltRgb: '148, 163, 184',
      ambientStyle: 'astral',
      torchColor: '#cbd5e1',
    },
    {
      id: 'sorcier_geoles_spectrales',
      name: 'Geôles Spectrales',
      themeHint: 'horror',
      useHorrorTexture: true,
      floorOverlay: 'rgba(8, 28, 26, 0.50)',
      wallOverlay: 'rgba(16, 48, 44, 0.38)',
      wallCap: '#2dd4bf',
      fogColor: '4, 14, 13',
      stoneBase: '#115e59',
      stoneDark: '#042f2e',
      stoneTrim: '#99f6e4',
      ambientRgb: '94, 234, 212',
      ambientAltRgb: '52, 211, 153',
      ambientStyle: 'astral',
      torchColor: '#2dd4bf',
    },
    {
      id: 'sorcier_chapelle_squelettes',
      name: 'Chapelle des Squelettes',
      themeHint: 'horror',
      useHorrorTexture: true,
      floorOverlay: 'rgba(32, 24, 14, 0.52)',
      wallOverlay: 'rgba(54, 42, 26, 0.38)',
      wallCap: '#d6d3d1',
      fogColor: '16, 12, 8',
      stoneBase: '#57534e',
      stoneDark: '#1c1917',
      stoneTrim: '#e7e5e4',
      ambientRgb: '214, 211, 209',
      ambientAltRgb: '245, 158, 11',
      ambientStyle: 'embers',
      torchColor: '#f59e0b',
    },
    {
      id: 'sorcier_cimetiere_lune_morte',
      name: 'Cimetière de la Lune Morte',
      themeHint: 'horror',
      useHorrorTexture: true,
      floorOverlay: 'rgba(12, 16, 30, 0.54)',
      wallOverlay: 'rgba(24, 30, 52, 0.42)',
      wallCap: '#60a5fa',
      fogColor: '6, 8, 18',
      stoneBase: '#1e293b',
      stoneDark: '#020617',
      stoneTrim: '#93c5fd',
      ambientRgb: '147, 197, 253',
      ambientAltRgb: '167, 139, 250',
      ambientStyle: 'astral',
      torchColor: '#60a5fa',
    },
    {
      id: 'sorcier_labyrinthe_murmures',
      name: 'Labyrinthe des Murmures',
      themeHint: 'horror',
      useHorrorTexture: true,
      floorOverlay: 'rgba(38, 10, 14, 0.50)',
      wallOverlay: 'rgba(68, 18, 26, 0.38)',
      wallCap: '#dc2626',
      fogColor: '18, 5, 7',
      stoneBase: '#7f1d1d',
      stoneDark: '#26080b',
      stoneTrim: '#fca5a5',
      ambientRgb: '248, 113, 113',
      ambientAltRgb: '192, 132, 252',
      ambientStyle: 'astral',
      torchColor: '#ef4444',
    },
    {
      id: 'sorcier_fosse_ombres_hurlantes',
      name: 'Fosse des Ombres Hurlantes',
      themeHint: 'horror',
      useHorrorTexture: true,
      floorOverlay: 'rgba(24, 8, 28, 0.56)',
      wallOverlay: 'rgba(46, 14, 54, 0.44)',
      wallCap: '#e879f9',
      fogColor: '12, 4, 14',
      stoneBase: '#581c87',
      stoneDark: '#1a0524',
      stoneTrim: '#f0abfc',
      ambientRgb: '232, 121, 249',
      ambientAltRgb: '220, 38, 38',
      ambientStyle: 'astral',
      torchColor: '#d946ef',
    },
  ],
  Archer: [
    {
      id: 'archer_clairiere_chenes',
      name: 'Clairière des Chênes Anciens',
      themeHint: 'emerald',
      useHorrorTexture: false,
      floorOverlay: 'rgba(12, 44, 24, 0.38)',
      wallOverlay: 'rgba(24, 72, 38, 0.28)',
      wallCap: '#22c55e',
      fogColor: '6, 22, 12',
      stoneBase: '#166534',
      stoneDark: '#052e16',
      stoneTrim: '#86efac',
      ambientRgb: '134, 239, 172',
      ambientAltRgb: '250, 204, 21',
      ambientStyle: 'leaves',
      torchColor: '#4ade80',
    },
    {
      id: 'archer_sentier_fougere',
      name: 'Sentier de la Fougère',
      themeHint: 'emerald',
      useHorrorTexture: false,
      floorOverlay: 'rgba(10, 48, 32, 0.40)',
      wallOverlay: 'rgba(18, 78, 50, 0.30)',
      wallCap: '#10b981',
      fogColor: '5, 22, 16',
      stoneBase: '#047857',
      stoneDark: '#022c22',
      stoneTrim: '#6ee7b7',
      ambientRgb: '52, 211, 153',
      ambientAltRgb: '190, 242, 100',
      ambientStyle: 'leaves',
      torchColor: '#10b981',
    },
    {
      id: 'archer_campement_hors_la_loi',
      name: 'Campement des Hors-la-Loi',
      themeHint: 'classic',
      useHorrorTexture: false,
      floorOverlay: 'rgba(42, 28, 14, 0.38)',
      wallOverlay: 'rgba(72, 46, 22, 0.28)',
      wallCap: '#f59e0b',
      fogColor: '20, 14, 6',
      stoneBase: '#78350f',
      stoneDark: '#2a1204',
      stoneTrim: '#fcd34d',
      ambientRgb: '251, 191, 36',
      ambientAltRgb: '134, 239, 172',
      ambientStyle: 'embers',
      torchColor: '#f59e0b',
    },
    {
      id: 'archer_pont_mousses_royales',
      name: 'Pont des Mousses Royales',
      themeHint: 'emerald',
      useHorrorTexture: false,
      floorOverlay: 'rgba(22, 38, 18, 0.38)',
      wallOverlay: 'rgba(42, 66, 30, 0.28)',
      wallCap: '#84cc16',
      fogColor: '11, 18, 8',
      stoneBase: '#3f6212',
      stoneDark: '#1a2e05',
      stoneTrim: '#bef264',
      ambientRgb: '190, 242, 100',
      ambientAltRgb: '134, 239, 172',
      ambientStyle: 'leaves',
      torchColor: '#a3e635',
    },
    {
      id: 'archer_bosquet_fleches_vertes',
      name: 'Bosquet des Flèches Vertes',
      themeHint: 'emerald',
      useHorrorTexture: false,
      floorOverlay: 'rgba(8, 52, 38, 0.38)',
      wallOverlay: 'rgba(16, 82, 58, 0.28)',
      wallCap: '#2dd4bf',
      fogColor: '4, 24, 18',
      stoneBase: '#0f766e',
      stoneDark: '#042f2e',
      stoneTrim: '#99f6e4',
      ambientRgb: '94, 234, 212',
      ambientAltRgb: '74, 222, 128',
      ambientStyle: 'leaves',
      torchColor: '#2dd4bf',
    },
    {
      id: 'archer_automne_grande_chasse',
      name: 'Automne de la Grande Chasse',
      themeHint: 'classic',
      useHorrorTexture: false,
      floorOverlay: 'rgba(54, 28, 10, 0.38)',
      wallOverlay: 'rgba(88, 44, 16, 0.28)',
      wallCap: '#fb923c',
      fogColor: '24, 12, 5',
      stoneBase: '#9a3412',
      stoneDark: '#431407',
      stoneTrim: '#fdba74',
      ambientRgb: '251, 146, 60',
      ambientAltRgb: '250, 204, 21',
      ambientStyle: 'leaves',
      torchColor: '#fb923c',
    },
    {
      id: 'archer_bois_brumes_argentees',
      name: 'Bois des Brumes Argentées',
      themeHint: 'ice',
      useHorrorTexture: false,
      floorOverlay: 'rgba(18, 36, 30, 0.42)',
      wallOverlay: 'rgba(38, 62, 54, 0.30)',
      wallCap: '#a7f3d0',
      fogColor: '10, 20, 18',
      stoneBase: '#334155',
      stoneDark: '#13201b',
      stoneTrim: '#d1fae5',
      ambientRgb: '209, 250, 229',
      ambientAltRgb: '167, 243, 208',
      ambientStyle: 'leaves',
      torchColor: '#a7f3d0',
    },
  ],
  Mercenaire: [
    {
      id: 'mercenaire_canyon_ocre_rouge',
      name: 'Canyon d’Ocre Rouge',
      themeHint: 'magma',
      useHorrorTexture: false,
      floorOverlay: 'rgba(62, 24, 12, 0.36)',
      wallOverlay: 'rgba(104, 40, 18, 0.28)',
      wallCap: '#ea580c',
      fogColor: '28, 11, 6',
      stoneBase: '#9a3412',
      stoneDark: '#431407',
      stoneTrim: '#fdba74',
      ambientRgb: '251, 146, 60',
      ambientAltRgb: '253, 224, 71',
      ambientStyle: 'embers',
      torchColor: '#f97316',
    },
    {
      id: 'mercenaire_oasis_etoiles',
      name: 'Oasis sous les Étoiles',
      themeHint: 'ice',
      useHorrorTexture: false,
      floorOverlay: 'rgba(18, 38, 42, 0.40)',
      wallOverlay: 'rgba(34, 62, 68, 0.28)',
      wallCap: '#2dd4bf',
      fogColor: '8, 18, 22',
      stoneBase: '#0f766e',
      stoneDark: '#1c1917',
      stoneTrim: '#fcd34d',
      ambientRgb: '252, 211, 77',
      ambientAltRgb: '94, 234, 212',
      ambientStyle: 'embers',
      torchColor: '#2dd4bf',
    },
    {
      id: 'mercenaire_temple_enfoui_sable',
      name: 'Temple Enfoui du Sable',
      themeHint: 'classic',
      useHorrorTexture: false,
      floorOverlay: 'rgba(58, 42, 18, 0.38)',
      wallOverlay: 'rgba(94, 68, 28, 0.28)',
      wallCap: '#eab308',
      fogColor: '26, 18, 8',
      stoneBase: '#a16207',
      stoneDark: '#422006',
      stoneTrim: '#fef08a',
      ambientRgb: '250, 204, 21',
      ambientAltRgb: '253, 186, 116',
      ambientStyle: 'embers',
      torchColor: '#eab308',
    },
    {
      id: 'mercenaire_ruines_soleil_brulant',
      name: 'Ruines du Soleil Brûlant',
      themeHint: 'magma',
      useHorrorTexture: false,
      floorOverlay: 'rgba(68, 34, 12, 0.34)',
      wallOverlay: 'rgba(112, 58, 20, 0.26)',
      wallCap: '#f59e0b',
      fogColor: '30, 15, 6',
      stoneBase: '#b45309',
      stoneDark: '#451a03',
      stoneTrim: '#fde68a',
      ambientRgb: '253, 224, 71',
      ambientAltRgb: '249, 115, 22',
      ambientStyle: 'embers',
      torchColor: '#fbbf24',
    },
    {
      id: 'mercenaire_caravane_mirages',
      name: 'Caravane des Mirages',
      themeHint: 'classic',
      useHorrorTexture: false,
      floorOverlay: 'rgba(52, 32, 22, 0.38)',
      wallOverlay: 'rgba(84, 52, 36, 0.28)',
      wallCap: '#fb923c',
      fogColor: '24, 14, 10',
      stoneBase: '#92400e',
      stoneDark: '#3b1c0a',
      stoneTrim: '#fed7aa',
      ambientRgb: '254, 215, 170',
      ambientAltRgb: '251, 191, 36',
      ambientStyle: 'embers',
      torchColor: '#fb923c',
    },
    {
      id: 'mercenaire_tempete_sirocco',
      name: 'Tempête de Sirocco',
      themeHint: 'magma',
      useHorrorTexture: true,
      floorOverlay: 'rgba(54, 30, 14, 0.44)',
      wallOverlay: 'rgba(92, 50, 22, 0.34)',
      wallCap: '#d97706',
      fogColor: '28, 16, 8',
      stoneBase: '#78350f',
      stoneDark: '#291506',
      stoneTrim: '#fdba74',
      ambientRgb: '251, 191, 36',
      ambientAltRgb: '234, 88, 12',
      ambientStyle: 'embers',
      torchColor: '#d97706',
    },
    {
      id: 'mercenaire_vallee_obelisques_or',
      name: 'Vallée des Obélisques d’Or',
      themeHint: 'classic',
      useHorrorTexture: false,
      floorOverlay: 'rgba(48, 38, 14, 0.38)',
      wallOverlay: 'rgba(82, 64, 22, 0.28)',
      wallCap: '#facc15',
      fogColor: '22, 16, 6',
      stoneBase: '#854d0e',
      stoneDark: '#271a05',
      stoneTrim: '#fef08a',
      ambientRgb: '254, 240, 138',
      ambientAltRgb: '251, 146, 60',
      ambientStyle: 'embers',
      torchColor: '#facc15',
    },
  ],
  Sorciere: [
    {
      id: 'sorciere_manoir_vitraux_argent',
      name: 'Manoir aux Vitraux d’Argent',
      themeHint: 'horror',
      useHorrorTexture: true,
      floorOverlay: 'rgba(20, 16, 36, 0.48)',
      wallOverlay: 'rgba(38, 30, 68, 0.36)',
      wallCap: '#c4b5fd',
      fogColor: '10, 8, 18',
      stoneBase: '#312e81',
      stoneDark: '#0f0e24',
      stoneTrim: '#e2e8f0',
      ambientRgb: '226, 232, 240',
      ambientAltRgb: '196, 181, 253',
      ambientStyle: 'shards',
      torchColor: '#c4b5fd',
    },
    {
      id: 'sorciere_crypte_velours_pourpre',
      name: 'Crypte de Velours Pourpre',
      themeHint: 'horror',
      useHorrorTexture: true,
      floorOverlay: 'rgba(38, 10, 28, 0.48)',
      wallOverlay: 'rgba(72, 18, 52, 0.36)',
      wallCap: '#c026d3',
      fogColor: '18, 5, 14',
      stoneBase: '#701a75',
      stoneDark: '#2e0832',
      stoneTrim: '#f5d0fe',
      ambientRgb: '240, 171, 252',
      ambientAltRgb: '244, 63, 94',
      ambientStyle: 'shards',
      torchColor: '#d946ef',
    },
    {
      id: 'sorciere_bibliotheque_corbeaux',
      name: 'Bibliothèque des Corbeaux',
      themeHint: 'horror',
      useHorrorTexture: true,
      floorOverlay: 'rgba(18, 14, 24, 0.52)',
      wallOverlay: 'rgba(36, 28, 48, 0.40)',
      wallCap: '#a78bfa',
      fogColor: '9, 7, 14',
      stoneBase: '#3730a3',
      stoneDark: '#120e24',
      stoneTrim: '#ddd6fe',
      ambientRgb: '196, 181, 253',
      ambientAltRgb: '253, 224, 71',
      ambientStyle: 'shards',
      torchColor: '#a78bfa',
    },
    {
      id: 'sorciere_cloitre_gargouilles',
      name: 'Cloître des Gargouilles',
      themeHint: 'ice',
      useHorrorTexture: true,
      floorOverlay: 'rgba(16, 22, 34, 0.48)',
      wallOverlay: 'rgba(34, 44, 66, 0.36)',
      wallCap: '#94a3b8',
      fogColor: '8, 11, 18',
      stoneBase: '#475569',
      stoneDark: '#0f172a',
      stoneTrim: '#cbd5e1',
      ambientRgb: '203, 213, 225',
      ambientAltRgb: '129, 140, 248',
      ambientStyle: 'shards',
      torchColor: '#93c5fd',
    },
    {
      id: 'sorciere_salon_chandelles_noires',
      name: 'Salon des Chandelles Noires',
      themeHint: 'horror',
      useHorrorTexture: true,
      floorOverlay: 'rgba(28, 12, 22, 0.50)',
      wallOverlay: 'rgba(54, 22, 42, 0.38)',
      wallCap: '#fbbf24',
      fogColor: '14, 6, 12',
      stoneBase: '#581c87',
      stoneDark: '#1c0929',
      stoneTrim: '#fde68a',
      ambientRgb: '253, 230, 138',
      ambientAltRgb: '192, 132, 252',
      ambientStyle: 'embers',
      torchColor: '#fbbf24',
    },
    {
      id: 'sorciere_beffroi_minuit',
      name: 'Beffroi de Minuit',
      themeHint: 'ice',
      useHorrorTexture: true,
      floorOverlay: 'rgba(14, 18, 42, 0.50)',
      wallOverlay: 'rgba(28, 34, 80, 0.38)',
      wallCap: '#818cf8',
      fogColor: '7, 9, 22',
      stoneBase: '#3730a3',
      stoneDark: '#0f102b',
      stoneTrim: '#c7d2fe',
      ambientRgb: '165, 180, 252',
      ambientAltRgb: '232, 121, 249',
      ambientStyle: 'shards',
      torchColor: '#818cf8',
    },
    {
      id: 'sorciere_allee_roses_fanees',
      name: 'Allée des Roses Fanées',
      themeHint: 'horror',
      useHorrorTexture: true,
      floorOverlay: 'rgba(40, 12, 24, 0.48)',
      wallOverlay: 'rgba(72, 20, 42, 0.36)',
      wallCap: '#f43f5e',
      fogColor: '18, 5, 12',
      stoneBase: '#881337',
      stoneDark: '#2e0814',
      stoneTrim: '#fecdd3',
      ambientRgb: '253, 164, 175',
      ambientAltRgb: '196, 181, 253',
      ambientStyle: 'shards',
      torchColor: '#fb7185',
    },
  ],
  Robot: [
    {
      id: 'robot_laboratoire_cybernetique',
      name: 'Laboratoire Cybernétique',
      themeHint: 'cyber',
      useHorrorTexture: false,
      floorOverlay: 'rgba(6, 28, 48, 0.46)',
      wallOverlay: 'rgba(12, 56, 88, 0.34)',
      wallCap: '#06b6d4',
      fogColor: '3, 14, 24',
      stoneBase: '#0891b2',
      stoneDark: '#082f49',
      stoneTrim: '#67e8f9',
      ambientRgb: '34, 211, 238',
      ambientAltRgb: '125, 211, 252',
      ambientStyle: 'sparks',
      torchColor: '#22d3ee',
    },
    {
      id: 'robot_baie_reacteurs_plasma',
      name: 'Baie des Réacteurs Plasma',
      themeHint: 'cyber',
      useHorrorTexture: false,
      floorOverlay: 'rgba(16, 16, 48, 0.48)',
      wallOverlay: 'rgba(34, 30, 88, 0.36)',
      wallCap: '#a855f7',
      fogColor: '8, 8, 24',
      stoneBase: '#4c1d95',
      stoneDark: '#0f172a',
      stoneTrim: '#e879f9',
      ambientRgb: '192, 132, 252',
      ambientAltRgb: '34, 211, 238',
      ambientStyle: 'sparks',
      torchColor: '#e879f9',
    },
    {
      id: 'robot_serveurs_quantiques',
      name: 'Salle des Serveurs Quantiques',
      themeHint: 'ice',
      useHorrorTexture: false,
      floorOverlay: 'rgba(8, 22, 52, 0.48)',
      wallOverlay: 'rgba(18, 44, 98, 0.36)',
      wallCap: '#3b82f6',
      fogColor: '4, 10, 26',
      stoneBase: '#1d4ed8',
      stoneDark: '#0b1228',
      stoneTrim: '#93c5fd',
      ambientRgb: '96, 165, 250',
      ambientAltRgb: '165, 243, 252',
      ambientStyle: 'sparks',
      torchColor: '#3b82f6',
    },
    {
      id: 'robot_passerelle_holographique',
      name: 'Passerelle Holographique',
      themeHint: 'cyber',
      useHorrorTexture: false,
      floorOverlay: 'rgba(6, 36, 34, 0.46)',
      wallOverlay: 'rgba(12, 68, 62, 0.34)',
      wallCap: '#4ade80',
      fogColor: '3, 18, 16',
      stoneBase: '#0f766e',
      stoneDark: '#042f2e',
      stoneTrim: '#86efac',
      ambientRgb: '74, 222, 128',
      ambientAltRgb: '34, 211, 238',
      ambientStyle: 'sparks',
      torchColor: '#4ade80',
    },
    {
      id: 'robot_station_orbitale_alpha',
      name: 'Station Orbitale Alpha',
      themeHint: 'ice',
      useHorrorTexture: false,
      floorOverlay: 'rgba(10, 14, 24, 0.52)',
      wallOverlay: 'rgba(22, 30, 50, 0.38)',
      wallCap: '#38bdf8',
      fogColor: '4, 6, 12',
      stoneBase: '#334155',
      stoneDark: '#020617',
      stoneTrim: '#7dd3fc',
      ambientRgb: '125, 211, 252',
      ambientAltRgb: '226, 232, 240',
      ambientStyle: 'sparks',
      torchColor: '#38bdf8',
    },
    {
      id: 'robot_circuit_haute_tension',
      name: 'Circuit à Haute Tension',
      themeHint: 'cyber',
      useHorrorTexture: true,
      floorOverlay: 'rgba(28, 26, 10, 0.48)',
      wallOverlay: 'rgba(54, 48, 16, 0.36)',
      wallCap: '#facc15',
      fogColor: '14, 13, 4',
      stoneBase: '#3f3f46',
      stoneDark: '#18181b',
      stoneTrim: '#fde047',
      ambientRgb: '253, 224, 71',
      ambientAltRgb: '56, 189, 248',
      ambientStyle: 'sparks',
      torchColor: '#facc15',
    },
    {
      id: 'robot_atelier_nano_acier',
      name: 'Atelier de Nano-Acier',
      themeHint: 'classic',
      useHorrorTexture: false,
      floorOverlay: 'rgba(24, 28, 38, 0.48)',
      wallOverlay: 'rgba(46, 54, 72, 0.36)',
      wallCap: '#ec4899',
      fogColor: '12, 14, 20',
      stoneBase: '#475569',
      stoneDark: '#0f172a',
      stoneTrim: '#f472b6',
      ambientRgb: '244, 114, 182',
      ambientAltRgb: '103, 232, 249',
      ambientStyle: 'sparks',
      torchColor: '#ec4899',
    },
  ],
  Chevalier: [
    {
      id: 'chevalier_remparts_royaume',
      name: 'Remparts du Royaume',
      themeHint: 'classic',
      useHorrorTexture: false,
      floorOverlay: 'rgba(34, 28, 18, 0.38)',
      wallOverlay: 'rgba(62, 50, 32, 0.28)',
      wallCap: '#f59e0b',
      fogColor: '16, 12, 8',
      stoneBase: '#64748b',
      stoneDark: '#1e293b',
      stoneTrim: '#fde68a',
      ambientRgb: '253, 230, 138',
      ambientAltRgb: '245, 158, 11',
      ambientStyle: 'banners',
      torchColor: '#fbbf24',
    },
    {
      id: 'chevalier_cour_honneur_doree',
      name: 'Cour d’Honneur Dorée',
      themeHint: 'classic',
      useHorrorTexture: false,
      floorOverlay: 'rgba(44, 32, 14, 0.36)',
      wallOverlay: 'rgba(82, 58, 24, 0.26)',
      wallCap: '#fcd34d',
      fogColor: '22, 16, 7',
      stoneBase: '#92400e',
      stoneDark: '#3b1c07',
      stoneTrim: '#fef3c7',
      ambientRgb: '254, 243, 199',
      ambientAltRgb: '251, 191, 36',
      ambientStyle: 'banners',
      torchColor: '#fcd34d',
    },
    {
      id: 'chevalier_bastion_bannieres_bleues',
      name: 'Bastion des Bannières Bleues',
      themeHint: 'ice',
      useHorrorTexture: false,
      floorOverlay: 'rgba(14, 26, 56, 0.40)',
      wallOverlay: 'rgba(28, 50, 102, 0.30)',
      wallCap: '#60a5fa',
      fogColor: '7, 13, 28',
      stoneBase: '#1e3a8a',
      stoneDark: '#0c1636',
      stoneTrim: '#fde68a',
      ambientRgb: '147, 197, 253',
      ambientAltRgb: '253, 230, 138',
      ambientStyle: 'banners',
      torchColor: '#60a5fa',
    },
    {
      id: 'chevalier_cloitre_marbre_royal',
      name: 'Cloître de Marbre Royal',
      themeHint: 'classic',
      useHorrorTexture: false,
      floorOverlay: 'rgba(34, 36, 44, 0.34)',
      wallOverlay: 'rgba(66, 68, 82, 0.24)',
      wallCap: '#fde047',
      fogColor: '18, 18, 24',
      stoneBase: '#64748b',
      stoneDark: '#1e293b',
      stoneTrim: '#fef08a',
      ambientRgb: '248, 250, 252',
      ambientAltRgb: '253, 224, 71',
      ambientStyle: 'banners',
      torchColor: '#fde68a',
    },
    {
      id: 'chevalier_salle_armures_argent',
      name: 'Salle des Armures d’Argent',
      themeHint: 'classic',
      useHorrorTexture: false,
      floorOverlay: 'rgba(24, 28, 36, 0.42)',
      wallOverlay: 'rgba(48, 54, 68, 0.30)',
      wallCap: '#cbd5e1',
      fogColor: '12, 14, 18',
      stoneBase: '#475569',
      stoneDark: '#0f172a',
      stoneTrim: '#f1f5f9',
      ambientRgb: '226, 232, 240',
      ambientAltRgb: '96, 165, 250',
      ambientStyle: 'banners',
      torchColor: '#e2e8f0',
    },
    {
      id: 'chevalier_donjon_aube_royale',
      name: 'Donjon de l’Aube Royale',
      themeHint: 'magma',
      useHorrorTexture: false,
      floorOverlay: 'rgba(46, 22, 16, 0.38)',
      wallOverlay: 'rgba(84, 38, 28, 0.28)',
      wallCap: '#f43f5e',
      fogColor: '22, 10, 8',
      stoneBase: '#881337',
      stoneDark: '#2e0814',
      stoneTrim: '#fde68a',
      ambientRgb: '253, 186, 116',
      ambientAltRgb: '251, 191, 36',
      ambientStyle: 'banners',
      torchColor: '#fb923c',
    },
    {
      id: 'chevalier_pont_levis_citadelle',
      name: 'Pont-Levis de la Citadelle',
      themeHint: 'classic',
      useHorrorTexture: false,
      floorOverlay: 'rgba(30, 24, 18, 0.40)',
      wallOverlay: 'rgba(58, 46, 34, 0.30)',
      wallCap: '#38bdf8',
      fogColor: '15, 12, 9',
      stoneBase: '#475569',
      stoneDark: '#1e293b',
      stoneTrim: '#7dd3fc',
      ambientRgb: '125, 211, 252',
      ambientAltRgb: '253, 224, 71',
      ambientStyle: 'banners',
      torchColor: '#38bdf8',
    },
  ],
  Magicienne: [
    {
      id: 'magicienne_palais_fees_cristallines',
      name: 'Palais des Fées Cristallines',
      themeHint: 'astral',
      useHorrorTexture: false,
      floorOverlay: 'rgba(44, 16, 44, 0.36)',
      wallOverlay: 'rgba(82, 30, 80, 0.26)',
      wallCap: '#f472b6',
      fogColor: '22, 8, 22',
      stoneBase: '#9d174d',
      stoneDark: '#3b0820',
      stoneTrim: '#fbcfe8',
      ambientRgb: '251, 207, 232',
      ambientAltRgb: '240, 171, 252',
      ambientStyle: 'pearls',
      torchColor: '#f472b6',
    },
    {
      id: 'magicienne_clairiere_bulles_reve',
      name: 'Clairière aux Bulles de Rêve',
      themeHint: 'ice',
      useHorrorTexture: false,
      floorOverlay: 'rgba(18, 38, 62, 0.34)',
      wallOverlay: 'rgba(36, 76, 114, 0.24)',
      wallCap: '#67e8f9',
      fogColor: '9, 20, 32',
      stoneBase: '#0284c7',
      stoneDark: '#082f49',
      stoneTrim: '#e0f2fe',
      ambientRgb: '224, 242, 254',
      ambientAltRgb: '244, 114, 182',
      ambientStyle: 'pearls',
      torchColor: '#67e8f9',
    },
    {
      id: 'magicienne_chateau_sucre_or',
      name: 'Château de Sucre et d’Or',
      themeHint: 'classic',
      useHorrorTexture: false,
      floorOverlay: 'rgba(54, 28, 32, 0.34)',
      wallOverlay: 'rgba(98, 52, 58, 0.24)',
      wallCap: '#fb7185',
      fogColor: '26, 14, 16',
      stoneBase: '#be123c',
      stoneDark: '#4c0519',
      stoneTrim: '#fef08a',
      ambientRgb: '254, 240, 138',
      ambientAltRgb: '251, 207, 232',
      ambientStyle: 'pearls',
      torchColor: '#fda4af',
    },
    {
      id: 'magicienne_riviere_etoiles_filantes',
      name: 'Rivière d’Étoiles Filantes',
      themeHint: 'astral',
      useHorrorTexture: false,
      floorOverlay: 'rgba(26, 20, 54, 0.36)',
      wallOverlay: 'rgba(52, 40, 98, 0.26)',
      wallCap: '#c4b5fd',
      fogColor: '13, 10, 28',
      stoneBase: '#6d28d9',
      stoneDark: '#1e1b4b',
      stoneTrim: '#f3e8ff',
      ambientRgb: '243, 232, 255',
      ambientAltRgb: '253, 224, 71',
      ambientStyle: 'pearls',
      torchColor: '#e9d5ff',
    },
    {
      id: 'magicienne_serre_roses_lumineuses',
      name: 'Serre des Roses Lumineuses',
      themeHint: 'emerald',
      useHorrorTexture: false,
      floorOverlay: 'rgba(12, 44, 42, 0.34)',
      wallOverlay: 'rgba(24, 82, 74, 0.24)',
      wallCap: '#34d399',
      fogColor: '6, 22, 20',
      stoneBase: '#059669',
      stoneDark: '#022c22',
      stoneTrim: '#fbcfe8',
      ambientRgb: '251, 207, 232',
      ambientAltRgb: '167, 243, 208',
      ambientStyle: 'pearls',
      torchColor: '#34d399',
    },
    {
      id: 'magicienne_pont_arc_en_ciel',
      name: 'Pont de l’Arc-en-Ciel',
      themeHint: 'ice',
      useHorrorTexture: false,
      floorOverlay: 'rgba(18, 30, 52, 0.34)',
      wallOverlay: 'rgba(42, 58, 96, 0.24)',
      wallCap: '#2dd4bf',
      fogColor: '10, 15, 26',
      stoneBase: '#0f766e',
      stoneDark: '#1e1b4b',
      stoneTrim: '#fde68a',
      ambientRgb: '94, 234, 212',
      ambientAltRgb: '244, 114, 182',
      ambientStyle: 'pearls',
      torchColor: '#5eead4',
    },
    {
      id: 'magicienne_foret_lucioles_dorees',
      name: 'Forêt des Lucioles Dorées',
      themeHint: 'classic',
      useHorrorTexture: false,
      floorOverlay: 'rgba(32, 22, 42, 0.36)',
      wallOverlay: 'rgba(64, 42, 78, 0.26)',
      wallCap: '#fde047',
      fogColor: '16, 11, 22',
      stoneBase: '#7e22ce',
      stoneDark: '#2e1065',
      stoneTrim: '#fef08a',
      ambientRgb: '254, 240, 138',
      ambientAltRgb: '244, 114, 182',
      ambientStyle: 'pearls',
      torchColor: '#fde047',
    },
  ],
};

/**
 * Each hero's signature default decor (preserves existing default_* IDs & themeHint).
 */
export const HERO_DEFAULT_DECORS: Record<CharacterId, HeroDecor> = {
  Chevalier: {
    id: 'default_chevalier_classic',
    name: 'Salle du Trône',
    themeHint: 'classic',
    useHorrorTexture: false,
    isDefault: true,
    floorOverlay: 'rgba(26, 28, 36, 0.38)',
    wallOverlay: 'rgba(44, 48, 62, 0.28)',
    wallCap: '#f59e0b',
    fogColor: '13, 14, 20',
    stoneBase: '#475569',
    stoneDark: '#1e293b',
    stoneTrim: '#fbbf24',
    ambientRgb: '251, 191, 36',
    ambientAltRgb: '226, 232, 240',
    ambientStyle: 'banners',
    torchColor: '#f59e0b',
  },
  Sorcier: {
    id: 'default_sorcier_horror',
    name: 'Crypte Maudite',
    themeHint: 'horror',
    useHorrorTexture: true,
    isDefault: true,
    floorOverlay: 'rgba(18, 12, 16, 0.44)',
    wallOverlay: 'rgba(32, 16, 24, 0.34)',
    wallCap: '#ef4444',
    fogColor: '10, 6, 10',
    stoneBase: '#7f1d1d',
    stoneDark: '#26090c',
    stoneTrim: '#fca5a5',
    ambientRgb: '248, 113, 113',
    ambientAltRgb: '196, 181, 253',
    ambientStyle: 'astral',
    torchColor: '#ef4444',
  },
  Sorciere: {
    id: 'default_sorciere_ice',
    name: 'Cathédrale Nocturne',
    themeHint: 'ice',
    useHorrorTexture: true,
    isDefault: true,
    floorOverlay: 'rgba(18, 16, 38, 0.46)',
    wallOverlay: 'rgba(34, 28, 68, 0.34)',
    wallCap: '#a78bfa',
    fogColor: '9, 8, 22',
    stoneBase: '#4c1d95',
    stoneDark: '#1e1b4b',
    stoneTrim: '#e2e8f0',
    ambientRgb: '196, 181, 253',
    ambientAltRgb: '226, 232, 240',
    ambientStyle: 'shards',
    torchColor: '#a78bfa',
  },
  Mercenaire: {
    id: 'default_mercenaire_magma',
    name: 'Dunes de Feu',
    themeHint: 'magma',
    useHorrorTexture: false,
    isDefault: true,
    floorOverlay: 'rgba(58, 32, 12, 0.36)',
    wallOverlay: 'rgba(94, 52, 20, 0.26)',
    wallCap: '#f97316',
    fogColor: '26, 14, 6',
    stoneBase: '#b45309',
    stoneDark: '#451a03',
    stoneTrim: '#fde68a',
    ambientRgb: '251, 191, 36',
    ambientAltRgb: '253, 186, 116',
    ambientStyle: 'embers',
    torchColor: '#f59e0b',
  },
  Archer: {
    id: 'default_archer_emerald',
    name: 'Forêt de Sherwood',
    themeHint: 'emerald',
    useHorrorTexture: false,
    isDefault: true,
    floorOverlay: 'rgba(10, 48, 28, 0.36)',
    wallOverlay: 'rgba(18, 76, 44, 0.26)',
    wallCap: '#34d399',
    fogColor: '6, 22, 14',
    stoneBase: '#15803d',
    stoneDark: '#052e16',
    stoneTrim: '#a7f3d0',
    ambientRgb: '74, 222, 128',
    ambientAltRgb: '250, 204, 21',
    ambientStyle: 'leaves',
    torchColor: '#34d399',
  },
  Robot: {
    id: 'default_robot_cyber',
    name: 'Citadelle Néon',
    themeHint: 'cyber',
    useHorrorTexture: false,
    isDefault: true,
    floorOverlay: 'rgba(6, 28, 48, 0.44)',
    wallOverlay: 'rgba(12, 56, 86, 0.36)',
    wallCap: '#06b6d4',
    fogColor: '4, 12, 24',
    stoneBase: '#0891b2',
    stoneDark: '#082f49',
    stoneTrim: '#67e8f9',
    ambientRgb: '34, 211, 238',
    ambientAltRgb: '56, 189, 248',
    ambientStyle: 'sparks',
    torchColor: '#06b6d4',
  },
  Magicienne: {
    id: 'default_magicienne_astral',
    name: 'Jardin Enchanté',
    themeHint: 'astral',
    useHorrorTexture: false,
    isDefault: true,
    floorOverlay: 'rgba(38, 14, 52, 0.34)',
    wallOverlay: 'rgba(72, 28, 92, 0.24)',
    wallCap: '#f472b6',
    fogColor: '18, 7, 26',
    stoneBase: '#9333ea',
    stoneDark: '#3b0764',
    stoneTrim: '#fbcfe8',
    ambientRgb: '251, 207, 232',
    ambientAltRgb: '253, 224, 71',
    ambientStyle: 'pearls',
    torchColor: '#f472b6',
  },
};

export function getHeroDefaultDecor(characterId: CharacterId): HeroDecor {
  return HERO_DEFAULT_DECORS[characterId];
}

export function getHeroDecors(characterId: CharacterId): HeroDecorSet {
  return HERO_DECORS[characterId];
}

/**
 * Returns the unified decor collection for a hero: their signature default
 * theme first (marked `isDefault: true`), followed by their 7 unique decors.
 */
export function getUnifiedHeroDecors(characterId: CharacterId): HeroDecor[] {
  return [HERO_DEFAULT_DECORS[characterId], ...HERO_DECORS[characterId]];
}

export function getHeroDecorById(characterId: CharacterId, decorId: string | null | undefined): HeroDecor | null {
  if (!decorId) return null;
  if (HERO_DEFAULT_DECORS[characterId].id === decorId) return HERO_DEFAULT_DECORS[characterId];
  return HERO_DECORS[characterId].find((d) => d.id === decorId) ?? null;
}

export function getCanonicalHeroStartSeed(characterId: CharacterId): number {
  return CANONICAL_HERO_START_SEEDS[characterId];
}

function hash32(x: number): number {
  let h = Math.imul(x ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export interface PlayerActionSeedInput {
  level: number;
  levelScore: number;
  enemiesKilled: number;
  levelTimeSec: number;
  damageTaken: number;
  bubblesCollected: number;
  trapCharges: number;
}

/**
 * Evolves the deterministic run seed purely from the player's actual in-game
 * actions when advancing to the next level. Two players who play identically
 * stay synchronized; different choices/actions yield diverging runs.
 */
export function mixActionSeed(currentSeed: number, actions: PlayerActionSeedInput): number {
  let h = hash32(Math.floor(currentSeed) || 1);
  h = hash32(h ^ Math.imul(Math.max(1, Math.floor(actions.level)), 73856093));
  h = hash32(h ^ Math.imul(Math.max(0, Math.floor(actions.levelScore / 10)), 19349663));
  h = hash32(h ^ Math.imul(Math.max(0, Math.floor(actions.enemiesKilled)), 83492791));
  h = hash32(h ^ Math.imul(Math.max(0, Math.floor(actions.levelTimeSec)), 2654435761));
  h = hash32(h ^ Math.imul(Math.max(0, Math.floor(actions.damageTaken)), 2246822507));
  h = hash32(h ^ Math.imul(Math.max(0, Math.floor(actions.bubblesCollected)), 3266489909));
  h = hash32(h ^ Math.imul(Math.max(0, Math.floor(actions.trapCharges)), 668265263));
  return (h % 999999) + 1;
}

function shuffledBag(seed: number, bagIndex: number, size: number): number[] {
  const rng = createRng(hash32(seed ^ Math.imul(bagIndex + 1, 2654435761)));
  const bag = Array.from({ length: size }, (_, i) => i);
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = bag[i];
    bag[i] = bag[j];
    bag[j] = tmp;
  }
  return bag;
}

/**
 * Selects a decor from the hero's unified pool (default theme + 7 unique decors):
 * - Level 1 always opens on the hero's signature default decor.
 * - Levels 2+ cycle through all 8 decors in a deterministic action-seeded bag
 *   with zero consecutive repeats.
 */
export function resolveHeroDecorForLevel(
  characterId: CharacterId,
  level: number,
  runSeed?: number,
): HeroDecor {
  const safeLevel = Math.max(1, Math.floor(level));
  if (safeLevel === 1) {
    return HERO_DEFAULT_DECORS[characterId];
  }
  const pool = getUnifiedHeroDecors(characterId);
  const size = pool.length;
  const seed = Math.max(1, Math.floor(runSeed ?? CANONICAL_HERO_START_SEEDS[characterId]));
  const shifted = safeLevel - 2;
  const bagIndex = Math.floor(shifted / size);
  const posInBag = shifted % size;

  const bag = shuffledBag(seed ^ CANONICAL_HERO_START_SEEDS[characterId], bagIndex, size);
  if (bagIndex === 0) {
    // Avoid repeating the Level 1 default decor immediately on Level 2
    if (bag[0] === 0) {
      const tmp = bag[0];
      bag[0] = bag[1];
      bag[1] = tmp;
    }
  } else {
    const prevBag = shuffledBag(seed ^ CANONICAL_HERO_START_SEEDS[characterId], bagIndex - 1, size);
    const prevLast = prevBag[size - 1];
    if (bag[0] === prevLast) {
      const tmp = bag[0];
      bag[0] = bag[1];
      bag[1] = tmp;
    }
  }

  return pool[bag[posInBag]];
}
