import type { AchievementDef, AchievementId, PlayerStats } from './types';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_escape',
    title: 'Première Évasion',
    description: 'Franchir le portail de sortie pour la première fois.',
    icon: '🚪',
  },
  {
    id: 'key_collector',
    title: 'Garde des Clés',
    description: 'Récupérer 10 fragments de clé au total.',
    icon: '🔑',
  },
  {
    id: 'boss_slayer',
    title: 'Tombeur de Gardien',
    description: 'Vaincre un Gardien du portail.',
    icon: '👑',
  },
  {
    id: 'bubble_hunter',
    title: 'Chasseur de Bulles',
    description: 'Collecter 100 bulles lumineuses.',
    icon: '🫧',
  },
  {
    id: 'sharpshooter',
    title: 'Tireur d’Élite',
    description: 'Éliminer 25 créatures dans le labyrinthe.',
    icon: '🎯',
  },
  {
    id: 'perfect_run',
    title: 'Intouchable',
    description: 'Terminer un niveau sans perdre aucun point de vie.',
    icon: '🛡️',
  },
  {
    id: 'speed_runner',
    title: 'Éclair Cristallin',
    description: 'Terminer un niveau en moins de 45 secondes.',
    icon: '⚡',
  },
  {
    id: 'survivor_wave5',
    title: 'Survivant de l’Arène',
    description: 'Atteindre la vague 5 en mode Arène.',
    icon: '🔥',
  },
  {
    id: 'fusion_master',
    title: 'Fusion Astrale',
    description: 'Invoquer le compagnon fusionné.',
    icon: '✨',
  },
  {
    id: 'maze_veteran',
    title: 'Vétéran du Labyrinthe',
    description: 'Remporter 10 victoires au total.',
    icon: '🏆',
  },
  {
    id: 'chapter_1',
    title: 'Éclaireur des Pierres',
    description: 'Terminer le chapitre I — Sanctuaire de Pierre.',
    icon: '🪨',
  },
  {
    id: 'chapter_2',
    title: 'Maître des Lianes',
    description: 'Terminer le chapitre II — Temple Englouti.',
    icon: '🌿',
  },
  {
    id: 'chapter_3',
    title: 'Briseur de Givre',
    description: 'Terminer le chapitre III — Palais de Glace.',
    icon: '❄️',
  },
  {
    id: 'chapter_4',
    title: 'Dompteur de Braise',
    description: 'Terminer le chapitre IV — Forge Volcanique.',
    icon: '🌋',
  },
  {
    id: 'chapter_5',
    title: 'Légende de ChrystMaze',
    description: 'Terminer le chapitre V — Crypte Maudite.',
    icon: '👑',
  },
];

export const ACHIEVEMENT_MAP = new Map<AchievementId, AchievementDef>(
  ACHIEVEMENTS.map((a) => [a.id, a]),
);

export interface AchievementContext {
  stats: PlayerStats;
  alreadyUnlocked: AchievementId[];
  levelCompletedNow?: boolean;
  levelTimeSec?: number;
  levelDamageTaken?: number;
  arenaWave?: number;
  justFusedCompanion?: boolean;
  justKilledBoss?: boolean;
  completedChapterIds?: AchievementId[];
}

/** Evaluates which new achievements should unlock given current stats and run context. */
export function evaluateNewAchievements(ctx: AchievementContext): AchievementDef[] {
  const unlockedSet = new Set<AchievementId>(ctx.alreadyUnlocked);
  const newlyUnlocked: AchievementDef[] = [];

  const grant = (id: AchievementId, condition: boolean) => {
    if (!condition || unlockedSet.has(id)) return;
    const def = ACHIEVEMENT_MAP.get(id);
    if (def) {
      unlockedSet.add(id);
      newlyUnlocked.push(def);
    }
  };

  const s = ctx.stats;
  grant('first_escape', s.totalWins >= 1);
  grant('key_collector', s.totalKeysCollected >= 10);
  grant('boss_slayer', s.totalBossesDefeated >= 1 || Boolean(ctx.justKilledBoss));
  grant('bubble_hunter', s.totalBubblesCollected >= 100);
  grant('sharpshooter', s.totalEnemiesDefeated >= 25);
  grant(
    'perfect_run',
    s.perfectLevels >= 1 || (Boolean(ctx.levelCompletedNow) && (ctx.levelDamageTaken ?? 1) === 0),
  );
  grant(
    'speed_runner',
    Boolean(ctx.levelCompletedNow) && typeof ctx.levelTimeSec === 'number' && ctx.levelTimeSec <= 45,
  );
  grant('survivor_wave5', s.bestWaveArena >= 5 || (ctx.arenaWave ?? 0) >= 5);
  grant('fusion_master', s.companionFusions >= 1 || Boolean(ctx.justFusedCompanion));
  grant('maze_veteran', s.totalWins >= 10);
  if (ctx.completedChapterIds) {
    for (const chAch of ctx.completedChapterIds) {
      grant(chAch, true);
    }
  }

  return newlyUnlocked;
}
