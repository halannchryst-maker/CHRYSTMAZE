import { CHARACTER_BY_ID, CHARACTERS } from './config';
import type {
  CharacterEvolutionState,
  CharacterId,
  CharacterProfile,
  EvolutionSaveData,
  EvolutionStage,
  SaveSlot,
} from './types';

export interface StageStatDelta {
  speedMultDelta: number;
  maxHpDelta: number;
  fireCooldownMult: number;
  lightBonusDelta: number;
  magnetRadiusDelta: number;
  projectileSpeedDelta: number;
  shieldRechargeMult: number;
  abilityCooldownMult: number;
  projectileDamage: number;
  dangerSenseRadius: number;
}

export interface EvolutionStageDef {
  stage: EvolutionStage;
  title: string;
  roman: 'I' | 'II' | 'III';
  subtitle: string;
  badgeColor: string;
  auraColor: string;
  frameGradient: string;
  passiveName: string;
  passiveDesc: string;
  abilityUpgradeNote: string;
  /** Optional hook for future dedicated stage artwork cropped from a user mockup. */
  stageImageOverride?: string;
  deltas: StageStatDelta;
  requirements: {
    shards: number;
    xp: number;
    levelsCompleted: number;
    bossesDefeated: number;
  };
}

export interface CharacterEvolutionTree {
  characterId: CharacterId;
  stages: [EvolutionStageDef, EvolutionStageDef, EvolutionStageDef];
}

export interface EffectiveCharacterStats extends CharacterProfile {
  evolutionStage: EvolutionStage;
  stageTitle: string;
  stageRoman: 'I' | 'II' | 'III';
  passiveName: string;
  passiveDesc: string;
  projectileDamage: number;
  dangerSenseRadius: number;
  auraColor: string;
}

export interface EvolutionEligibility {
  canEvolve: boolean;
  isMaxStage: boolean;
  nextStage: EvolutionStage | null;
  shardsHave: number;
  shardsNeed: number;
  xpHave: number;
  xpNeed: number;
  levelsHave: number;
  levelsNeed: number;
  bossesHave: number;
  bossesNeed: number;
  /** True when XP OR levels OR boss milestone condition is met alongside shards. */
  milestoneMet: boolean;
  shardsMet: boolean;
}

export const STAGE_2_REQ = { shards: 6, xp: 100, levelsCompleted: 2, bossesDefeated: 0 };
export const STAGE_3_REQ = { shards: 16, xp: 280, levelsCompleted: 5, bossesDefeated: 1 };

export const EVOLUTION_TREES: Record<CharacterId, CharacterEvolutionTree> = {
  Sorcier: {
    characterId: 'Sorcier',
    stages: [
      {
        stage: 1,
        title: 'Apprenti des Ombres',
        roman: 'I',
        subtitle: 'Forme initiale',
        badgeColor: '#94a3b8',
        auraColor: 'rgba(56, 189, 248, 0.2)',
        frameGradient: 'linear-gradient(145deg, #64748b, #38bdf8, #0f172a)',
        passiveName: 'Lueur d’étude',
        passiveDesc: 'Lumière de torche naturellement plus large.',
        abilityUpgradeNote: 'Flash solaire de base (4 s).',
        stageImageOverride: '/assets/characters/evo/Sorcier_1.webp',
        deltas: { speedMultDelta: 0, maxHpDelta: 0, fireCooldownMult: 1, lightBonusDelta: 0, magnetRadiusDelta: 0, projectileSpeedDelta: 0, shieldRechargeMult: 1, abilityCooldownMult: 1, projectileDamage: 1, dangerSenseRadius: 0 },
        requirements: { shards: 0, xp: 0, levelsCompleted: 0, bossesDefeated: 0 },
      },
      {
        stage: 2,
        title: 'Veilleur Astral',
        roman: 'II',
        subtitle: 'Première évolution',
        badgeColor: '#38bdf8',
        auraColor: 'rgba(56, 189, 248, 0.42)',
        frameGradient: 'linear-gradient(145deg, #bae6fd, #38bdf8, #312e81)',
        passiveName: 'Œil de l’éther',
        passiveDesc: 'Torche élargie et détection des menaces proches.',
        abilityUpgradeNote: 'Flash solaire +20 % plus large et recharge -12 %.',
        stageImageOverride: '/assets/characters/evo/Sorcier_2.webp',
        deltas: { speedMultDelta: 0.05, maxHpDelta: 0, fireCooldownMult: 0.92, lightBonusDelta: 20, magnetRadiusDelta: 0, projectileSpeedDelta: 30, shieldRechargeMult: 0.92, abilityCooldownMult: 0.88, projectileDamage: 1, dangerSenseRadius: 155 },
        requirements: STAGE_2_REQ,
      },
      {
        stage: 3,
        title: 'Archimage Stellaire',
        roman: 'III',
        subtitle: 'Évolution avancée',
        badgeColor: '#fde047',
        auraColor: 'rgba(253, 224, 71, 0.5)',
        frameGradient: 'linear-gradient(145deg, #fef08a, #38bdf8, #6d28d9)',
        passiveName: 'Couronne solaire',
        passiveDesc: '+1 PV max, torche éclatante et alerte de danger étendue.',
        abilityUpgradeNote: 'Flash solaire très large, recharge plus rapide.',
        stageImageOverride: '/assets/characters/evo/Sorcier_3.webp',
        deltas: { speedMultDelta: 0.09, maxHpDelta: 1, fireCooldownMult: 0.86, lightBonusDelta: 36, magnetRadiusDelta: 18, projectileSpeedDelta: 55, shieldRechargeMult: 0.84, abilityCooldownMult: 0.78, projectileDamage: 1, dangerSenseRadius: 215 },
        requirements: STAGE_3_REQ,
      },
    ],
  },
  Archer: {
    characterId: 'Archer',
    stages: [
      {
        stage: 1,
        title: 'Pisteur Sylvestre',
        roman: 'I',
        subtitle: 'Forme initiale',
        badgeColor: '#94a3b8',
        auraColor: 'rgba(52, 211, 153, 0.2)',
        frameGradient: 'linear-gradient(145deg, #64748b, #34d399, #064e3b)',
        passiveName: 'Œil vif',
        passiveDesc: 'Cadence rapide et projectile véloce.',
        abilityUpgradeNote: 'Flèche perforante de base (2 dégâts).',
        stageImageOverride: '/assets/characters/evo/Archer_1.webp',
        deltas: { speedMultDelta: 0, maxHpDelta: 0, fireCooldownMult: 1, lightBonusDelta: 0, magnetRadiusDelta: 0, projectileSpeedDelta: 0, shieldRechargeMult: 1, abilityCooldownMult: 1, projectileDamage: 1, dangerSenseRadius: 0 },
        requirements: { shards: 0, xp: 0, levelsCompleted: 0, bossesDefeated: 0 },
      },
      {
        stage: 2,
        title: 'Chasseur d’Émeraude',
        roman: 'II',
        subtitle: 'Première évolution',
        badgeColor: '#34d399',
        auraColor: 'rgba(52, 211, 153, 0.42)',
        frameGradient: 'linear-gradient(145deg, #a7f3d0, #10b981, #064e3b)',
        passiveName: 'Foulée du renard',
        passiveDesc: '+6 % vitesse, cadence accrue et flair des dangers.',
        abilityUpgradeNote: 'Flèche perforante plus rapide et recharge -12 %.',
        stageImageOverride: '/assets/characters/evo/Archer_2.webp',
        deltas: { speedMultDelta: 0.06, maxHpDelta: 0, fireCooldownMult: 0.9, lightBonusDelta: 12, magnetRadiusDelta: 0, projectileSpeedDelta: 45, shieldRechargeMult: 0.92, abilityCooldownMult: 0.88, projectileDamage: 1, dangerSenseRadius: 170 },
        requirements: STAGE_2_REQ,
      },
      {
        stage: 3,
        title: 'Sentinelle du Vent',
        roman: 'III',
        subtitle: 'Évolution avancée',
        badgeColor: '#fde047',
        auraColor: 'rgba(110, 231, 183, 0.55)',
        frameGradient: 'linear-gradient(145deg, #fef08a, #34d399, #065f46)',
        passiveName: 'Tir souverain',
        passiveDesc: '+10 % vitesse, +1 PV max et projectiles surpuissants.',
        abilityUpgradeNote: 'Flèche perforante (3 dégâts), recharge -22 %.',
        stageImageOverride: '/assets/characters/evo/Archer_3.webp',
        deltas: { speedMultDelta: 0.1, maxHpDelta: 1, fireCooldownMult: 0.82, lightBonusDelta: 24, magnetRadiusDelta: 14, projectileSpeedDelta: 85, shieldRechargeMult: 0.86, abilityCooldownMult: 0.78, projectileDamage: 2, dangerSenseRadius: 230 },
        requirements: STAGE_3_REQ,
      },
    ],
  },
  Mercenaire: {
    characterId: 'Mercenaire',
    stages: [
      {
        stage: 1,
        title: 'Éclaireur de Torche',
        roman: 'I',
        subtitle: 'Forme initiale',
        badgeColor: '#94a3b8',
        auraColor: 'rgba(245, 158, 11, 0.2)',
        frameGradient: 'linear-gradient(145deg, #64748b, #f59e0b, #451a03)',
        passiveName: 'Pas léger',
        passiveDesc: 'Déplacement agile (+18 %).',
        abilityUpgradeNote: 'Dash éclair avec invincibilité brève.',
        stageImageOverride: '/assets/characters/evo/Mercenaire_1.webp',
        deltas: { speedMultDelta: 0, maxHpDelta: 0, fireCooldownMult: 1, lightBonusDelta: 0, magnetRadiusDelta: 0, projectileSpeedDelta: 0, shieldRechargeMult: 1, abilityCooldownMult: 1, projectileDamage: 1, dangerSenseRadius: 0 },
        requirements: { shards: 0, xp: 0, levelsCompleted: 0, bossesDefeated: 0 },
      },
      {
        stage: 2,
        title: 'Explorateur Aguerri',
        roman: 'II',
        subtitle: 'Première évolution',
        badgeColor: '#f59e0b',
        auraColor: 'rgba(245, 158, 11, 0.44)',
        frameGradient: 'linear-gradient(145deg, #fde68a, #f59e0b, #7c2d12)',
        passiveName: 'Flamme vive',
        passiveDesc: '+5 % vitesse, torche élargie et bouclier plus rapide.',
        abilityUpgradeNote: 'Dash éclair plus long et recharge -12 %.',
        stageImageOverride: '/assets/characters/evo/Mercenaire_2.webp',
        deltas: { speedMultDelta: 0.05, maxHpDelta: 0, fireCooldownMult: 0.91, lightBonusDelta: 18, magnetRadiusDelta: 16, projectileSpeedDelta: 30, shieldRechargeMult: 0.88, abilityCooldownMult: 0.88, projectileDamage: 1, dangerSenseRadius: 155 },
        requirements: STAGE_2_REQ,
      },
      {
        stage: 3,
        title: 'Légende des Ruines',
        roman: 'III',
        subtitle: 'Évolution avancée',
        badgeColor: '#fde047',
        auraColor: 'rgba(251, 191, 36, 0.56)',
        frameGradient: 'linear-gradient(145deg, #fef9c3, #f59e0b, #991b1b)',
        passiveName: 'Cœur incandescent',
        passiveDesc: '+1 PV max, +9 % vitesse et attraction légère des bulles.',
        abilityUpgradeNote: 'Dash éclair invincible prolongé, recharge -22 %.',
        stageImageOverride: '/assets/characters/evo/Mercenaire_3.webp',
        deltas: { speedMultDelta: 0.09, maxHpDelta: 1, fireCooldownMult: 0.84, lightBonusDelta: 30, magnetRadiusDelta: 32, projectileSpeedDelta: 55, shieldRechargeMult: 0.8, abilityCooldownMult: 0.78, projectileDamage: 1, dangerSenseRadius: 210 },
        requirements: STAGE_3_REQ,
      },
    ],
  },
  Sorciere: {
    characterId: 'Sorciere',
    stages: [
      {
        stage: 1,
        title: 'Novice du Givre',
        roman: 'I',
        subtitle: 'Forme initiale',
        badgeColor: '#94a3b8',
        auraColor: 'rgba(192, 132, 252, 0.2)',
        frameGradient: 'linear-gradient(145deg, #64748b, #c084fc, #2e1065)',
        passiveName: 'Toucher froid',
        passiveDesc: 'Ses tirs ralentissent les ennemis.',
        abilityUpgradeNote: 'Onde de givre à portée standard.',
        stageImageOverride: '/assets/characters/evo/Sorciere_1.webp',
        deltas: { speedMultDelta: 0, maxHpDelta: 0, fireCooldownMult: 1, lightBonusDelta: 0, magnetRadiusDelta: 0, projectileSpeedDelta: 0, shieldRechargeMult: 1, abilityCooldownMult: 1, projectileDamage: 1, dangerSenseRadius: 0 },
        requirements: { shards: 0, xp: 0, levelsCompleted: 0, bossesDefeated: 0 },
      },
      {
        stage: 2,
        title: 'Enchanteresse Boréale',
        roman: 'II',
        subtitle: 'Première évolution',
        badgeColor: '#c084fc',
        auraColor: 'rgba(192, 132, 252, 0.44)',
        frameGradient: 'linear-gradient(145deg, #e9d5ff, #c084fc, #4c1d95)',
        passiveName: 'Brise nocturne',
        passiveDesc: '+5 % vitesse, torche renforcée et bouclier accéléré.',
        abilityUpgradeNote: 'Onde de givre élargie et recharge plus rapide.',
        stageImageOverride: '/assets/characters/evo/Sorciere_2.webp',
        deltas: { speedMultDelta: 0.05, maxHpDelta: 0, fireCooldownMult: 0.9, lightBonusDelta: 16, magnetRadiusDelta: 14, projectileSpeedDelta: 35, shieldRechargeMult: 0.9, abilityCooldownMult: 0.88, projectileDamage: 1, dangerSenseRadius: 150 },
        requirements: STAGE_2_REQ,
      },
      {
        stage: 3,
        title: 'Souveraine Astrale',
        roman: 'III',
        subtitle: 'Évolution avancée',
        badgeColor: '#fde047',
        auraColor: 'rgba(216, 180, 254, 0.56)',
        frameGradient: 'linear-gradient(145deg, #fef08a, #c084fc, #1e1b4b)',
        passiveName: 'Aurore absolue',
        passiveDesc: '+1 PV max, cadence rapide et aura givrante renforcée.',
        abilityUpgradeNote: 'Onde de givre très large (gel prolongé), recharge plus rapide.',
        stageImageOverride: '/assets/characters/evo/Sorciere_3.webp',
        deltas: { speedMultDelta: 0.09, maxHpDelta: 1, fireCooldownMult: 0.84, lightBonusDelta: 28, magnetRadiusDelta: 28, projectileSpeedDelta: 65, shieldRechargeMult: 0.82, abilityCooldownMult: 0.78, projectileDamage: 1, dangerSenseRadius: 210 },
        requirements: STAGE_3_REQ,
      },
    ],
  },
  Robot: {
    characterId: 'Robot',
    stages: [
      {
        stage: 1,
        title: 'Unité Mk-I',
        roman: 'I',
        subtitle: 'Forme initiale',
        badgeColor: '#94a3b8',
        auraColor: 'rgba(96, 165, 250, 0.2)',
        frameGradient: 'linear-gradient(145deg, #64748b, #60a5fa, #172554)',
        passiveName: 'Châssis blindé',
        passiveDesc: '4 PV et bouclier rapide.',
        abilityUpgradeNote: 'Impulsion défensive autour du héros.',
        stageImageOverride: '/assets/characters/evo/Robot_1.webp',
        deltas: { speedMultDelta: 0, maxHpDelta: 0, fireCooldownMult: 1, lightBonusDelta: 0, magnetRadiusDelta: 0, projectileSpeedDelta: 0, shieldRechargeMult: 1, abilityCooldownMult: 1, projectileDamage: 1, dangerSenseRadius: 0 },
        requirements: { shards: 0, xp: 0, levelsCompleted: 0, bossesDefeated: 0 },
      },
      {
        stage: 2,
        title: 'Sentinelle Mk-II',
        roman: 'II',
        subtitle: 'Première évolution',
        badgeColor: '#60a5fa',
        auraColor: 'rgba(96, 165, 250, 0.44)',
        frameGradient: 'linear-gradient(145deg, #bfdbfe, #3b82f6, #1e3a8a)',
        passiveName: 'Radar tactique',
        passiveDesc: 'Détecte les menaces proches et accélère le bouclier (-16 %).',
        abilityUpgradeNote: 'Impulsion élargie et recharge plus rapide.',
        stageImageOverride: '/assets/characters/evo/Robot_2.webp',
        deltas: { speedMultDelta: 0.05, maxHpDelta: 0, fireCooldownMult: 0.92, lightBonusDelta: 16, magnetRadiusDelta: 0, projectileSpeedDelta: 35, shieldRechargeMult: 0.84, abilityCooldownMult: 0.88, projectileDamage: 1, dangerSenseRadius: 195 },
        requirements: STAGE_2_REQ,
      },
      {
        stage: 3,
        title: 'Aegis Mk-III',
        roman: 'III',
        subtitle: 'Évolution avancée',
        badgeColor: '#fde047',
        auraColor: 'rgba(96, 165, 250, 0.56)',
        frameGradient: 'linear-gradient(145deg, #fef08a, #60a5fa, #0f172a)',
        passiveName: 'Noyau plasma',
        passiveDesc: '+1 PV max (5 PV), bouclier ultra-rapide et radar longue portée.',
        abilityUpgradeNote: 'Impulsion très large et gel renforcé.',
        stageImageOverride: '/assets/characters/evo/Robot_3.webp',
        deltas: { speedMultDelta: 0.09, maxHpDelta: 1, fireCooldownMult: 0.84, lightBonusDelta: 28, magnetRadiusDelta: 20, projectileSpeedDelta: 65, shieldRechargeMult: 0.72, abilityCooldownMult: 0.78, projectileDamage: 1, dangerSenseRadius: 260 },
        requirements: STAGE_3_REQ,
      },
    ],
  },
  Chevalier: {
    characterId: 'Chevalier',
    stages: [
      {
        stage: 1,
        title: 'Écuyer de Cristal',
        roman: 'I',
        subtitle: 'Forme initiale',
        badgeColor: '#94a3b8',
        auraColor: 'rgba(248, 113, 113, 0.2)',
        frameGradient: 'linear-gradient(145deg, #64748b, #f87171, #450a0a)',
        passiveName: 'Armure robuste',
        passiveDesc: '5 PV au départ.',
        abilityUpgradeNote: 'Charge vaillante (2 dégâts).',
        stageImageOverride: '/assets/characters/evo/Chevalier_1.webp',
        deltas: { speedMultDelta: 0, maxHpDelta: 0, fireCooldownMult: 1, lightBonusDelta: 0, magnetRadiusDelta: 0, projectileSpeedDelta: 0, shieldRechargeMult: 1, abilityCooldownMult: 1, projectileDamage: 1, dangerSenseRadius: 0 },
        requirements: { shards: 0, xp: 0, levelsCompleted: 0, bossesDefeated: 0 },
      },
      {
        stage: 2,
        title: 'Paladin Écarlate',
        roman: 'II',
        subtitle: 'Première évolution',
        badgeColor: '#f87171',
        auraColor: 'rgba(248, 113, 113, 0.44)',
        frameGradient: 'linear-gradient(145deg, #fecaca, #ef4444, #7f1d1d)',
        passiveName: 'Vigueur du bastion',
        passiveDesc: '+6 % vitesse, bouclier plus rapide (-14 %) et aura vive.',
        abilityUpgradeNote: 'Charge vaillante renforcée et recharge -12 %.',
        stageImageOverride: '/assets/characters/evo/Chevalier_2.webp',
        deltas: { speedMultDelta: 0.06, maxHpDelta: 0, fireCooldownMult: 0.9, lightBonusDelta: 15, magnetRadiusDelta: 0, projectileSpeedDelta: 30, shieldRechargeMult: 0.86, abilityCooldownMult: 0.88, projectileDamage: 1, dangerSenseRadius: 150 },
        requirements: STAGE_2_REQ,
      },
      {
        stage: 3,
        title: 'Champion de l’Aube',
        roman: 'III',
        subtitle: 'Évolution avancée',
        badgeColor: '#fde047',
        auraColor: 'rgba(251, 146, 60, 0.56)',
        frameGradient: 'linear-gradient(145deg, #fef08a, #f87171, #78350f)',
        passiveName: 'Égide sacrée',
        passiveDesc: '+1 PV max (6 PV), vitesse +10 % et lame énergisée.',
        abilityUpgradeNote: 'Charge vaillante (3 dégâts), recharge -22 %.',
        stageImageOverride: '/assets/characters/evo/Chevalier_3.webp',
        deltas: { speedMultDelta: 0.1, maxHpDelta: 1, fireCooldownMult: 0.83, lightBonusDelta: 26, magnetRadiusDelta: 16, projectileSpeedDelta: 55, shieldRechargeMult: 0.78, abilityCooldownMult: 0.78, projectileDamage: 1, dangerSenseRadius: 205 },
        requirements: STAGE_3_REQ,
      },
    ],
  },
  Magicienne: {
    characterId: 'Magicienne',
    stages: [
      {
        stage: 1,
        title: 'Tisseuse de Bulles',
        roman: 'I',
        subtitle: 'Forme initiale',
        badgeColor: '#94a3b8',
        auraColor: 'rgba(45, 212, 191, 0.2)',
        frameGradient: 'linear-gradient(145deg, #64748b, #2dd4bf, #134e4a)',
        passiveName: 'Aimant astral',
        passiveDesc: 'Attire automatiquement les bulles proches.',
        abilityUpgradeNote: 'Vortex de bulles (2,6 s).',
        stageImageOverride: '/assets/characters/evo/Magicienne_1.webp',
        deltas: { speedMultDelta: 0, maxHpDelta: 0, fireCooldownMult: 1, lightBonusDelta: 0, magnetRadiusDelta: 0, projectileSpeedDelta: 0, shieldRechargeMult: 1, abilityCooldownMult: 1, projectileDamage: 1, dangerSenseRadius: 0 },
        requirements: { shards: 0, xp: 0, levelsCompleted: 0, bossesDefeated: 0 },
      },
      {
        stage: 2,
        title: 'Oracle Prismatique',
        roman: 'II',
        subtitle: 'Première évolution',
        badgeColor: '#2dd4bf',
        auraColor: 'rgba(45, 212, 191, 0.44)',
        frameGradient: 'linear-gradient(145deg, #99f6e4, #2dd4bf, #115e59)',
        passiveName: 'Flux d’attraction',
        passiveDesc: 'Aimant renforcé, torche élargie et +5 % vitesse.',
        abilityUpgradeNote: 'Vortex prolongé (3,3 s) et recharge -12 %.',
        stageImageOverride: '/assets/characters/evo/Magicienne_2.webp',
        deltas: { speedMultDelta: 0.05, maxHpDelta: 0, fireCooldownMult: 0.91, lightBonusDelta: 16, magnetRadiusDelta: 32, projectileSpeedDelta: 35, shieldRechargeMult: 0.9, abilityCooldownMult: 0.88, projectileDamage: 1, dangerSenseRadius: 160 },
        requirements: STAGE_2_REQ,
      },
      {
        stage: 3,
        title: 'Impératrice Solaire',
        roman: 'III',
        subtitle: 'Évolution avancée',
        badgeColor: '#fde047',
        auraColor: 'rgba(253, 224, 71, 0.56)',
        frameGradient: 'linear-gradient(145deg, #fef08a, #2dd4bf, #b45309)',
        passiveName: 'Magnétisme céleste',
        passiveDesc: '+1 PV max, aimant longue portée et aura rayonnante.',
        abilityUpgradeNote: 'Vortex amplifié (4,0 s) et recharge -22 %.',
        stageImageOverride: '/assets/characters/evo/Magicienne_3.webp',
        deltas: { speedMultDelta: 0.09, maxHpDelta: 1, fireCooldownMult: 0.84, lightBonusDelta: 30, magnetRadiusDelta: 64, projectileSpeedDelta: 60, shieldRechargeMult: 0.82, abilityCooldownMult: 0.78, projectileDamage: 1, dangerSenseRadius: 220 },
        requirements: STAGE_3_REQ,
      },
    ],
  },
};

export function createDefaultEvolution(): EvolutionSaveData {
  return {
    shards: 0,
    enemiesTowardShard: 0,
    characters: {},
    history: [],
  };
}

export function createDefaultCharState(): CharacterEvolutionState {
  return {
    stage: 1,
    xp: 0,
    levelsCompleted: 0,
    bossesDefeated: 0,
  };
}

export function normalizeEvolution(raw: unknown): EvolutionSaveData {
  const base = createDefaultEvolution();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<EvolutionSaveData>;
  base.shards = typeof obj.shards === 'number' && Number.isFinite(obj.shards) ? Math.max(0, Math.floor(obj.shards)) : 0;
  base.enemiesTowardShard =
    typeof obj.enemiesTowardShard === 'number' && Number.isFinite(obj.enemiesTowardShard)
      ? Math.max(0, Math.min(4, Math.floor(obj.enemiesTowardShard)))
      : 0;

  if (obj.characters && typeof obj.characters === 'object') {
    for (const hero of CHARACTERS) {
      const c = obj.characters[hero.id];
      if (!c || typeof c !== 'object') continue;
      const stage: EvolutionStage = c.stage === 3 ? 3 : c.stage === 2 ? 2 : 1;
      base.characters[hero.id] = {
        stage,
        xp: typeof c.xp === 'number' && Number.isFinite(c.xp) ? Math.max(0, Math.floor(c.xp)) : 0,
        levelsCompleted:
          typeof c.levelsCompleted === 'number' && Number.isFinite(c.levelsCompleted)
            ? Math.max(0, Math.floor(c.levelsCompleted))
            : 0,
        bossesDefeated:
          typeof c.bossesDefeated === 'number' && Number.isFinite(c.bossesDefeated)
            ? Math.max(0, Math.floor(c.bossesDefeated))
            : 0,
      };
    }
  }

  if (Array.isArray(obj.history)) {
    base.history = obj.history
      .filter(
        (h) =>
          h &&
          typeof h === 'object' &&
          typeof h.characterId === 'string' &&
          h.characterId in CHARACTER_BY_ID &&
          (h.toStage === 2 || h.toStage === 3),
      )
      .slice(-40)
      .map((h) => ({
        characterId: h.characterId as CharacterId,
        fromStage: (h.fromStage === 2 ? 2 : 1) as EvolutionStage,
        toStage: h.toStage as EvolutionStage,
        timestamp: typeof h.timestamp === 'number' && Number.isFinite(h.timestamp) ? h.timestamp : Date.now(),
        level: typeof h.level === 'number' && Number.isFinite(h.level) ? Math.max(1, Math.floor(h.level)) : 1,
      }));
  }

  return base;
}

export function getCharacterEvolutionState(
  evolution: EvolutionSaveData | null | undefined,
  characterId: CharacterId,
): CharacterEvolutionState {
  const existing = evolution?.characters?.[characterId];
  if (!existing) return createDefaultCharState();
  return {
    stage: existing.stage === 3 ? 3 : existing.stage === 2 ? 2 : 1,
    xp: Math.max(0, existing.xp),
    levelsCompleted: Math.max(0, existing.levelsCompleted),
    bossesDefeated: Math.max(0, existing.bossesDefeated),
  };
}

export function getStageDef(characterId: CharacterId, stage: EvolutionStage): EvolutionStageDef {
  return EVOLUTION_TREES[characterId].stages[stage - 1];
}

/** Returns the real transparent evolved sprite path for any hero/stage, falling back to the base portrait. */
export function getStageImage(characterId: CharacterId, stage: EvolutionStage = 1): string {
  const def = getStageDef(characterId, stage);
  return def.stageImageOverride ?? CHARACTER_BY_ID[characterId].image;
}

/** Relative display scale for side-by-side pedestal showcases so growth feels unmistakably epic. */
export function getStageVisualScale(stage: EvolutionStage): number {
  if (stage === 3) return 1.1;
  if (stage === 2) return 0.94;
  return 0.78;
}

export function getEffectiveCharacterStats(
  characterId: CharacterId,
  stage: EvolutionStage = 1,
): EffectiveCharacterStats {
  const base = CHARACTER_BY_ID[characterId];
  const st = getStageDef(characterId, stage);
  const d = st.deltas;
  return {
    ...base,
    speedMult: Number((base.speedMult + d.speedMultDelta).toFixed(3)),
    maxHp: Math.min(6, base.maxHp + d.maxHpDelta),
    fireCooldown: Math.max(0.2, Number((base.fireCooldown * d.fireCooldownMult).toFixed(3))),
    lightBonus: base.lightBonus + d.lightBonusDelta,
    magnetRadius: base.magnetRadius + d.magnetRadiusDelta,
    projectileSpeed: base.projectileSpeed + d.projectileSpeedDelta,
    shieldRecharge: Math.max(7, Number((base.shieldRecharge * d.shieldRechargeMult).toFixed(2))),
    abilityCooldown: Math.max(3.6, Number((base.abilityCooldown * d.abilityCooldownMult).toFixed(2))),
    evolutionStage: stage,
    stageTitle: st.title,
    stageRoman: st.roman,
    passiveName: st.passiveName,
    passiveDesc: st.passiveDesc,
    projectileDamage: d.projectileDamage,
    dangerSenseRadius: d.dangerSenseRadius,
    auraColor: st.auraColor,
  };
}

export function checkEvolutionEligibility(
  evolution: EvolutionSaveData | null | undefined,
  characterId: CharacterId,
): EvolutionEligibility {
  const evo = evolution ?? createDefaultEvolution();
  const state = getCharacterEvolutionState(evo, characterId);
  if (state.stage >= 3) {
    return {
      canEvolve: false,
      isMaxStage: true,
      nextStage: null,
      shardsHave: evo.shards,
      shardsNeed: 0,
      xpHave: state.xp,
      xpNeed: 0,
      levelsHave: state.levelsCompleted,
      levelsNeed: 0,
      bossesHave: state.bossesDefeated,
      bossesNeed: 0,
      milestoneMet: true,
      shardsMet: true,
    };
  }

  const nextStage: EvolutionStage = state.stage === 1 ? 2 : 3;
  const req = getStageDef(characterId, nextStage).requirements;
  const shardsMet = evo.shards >= req.shards;
  const milestoneMet =
    state.xp >= req.xp ||
    state.levelsCompleted >= req.levelsCompleted ||
    (req.bossesDefeated > 0 && state.bossesDefeated >= req.bossesDefeated);

  return {
    canEvolve: shardsMet && milestoneMet,
    isMaxStage: false,
    nextStage,
    shardsHave: evo.shards,
    shardsNeed: req.shards,
    xpHave: state.xp,
    xpNeed: req.xp,
    levelsHave: state.levelsCompleted,
    levelsNeed: req.levelsCompleted,
    bossesHave: state.bossesDefeated,
    bossesNeed: req.bossesDefeated,
    milestoneMet,
    shardsMet,
  };
}

export function countReadyEvolutions(evolution: EvolutionSaveData | null | undefined): number {
  let count = 0;
  for (const hero of CHARACTERS) {
    if (checkEvolutionEligibility(evolution, hero.id).canEvolve) count += 1;
  }
  return count;
}

export function ensureSlotEvolution(slot: SaveSlot): EvolutionSaveData {
  if (!slot.evolution) {
    slot.evolution = createDefaultEvolution();
  }
  return slot.evolution;
}

export function evolveCharacterInSlot(
  slot: SaveSlot,
  characterId: CharacterId,
): { ok: true; fromStage: EvolutionStage; toStage: EvolutionStage } | { ok: false; error: string } {
  const evo = ensureSlotEvolution(slot);
  const elig = checkEvolutionEligibility(evo, characterId);
  if (elig.isMaxStage || !elig.nextStage) {
    return { ok: false, error: 'Évolution maximale déjà atteinte.' };
  }
  if (!elig.shardsMet) {
    return { ok: false, error: `Il manque ${elig.shardsNeed - elig.shardsHave} Éclat(s).` };
  }
  if (!elig.milestoneMet) {
    return { ok: false, error: 'Condition de maîtrise non remplie.' };
  }

  const prev = getCharacterEvolutionState(evo, characterId);
  const fromStage = prev.stage;
  const toStage = elig.nextStage;

  evo.shards = Math.max(0, evo.shards - elig.shardsNeed);
  evo.characters[characterId] = {
    ...prev,
    stage: toStage,
  };
  evo.history.push({
    characterId,
    fromStage,
    toStage,
    timestamp: Date.now(),
    level: slot.currentLevel,
  });
  if (evo.history.length > 40) {
    evo.history = evo.history.slice(-40);
  }

  return { ok: true, fromStage, toStage };
}
