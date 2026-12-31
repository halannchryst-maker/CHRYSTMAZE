import { getHeroCampaign, getHeroChapter } from './heroCampaigns';
import type {
  AchievementId,
  BossVariant,
  ChapterId,
  CharacterId,
  DecorThemeId,
  DifficultyId,
  LevelObjectiveType,
  LevelPacingPhase,
  LevelProgress,
  RandomEventId,
} from './types';

export interface LevelMeta {
  level: number;
  name: string;
  chapterId: ChapterId;
  chapterNumber: number;
  indexInChapter: number;
  phase: LevelPacingPhase;
  phaseLabel: string;
  objective: LevelObjectiveType;
  objectiveLabel: string;
  bonusGoalLabel: string;
  isBossLevel: boolean;
  isChapterBoss: boolean;
  loopFactor: number;
  gridBonusCols: number;
  gridBonusRows: number;
  enemyCountDelta: number;
  enemySpeedMult: number;
  shooterRatio: number;
  lightMult: number;
  keysDelta: number;
  bossHpMult: number;
  bossPhases: 1 | 2 | 3;
  trapBonus: number;
  bubbleCountBonus: number;
  rewardBonus: number;
  preferredEvent?: RandomEventId;
  minPathRatio: number;
}

export interface ChapterDef {
  id: ChapterId;
  number: number;
  name: string;
  subtitle: string;
  theme: DecorThemeId;
  accent: string;
  bossName: string;
  bossVariant: BossVariant;
  bossPhases: 2 | 3;
  mechanicSummary: string;
  narrative?: string;
  questSummary?: string;
  rewardTitle: string;
  rewardBonusScore: number;
  achievementId: AchievementId;
  startLevel: number;
  endLevel: number;
}

export interface LevelSpec extends LevelMeta {
  chapter: ChapterDef;
  bossName: string;
  bossVariant: BossVariant;
  isEndless: boolean;
}

export const PHASE_LABELS: Record<LevelPacingPhase, string> = {
  discovery: 'Découverte',
  adaptation: 'Adaptation',
  mastery: 'Maîtrise',
  tension: 'Tension',
  challenge: 'Défi',
  breathing: 'Respiration',
  boss: 'Épreuve majeure',
  renewal: 'Renouvellement',
};

export const OBJECTIVE_LABELS: Record<LevelObjectiveType, string> = {
  keys: 'Fragments de clé',
  guardian: 'Gardien du portail',
  bubbles: 'Quête lumineuse',
  purge: 'Élimination ciblée',
};

export const BOSS_VARIANT_COLORS: Record<BossVariant, { ring: string; aura: string; bar: string }> = {
  stone: { ring: '#f59e0b', aura: 'rgba(245, 158, 11, 0.38)', bar: '#f59e0b' },
  emerald: { ring: '#34d399', aura: 'rgba(52, 211, 153, 0.38)', bar: '#10b981' },
  frost: { ring: '#38bdf8', aura: 'rgba(56, 189, 248, 0.42)', bar: '#0ea5e9' },
  magma: { ring: '#f97316', aura: 'rgba(249, 115, 22, 0.44)', bar: '#ea580c' },
  shadow: { ring: '#c084fc', aura: 'rgba(192, 132, 252, 0.44)', bar: '#a855f7' },
};

export const CHAPTERS: ChapterDef[] = [
  {
    id: 'stone',
    number: 1,
    name: 'Sanctuaire de Pierre',
    subtitle: 'Découverte des clés, pièges et boucles',
    theme: 'classic',
    accent: '#f59e0b',
    bossName: 'Gardien de Pierre',
    bossVariant: 'stone',
    bossPhases: 2,
    mechanicSummary: 'Couloirs lisibles, lumière chaleureuse et apprentissage des esquives.',
    rewardTitle: 'Éclaireur des Pierres',
    rewardBonusScore: 250,
    achievementId: 'chapter_1',
    startLevel: 1,
    endLevel: 6,
  },
  {
    id: 'emerald',
    number: 2,
    name: 'Temple Englouti',
    subtitle: 'Boucles tactiques et tireurs embusqués',
    theme: 'emerald',
    accent: '#34d399',
    bossName: 'Veilleur d’Émeraude',
    bossVariant: 'emerald',
    bossPhases: 2,
    mechanicSummary: 'Labyrinthes ouverts à chemins multiples et pluies de bulles dorées.',
    rewardTitle: 'Maître des Lianes',
    rewardBonusScore: 400,
    achievementId: 'chapter_2',
    startLevel: 7,
    endLevel: 12,
  },
  {
    id: 'frost',
    number: 3,
    name: 'Palais de Glace',
    subtitle: 'Visibilité réduite et éclaireurs rapides',
    theme: 'ice',
    accent: '#38bdf8',
    bossName: 'Seigneur du Givre',
    bossVariant: 'frost',
    bossPhases: 3,
    mechanicSummary: 'Obscurité glaciale, attaques rapides et boss à 3 phases télégraphiées.',
    rewardTitle: 'Briseur de Givre',
    rewardBonusScore: 550,
    achievementId: 'chapter_3',
    startLevel: 13,
    endLevel: 18,
  },
  {
    id: 'magma',
    number: 4,
    name: 'Forge Volcanique',
    subtitle: 'Haute pression et poches de combat',
    theme: 'magma',
    accent: '#f97316',
    bossName: 'Titan de Basalte',
    bossVariant: 'magma',
    bossPhases: 3,
    mechanicSummary: 'Frénésie des gardiens, éliminations ciblées et salves enflammées.',
    rewardTitle: 'Dompteur de Braise',
    rewardBonusScore: 700,
    achievementId: 'chapter_4',
    startLevel: 19,
    endLevel: 24,
  },
  {
    id: 'shadow',
    number: 5,
    name: 'Crypte Maudite',
    subtitle: 'L’épreuve finale des ombres',
    theme: 'horror',
    accent: '#c084fc',
    bossName: 'Archonte des Ombres',
    bossVariant: 'shadow',
    bossPhases: 3,
    mechanicSummary: 'Visibilité réduite, toutes les menaces réunies et duel final en 3 phases.',
    rewardTitle: 'Légende de ChrystMaze',
    rewardBonusScore: 1000,
    achievementId: 'chapter_5',
    startLevel: 25,
    endLevel: 30,
  },
];

export const CHAPTER_BY_ID: Record<ChapterId, ChapterDef> = CHAPTERS.reduce(
  (acc, ch) => {
    acc[ch.id] = ch;
    return acc;
  },
  {} as Record<ChapterId, ChapterDef>,
);

const LEVEL_TITLES: string[] = [
  // Chapitre 1 — Sanctuaire de Pierre (1–6)
  'Seuil des Ombres',
  'Galerie Murmurante',
  'Clairière des Bulles',
  'Salle des Échos',
  'Crypte des Clés',
  'Bastion du Gardien',
  // Chapitre 2 — Temple Englouti (7–12)
  'Portique de Mousse',
  'Allée des Racines',
  'Bassin Luminescent',
  'Refuge des Lucioles',
  'Cloître des Tireurs',
  'Autel du Veilleur',
  // Chapitre 3 — Palais de Glace (13–18)
  'Arche de Givre',
  'Couloir des Cristaux',
  'Galerie du Blizzard',
  'Clairière Boréale',
  'Miroir de Glace',
  'Trône du Seigneur',
  // Chapitre 4 — Forge Volcanique (19–24)
  'Seuil de Basalte',
  'Fonderie des Braises',
  'Tunnel du Magma',
  'Source Thermale',
  'Cœur de la Fournaise',
  'Citadelle du Titan',
  // Chapitre 5 — Crypte Maudite (25–30)
  'Vestibule des Âmes',
  'Catacombe Muette',
  'Carrefour Brumeux',
  'Sanctuaire Oublié',
  'Tour du Néant',
  'Grande Porte Finale',
];

interface BeatTemplate {
  phase: LevelPacingPhase;
  objective: LevelObjectiveType;
  loopFactor: number;
  gridBonus: number;
  enemyDelta: number;
  speedMult: number;
  shooterRatio: number;
  lightMult: number;
  keysDelta: number;
  isBoss: boolean;
  isChapterBoss: boolean;
  bossHpMult: number;
  trapBonus: number;
  bubbleBonus: number;
  rewardBonus: number;
  bonusGoalLabel: string;
  minPathRatio: number;
}

/**
 * Designed 6-level wave pacing inside every chapter:
 * - Always includes a breathing recovery level (slot 4 or 3)
 * - Introduces renewal on level 1 of each new chapter
 * - Culminates with a major multi-phase chapter boss on level 6
 */
function buildChapterBeat(chapterIdx: number, indexInChapter: number): BeatTemplate {
  const isCh1 = chapterIdx === 0;
  const chScale = chapterIdx * 0.06;

  if (indexInChapter === 1) {
    return {
      phase: isCh1 ? 'discovery' : 'renewal',
      objective: 'keys',
      loopFactor: isCh1 ? 0.11 : 0.095 + chapterIdx * 0.008,
      gridBonus: chapterIdx * 2,
      enemyDelta: isCh1 ? -1 : chapterIdx,
      speedMult: Math.min(1.26, 0.9 + chScale),
      shooterRatio: Math.min(0.42, 0.15 + chapterIdx * 0.06),
      lightMult: isCh1 ? 1.12 : Math.max(0.84, 1.0 - chapterIdx * 0.04),
      keysDelta: 0,
      isBoss: false,
      isChapterBoss: false,
      bossHpMult: 1,
      trapBonus: 1,
      bubbleBonus: 4,
      rewardBonus: 0,
      bonusGoalLabel: 'Collecte sans dégât',
      minPathRatio: 0.42,
    };
  }
  if (indexInChapter === 2) {
    return {
      phase: isCh1 ? 'adaptation' : chapterIdx >= 2 ? 'tension' : 'adaptation',
      objective: chapterIdx % 2 === 1 ? 'bubbles' : 'keys',
      loopFactor: Math.max(0.055, 0.09 - chapterIdx * 0.006),
      gridBonus: chapterIdx * 2,
      enemyDelta: chapterIdx + (isCh1 ? 0 : 1),
      speedMult: Math.min(1.3, 0.98 + chScale),
      shooterRatio: Math.min(0.48, 0.25 + chapterIdx * 0.05),
      lightMult: Math.max(0.8, 1.02 - chapterIdx * 0.045),
      keysDelta: 0,
      isBoss: false,
      isChapterBoss: false,
      bossHpMult: 1,
      trapBonus: 0,
      bubbleBonus: 6,
      rewardBonus: 40,
      bonusGoalLabel: 'Éclair en moins de 60 s',
      minPathRatio: 0.46,
    };
  }
  if (indexInChapter === 3) {
    return {
      phase: isCh1 ? 'breathing' : 'mastery',
      objective: isCh1 ? 'bubbles' : chapterIdx >= 3 ? 'purge' : 'keys',
      loopFactor: isCh1 ? 0.13 : 0.085,
      gridBonus: chapterIdx * 2 + (isCh1 ? -2 : 2),
      enemyDelta: isCh1 ? 0 : chapterIdx + 2,
      speedMult: Math.min(1.32, (isCh1 ? 0.94 : 1.03) + chScale),
      shooterRatio: Math.min(0.5, 0.3 + chapterIdx * 0.05),
      lightMult: isCh1 ? 1.15 : Math.max(0.78, 0.96 - chapterIdx * 0.04),
      keysDelta: isCh1 ? 0 : 1,
      isBoss: false,
      isChapterBoss: false,
      bossHpMult: 1,
      trapBonus: 1,
      bubbleBonus: isCh1 ? 8 : 5,
      rewardBonus: 60,
      bonusGoalLabel: isCh1 ? 'Récolter 10+ bulles' : 'Vaincre 3 ennemis',
      minPathRatio: 0.44,
    };
  }
  if (indexInChapter === 4) {
    // Dedicated breathing recovery / mini-guardian rhythm depending on chapter
    return isCh1
      ? {
          phase: 'mastery',
          objective: 'guardian',
          loopFactor: 0.09,
          gridBonus: 0,
          enemyDelta: 1,
          speedMult: 1.02,
          shooterRatio: 0.32,
          lightMult: 1.0,
          keysDelta: 0,
          isBoss: true,
          isChapterBoss: false,
          bossHpMult: 0.85,
          trapBonus: 1,
          bubbleBonus: 4,
          rewardBonus: 80,
          bonusGoalLabel: 'Gardien vaincu rapidement',
          minPathRatio: 0.48,
        }
      : {
          phase: 'breathing',
          objective: 'bubbles',
          loopFactor: 0.125,
          gridBonus: Math.max(0, chapterIdx * 2 - 2),
          enemyDelta: Math.max(0, chapterIdx),
          speedMult: Math.min(1.2, 0.92 + chScale * 0.85),
          shooterRatio: 0.22,
          lightMult: Math.max(0.96, 1.1 - chapterIdx * 0.02),
          keysDelta: 0,
          isBoss: false,
          isChapterBoss: false,
          bossHpMult: 1,
          trapBonus: 2,
          bubbleBonus: 10,
          rewardBonus: 50,
          bonusGoalLabel: 'Récupérer pièges et santé',
          minPathRatio: 0.4,
        };
  }
  if (indexInChapter === 5) {
    return {
      phase: 'challenge',
      objective: chapterIdx >= 1 ? 'purge' : 'keys',
      loopFactor: Math.max(0.05, 0.075 - chapterIdx * 0.004),
      gridBonus: Math.min(6, chapterIdx * 2 + 2),
      enemyDelta: chapterIdx + 2,
      speedMult: Math.min(1.36, 1.06 + chScale),
      shooterRatio: Math.min(0.55, 0.36 + chapterIdx * 0.05),
      lightMult: Math.max(0.76, 0.94 - chapterIdx * 0.04),
      keysDelta: 1,
      isBoss: chapterIdx >= 2,
      isChapterBoss: false,
      bossHpMult: 0.95,
      trapBonus: 1,
      bubbleBonus: 6,
      rewardBonus: 110,
      bonusGoalLabel: 'Maîtrise sous pression',
      minPathRatio: 0.5,
    };
  }

  // Slot 6: Major Chapter Boss!
  return {
    phase: 'boss',
    objective: 'guardian',
    loopFactor: 0.095, // generous tactical cover loops for fair boss fights
    gridBonus: Math.min(6, chapterIdx * 2 + 2),
    enemyDelta: Math.min(4, 1 + Math.floor(chapterIdx * 0.8)),
    speedMult: Math.min(1.38, 1.02 + chScale),
    shooterRatio: Math.min(0.45, 0.25 + chapterIdx * 0.04),
    lightMult: Math.max(0.84, 1.04 - chapterIdx * 0.04),
    keysDelta: chapterIdx >= 2 ? 1 : 0,
    isBoss: true,
    isChapterBoss: true,
    bossHpMult: 1.0 + chapterIdx * 0.28,
    trapBonus: 2,
    bubbleBonus: 8,
    rewardBonus: 180 + chapterIdx * 60,
    bonusGoalLabel: 'Terrasser le boss sans dégât',
    minPathRatio: 0.48,
  };
}

function buildCampaignLevels(): LevelMeta[] {
  const list: LevelMeta[] = [];
  for (let chIdx = 0; chIdx < CHAPTERS.length; chIdx++) {
    const ch = CHAPTERS[chIdx];
    for (let i = 1; i <= 6; i++) {
      const level = ch.startLevel + i - 1;
      const beat = buildChapterBeat(chIdx, i);
      const preferredEvent: RandomEventId | undefined =
        beat.phase === 'breathing'
          ? 'golden_rain'
          : ch.id === 'magma' || ch.id === 'shadow'
            ? beat.isBoss
              ? 'guardian_frenzy'
              : 'torch_dim'
            : ch.id === 'frost'
              ? 'torch_dim'
              : undefined;

      list.push({
        level,
        name: LEVEL_TITLES[level - 1] ?? `Profondeur ${level}`,
        chapterId: ch.id,
        chapterNumber: ch.number,
        indexInChapter: i,
        phase: beat.phase,
        phaseLabel: PHASE_LABELS[beat.phase],
        objective: beat.objective,
        objectiveLabel: OBJECTIVE_LABELS[beat.objective],
        bonusGoalLabel: beat.bonusGoalLabel,
        isBossLevel: beat.isBoss,
        isChapterBoss: beat.isChapterBoss,
        loopFactor: beat.loopFactor,
        gridBonusCols: beat.gridBonus,
        gridBonusRows: Math.round(beat.gridBonus * 0.7),
        enemyCountDelta: beat.enemyDelta,
        enemySpeedMult: beat.speedMult,
        shooterRatio: beat.shooterRatio,
        lightMult: beat.lightMult,
        keysDelta: beat.keysDelta,
        bossHpMult: beat.bossHpMult,
        bossPhases: beat.isChapterBoss ? ch.bossPhases : 1,
        trapBonus: beat.trapBonus,
        bubbleCountBonus: beat.bubbleBonus,
        rewardBonus: beat.rewardBonus,
        preferredEvent,
        minPathRatio: beat.minPathRatio,
      });
    }
  }
  return list;
}

export const CAMPAIGN_LEVELS: LevelMeta[] = buildCampaignLevels();
export const CAMPAIGN_LEVEL_COUNT = CAMPAIGN_LEVELS.length;

export function getChaptersForCharacter(characterId?: CharacterId): ChapterDef[] {
  if (!characterId) return CHAPTERS;
  const campaign = getHeroCampaign(characterId);
  return CHAPTERS.map((base, idx) => {
    const heroCh = campaign.chapters[idx];
    if (!heroCh) return base;
    return {
      ...base,
      name: heroCh.name,
      subtitle: heroCh.subtitle,
      narrative: heroCh.narrative,
      questSummary: heroCh.questSummary,
      mechanicSummary: heroCh.mechanicSummary,
      theme: heroCh.theme,
      accent: heroCh.accent,
      bossName: heroCh.bossName,
      bossVariant: heroCh.bossVariant,
      bossPhases: heroCh.bossPhases,
      rewardTitle: heroCh.rewardTitle,
      rewardBonusScore: heroCh.rewardBonusScore,
    };
  });
}

export function getChapterForLevel(level: number, characterId?: CharacterId): ChapterDef {
  const safe = Math.max(1, Math.floor(level));
  const chapters = characterId ? getChaptersForCharacter(characterId) : CHAPTERS;
  if (safe <= CAMPAIGN_LEVEL_COUNT) {
    const chIdx = Math.min(chapters.length - 1, Math.floor((safe - 1) / 6));
    return chapters[chIdx];
  }
  // Beyond level 30: endless rotating chapters
  const endlessIdx = Math.floor((safe - 1) / 6) % chapters.length;
  return chapters[endlessIdx];
}

function formatChapterGuardianName(chapterName: string): string {
  const noun = chapterName.split(' ')[0];
  const feminineNouns = new Set(['Forge', 'Crypte', 'Forêt', 'Tour', 'Citadelle', 'Caverne', 'Nef', 'Flèche', 'Serre', 'Barbacane', 'Salle', 'Galerie', 'Orée', 'Chambre', 'Source']);
  if (feminineNouns.has(noun)) {
    return `Gardien de la ${noun}`;
  }
  if (/^[AEIOUYÉÈÊÀÂÔÛÎ]/i.test(noun)) {
    return `Gardien de l’${noun}`;
  }
  return `Gardien du ${noun}`;
}

export function getLevelSpec(level: number, characterId?: CharacterId): LevelSpec {
  const safe = Math.max(1, Math.floor(level));
  const chapter = getChapterForLevel(safe, characterId);
  const direct = CAMPAIGN_LEVELS[safe - 1];
  const campaign = characterId ? getHeroCampaign(characterId) : null;
  const heroCh = characterId && safe <= CAMPAIGN_LEVEL_COUNT
    ? getHeroChapter(characterId, Math.min(4, Math.floor((safe - 1) / 6)))
    : null;

  if (direct) {
    const heroLoop = campaign
      ? Math.max(0.035, Math.min(0.18, direct.loopFactor + campaign.mazeProfile.loopBias))
      : direct.loopFactor;
    const heroMinPath = campaign
      ? Math.max(0.32, Math.min(0.62, direct.minPathRatio + campaign.mazeProfile.minPathBias))
      : direct.minPathRatio;
    const heroTitle = heroCh
      ? (heroCh.levelTitles[direct.indexInChapter - 1] ?? direct.name)
      : direct.name;
    const heroQuest = campaign?.phaseQuests[direct.phase] ?? direct.bonusGoalLabel;
    const bossName = direct.isChapterBoss
      ? chapter.bossName
      : (heroCh ? `Sentinelle de ${heroCh.name}` : formatChapterGuardianName(chapter.name));

    return {
      ...direct,
      name: heroTitle,
      bonusGoalLabel: heroQuest,
      loopFactor: heroLoop,
      minPathRatio: heroMinPath,
      gridBonusCols: campaign ? Math.max(0, direct.gridBonusCols + campaign.mazeProfile.colsDelta) : direct.gridBonusCols,
      gridBonusRows: campaign ? Math.max(0, direct.gridBonusRows + campaign.mazeProfile.rowsDelta) : direct.gridBonusRows,
      chapter,
      bossName,
      bossVariant: chapter.bossVariant,
      isEndless: false,
    };
  }

  // Dynamic endless progression beyond level 30 (fairly capped so never impossible!)
  const cycle = Math.floor((safe - 1) / 6);
  const indexInChapter = ((safe - 1) % 6) + 1;
  const beat = buildChapterBeat(Math.min(4, cycle % CHAPTERS.length), indexInChapter);
  const endlessTier = cycle - CHAPTERS.length + 1;
  return {
    level: safe,
    name: `Abîme ${safe - CAMPAIGN_LEVEL_COUNT} · ${chapter.name}`,
    chapterId: chapter.id,
    chapterNumber: cycle + 1,
    indexInChapter,
    phase: beat.phase,
    phaseLabel: PHASE_LABELS[beat.phase],
    objective: beat.objective,
    objectiveLabel: OBJECTIVE_LABELS[beat.objective],
    bonusGoalLabel: campaign?.phaseQuests[beat.phase] ?? beat.bonusGoalLabel,
    isBossLevel: beat.isBoss,
    isChapterBoss: beat.isChapterBoss,
    loopFactor: campaign ? Math.max(0.035, Math.min(0.18, beat.loopFactor + campaign.mazeProfile.loopBias)) : beat.loopFactor,
    gridBonusCols: Math.min(8, beat.gridBonus + Math.floor(endlessTier / 2) * 2),
    gridBonusRows: Math.min(6, Math.round(beat.gridBonus * 0.7) + Math.floor(endlessTier / 2)),
    enemyCountDelta: Math.min(7, beat.enemyDelta + Math.floor(endlessTier / 2)),
    enemySpeedMult: Math.min(1.42, beat.speedMult + endlessTier * 0.015),
    shooterRatio: Math.min(0.55, beat.shooterRatio + 0.03),
    lightMult: Math.max(0.74, beat.lightMult),
    keysDelta: Math.min(2, beat.keysDelta),
    bossHpMult: Math.min(2.8, beat.bossHpMult + endlessTier * 0.16),
    bossPhases: beat.isChapterBoss ? 3 : 2,
    trapBonus: beat.trapBonus,
    bubbleCountBonus: beat.bubbleBonus,
    rewardBonus: beat.rewardBonus + endlessTier * 50,
    preferredEvent: indexInChapter === 4 ? 'golden_rain' : 'guardian_frenzy',
    minPathRatio: campaign ? Math.max(0.32, Math.min(0.62, 0.48 + campaign.mazeProfile.minPathBias)) : 0.48,
    chapter,
    bossName: `${chapter.bossName} +${endlessTier}`,
    bossVariant: chapter.bossVariant,
    isEndless: true,
  };
}

export function getLevelName(level: number, characterId?: CharacterId): string {
  return getLevelSpec(level, characterId).name;
}

export function getLevelsForChapter(chapterId: ChapterId, characterId?: CharacterId): LevelMeta[] {
  const base = CAMPAIGN_LEVELS.filter((l) => l.chapterId === chapterId);
  if (!characterId) return base;
  return base.map((m) => {
    const spec = getLevelSpec(m.level, characterId);
    return {
      ...m,
      name: spec.name,
      bonusGoalLabel: spec.bonusGoalLabel,
      loopFactor: spec.loopFactor,
      minPathRatio: spec.minPathRatio,
      gridBonusCols: spec.gridBonusCols,
      gridBonusRows: spec.gridBonusRows,
    };
  });
}

export function getChapterUnlockRequirement(chapter: ChapterDef): string | null {
  if (chapter.number <= 1) return null;
  const prev = CHAPTERS[chapter.number - 2];
  return `Termine le chapitre ${prev.number} (${prev.name}, niveau ${prev.endLevel})`;
}

export function isChapterComplete(
  levels: Record<string, LevelProgress>,
  difficulty: DifficultyId,
  chapter: ChapterDef,
): boolean {
  for (let lvl = chapter.startLevel; lvl <= chapter.endLevel; lvl++) {
    if (!levels[`${difficulty}:${lvl}`]?.completed) return false;
  }
  return true;
}

export function getChapterProgress(
  levels: Record<string, LevelProgress>,
  difficulty: DifficultyId,
  chapter: ChapterDef,
): { completed: number; total: number; stars: number; maxStars: number } {
  let completed = 0;
  let stars = 0;
  const total = chapter.endLevel - chapter.startLevel + 1;
  for (let lvl = chapter.startLevel; lvl <= chapter.endLevel; lvl++) {
    const rec = levels[`${difficulty}:${lvl}`];
    if (rec?.completed) completed += 1;
    stars += rec?.stars ?? 0;
  }
  return { completed, total, stars, maxStars: total * 3 };
}
