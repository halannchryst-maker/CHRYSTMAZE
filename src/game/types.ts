export type GameScreenState =
  | 'TITLE_MENU'
  | 'CHARACTER_SELECT'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_COMPLETE'
  | 'GAME_OVER';

export type DifficultyId = 'facile' | 'normale' | 'difficile';

export type GameModeId = 'classic' | 'echo' | 'timed' | 'arena';

export type DecorThemeId = 'classic' | 'horror' | 'ice' | 'magma' | 'emerald' | 'cyber' | 'astral';

export type RandomEventId = 'golden_rain' | 'torch_dim' | 'guardian_frenzy';

export type CharacterId =
  | 'Sorcier'
  | 'Archer'
  | 'Mercenaire'
  | 'Sorciere'
  | 'Robot'
  | 'Chevalier'
  | 'Magicienne';

export type BubbleType = 'point' | 'bonus' | 'malus' | 'lumiere' | 'gel' | 'piege' | 'cle';

export interface CharacterProfile {
  id: CharacterId;
  label: string;
  image: string;
  accent: string;
  role: string;
  bonusLabel: string;
  speedMult: number;
  maxHp: number;
  fireCooldown: number;
  lightBonus: number;
  magnetRadius: number;
  projectileSpeed: number;
  projectileColor: string;
  freezeHit: boolean;
  shieldRecharge: number;
  abilityName: string;
  abilityDesc: string;
  abilityCooldown: number;
}

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  cols: number;
  rows: number;
  baseEnemies: number;
  enemySpeed: number;
  enemyVision: number;
  enemyShootCooldown: number;
  lightRadius: number;
  darknessAlpha: number;
  bubbleQuotaRatio: number;
}

export interface GridCoord {
  row: number;
  col: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type GraphicsQuality = 'auto' | 'low' | 'balanced' | 'high';

export interface TouchControlsConfig {
  leftHanded: boolean;
  scale: number; // 0.8 - 1.3
  opacity: number; // 0.45 - 1.0
  joystickOffsetY: number; // -40 to 40 px
  actionsOffsetY: number; // -40 to 40 px
}

export interface LevelProgress {
  completed: boolean;
  stars: number; // 1 to 3
  bestTimeSec: number | null;
  bestScore: number;
  plays: number;
}

export type SaveSlotStatus = 'in_progress' | 'completed';

export type ChapterId = 'stone' | 'emerald' | 'frost' | 'magma' | 'shadow';

export type LevelPacingPhase =
  | 'discovery'
  | 'adaptation'
  | 'mastery'
  | 'tension'
  | 'challenge'
  | 'breathing'
  | 'boss'
  | 'renewal';

export type LevelObjectiveType = 'keys' | 'guardian' | 'bubbles' | 'purge';

export type BossVariant = 'stone' | 'emerald' | 'frost' | 'magma' | 'shadow';

export type EvolutionStage = 1 | 2 | 3;

export type EnvironmentMode = 'auto' | DecorThemeId;

export interface EvolutionHistoryEntry {
  characterId: CharacterId;
  fromStage: EvolutionStage;
  toStage: EvolutionStage;
  timestamp: number;
  level: number;
}

export interface CharacterEvolutionState {
  stage: EvolutionStage;
  xp: number;
  levelsCompleted: number;
  bossesDefeated: number;
}

export interface EvolutionSaveData {
  shards: number;
  enemiesTowardShard: number;
  characters: Partial<Record<CharacterId, CharacterEvolutionState>>;
  history: EvolutionHistoryEntry[];
}

/** Independent campaign save slot — never overwritten by other slots or replays. */
export interface SaveSlot {
  id: string;
  name: string;
  character: CharacterId;
  difficulty: DifficultyId;
  gameMode: Exclude<GameModeId, 'arena'>;
  theme: DecorThemeId;
  runSeed: number;
  currentLevel: number;
  completedLevels: number[];
  levelProgress: Record<string, LevelProgress>;
  claimedChapterRewards?: string[];
  evolution?: EvolutionSaveData;
  totalScore: number;
  elapsedSeconds: number;
  enemiesDefeated: number;
  trapCharges: number;
  status: SaveSlotStatus;
  createdAt: number;
  updatedAt: number;
}

export interface SavedRunData {
  level: number;
  score: number;
  elapsedSeconds: number;
  enemiesDefeated: number;
  character: CharacterId;
  difficulty: DifficultyId;
  gameMode: GameModeId;
  theme: DecorThemeId;
  runSeed: number;
  trapCharges: number;
  updatedAt: number;
}

export type AchievementId =
  | 'first_escape'
  | 'key_collector'
  | 'boss_slayer'
  | 'bubble_hunter'
  | 'sharpshooter'
  | 'perfect_run'
  | 'speed_runner'
  | 'survivor_wave5'
  | 'fusion_master'
  | 'maze_veteran'
  | 'chapter_1'
  | 'chapter_2'
  | 'chapter_3'
  | 'chapter_4'
  | 'chapter_5';

export interface AchievementDef {
  id: AchievementId;
  title: string;
  description: string;
  icon: string;
}

export interface PlayerStats {
  totalRuns: number;
  totalWins: number;
  totalDeaths: number;
  totalBubblesCollected: number;
  totalKeysCollected: number;
  totalEnemiesDefeated: number;
  totalBossesDefeated: number;
  totalPlayTimeSec: number;
  bestScoreOverall: number;
  bestWaveArena: number;
  companionFusions: number;
  perfectLevels: number;
  currentStreak?: number;
  bestStreak?: number;
  noDamageStreak?: number;
  bestNoDamageStreak?: number;
  dailyCompletedDates?: string[];
  earnedChapterTitles?: string[];
}

export type CustomCellType =
  | 'floor'
  | 'wall'
  | 'start'
  | 'exit'
  | 'key'
  | 'bubble'
  | 'enemy'
  | 'boss';

export interface CustomLevelData {
  id: string;
  name: string;
  cols: number;
  rows: number;
  grid: number[][]; // 0 floor, 1 wall, 2 exit
  entrance: GridCoord;
  exitTiles: GridCoord[];
  keys: GridCoord[];
  bubbles: GridCoord[];
  enemies: GridCoord[];
  boss: GridCoord | null;
  updatedAt: number;
}

export interface MazeValidationResult {
  valid: boolean;
  errors: string[];
  reachableCount: number;
  totalWalkable: number;
  unreachablePoints: GridCoord[];
  shortestPathLen?: number;
  attempts?: number;
  usedFallback?: boolean;
}

export interface DevFlags {
  enabled: boolean;
  invincible: boolean;
  unlockAllLevels: boolean;
  showCollisions: boolean;
  showPaths: boolean;
  showVision: boolean;
  showCoords: boolean;
}

export interface MazeData {
  level: number;
  cols: number;
  rows: number;
  tileSize: number;
  grid: number[][]; // 0 = floor, 1 = wall, 2 = exit
  explored: boolean[][];
  walls: Rect[];
  entrance: GridCoord;
  exitTiles: GridCoord[];
  exitRect: Rect;
  seed?: number;
  isCustom?: boolean;
  customName?: string;
}

export interface BubbleEntity {
  id: number;
  x: number;
  y: number;
  baseY: number;
  radius: number;
  type: BubbleType;
  phase: number;
  collected: boolean;
  goldRain?: boolean;
}

export interface TrapBubbleEntity {
  id: number;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  pulse: number;
}

export interface EnemyEntity {
  id: number;
  x: number;
  y: number;
  size: number;
  speed: number;
  hp: number;
  maxHp: number;
  vision: number;
  state: 'patrol' | 'chase';
  dirX: number;
  dirY: number;
  path: GridCoord[];
  recalcTimer: number;
  lastTargetCellKey: number;
  shootTimer: number;
  frozenTimer: number;
  trappedTimer: number;
  hitFlash: number;
  imageKey: CharacterId;
  archetype: 'scout' | 'shooter' | 'guardian';
  carriesKey?: boolean;
  bossVariant?: BossVariant;
  bossName?: string;
  bossMaxPhases?: 1 | 2 | 3;
  bossPhase?: 1 | 2 | 3;
  bossTelegraphTimer?: number;
  bossRecoverTimer?: number;
}

export interface ProjectileEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  owner: 'player' | 'enemy';
  color: string;
  life: number;
  slowsEnemy?: boolean;
  piercing?: boolean;
  damage?: number;
  hitEnemyIds?: Set<number>;
  heroStyle?: CharacterId;
}

export interface RingEffect {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface ActiveEffectView {
  id: 'speed' | 'slow' | 'light' | 'freeze';
  label: string;
  remaining: number;
  duration: number;
  color: string;
}

export interface SessionSummary {
  elapsedSec: number;
  levelsCompleted: number;
  shardsEarned: number;
  enemiesDefeated: number;
  recordsBeaten: number;
  scoreEarned: number;
  character: CharacterId;
}

export interface HudSnapshot {
  screen: GameScreenState;
  score: number;
  bestScore: number;
  level: number;
  hp: number;
  maxHp: number;
  bubblesCollected: number;
  bubblesQuota: number;
  keysCollected: number;
  keysTotal: number;
  bossCarriesKey: boolean;
  portalUnlocked: boolean;
  enemiesRemaining: number;
  enemiesDefeated: number;
  elapsedSeconds: number;
  character: CharacterId;
  difficulty: DifficultyId;
  gameMode: GameModeId;
  theme: DecorThemeId;
  sonarReady: boolean;
  sonarProgress: number;
  sonarRemaining: number;
  mistProgress: number;
  mistTimeLeft: number;
  inMist: boolean;
  arenaWave: number;
  arenaWaveBanner: string | null;
  activeEvent: { id: RandomEventId; label: string; remaining: number; duration: number; color: string } | null;
  companionActive: boolean;
  companionCharges: number;
  companionChargesNeeded: number;
  trackIndex: number;
  trackName: string;
  trackCount: number;
  playlistAuto: boolean;
  effects: ActiveEffectView[];
  fireReadyRatio: number;
  shieldReady: boolean;
  shieldProgress: number;
  trapCharges: number;
  maxTrapCharges: number;
  bossAlive: boolean;
  bossHp: number;
  bossMaxHp: number;
  bossName?: string;
  bossPhase?: 1 | 2 | 3;
  bossMaxPhases?: 1 | 2 | 3;
  bossVariant?: BossVariant;
  chapterNumber?: number;
  chapterName?: string;
  levelTitle?: string;
  levelPhaseLabel?: string;
  objectiveType?: LevelObjectiveType;
  objectiveLabel?: string;
  objectiveDone?: number;
  objectiveTarget?: number;
  bonusGoalLabel?: string;
  abilityName: string;
  abilityReady: boolean;
  abilityProgress: number;
  abilityRemaining: number;
  muted: boolean;
  musicMuted: boolean;
  sfxMuted: boolean;
  volume: number;
  musicVolume: number;
  sfxVolume: number;
  graphicsQuality: GraphicsQuality;
  effectiveQuality: Exclude<GraphicsQuality, 'auto'>;
  runSeed: number;
  levelSeed: number;
  lastLevelStars: number;
  lastLevelScore: number;
  lastLevelBestScore: number;
  lastLevelTimeSec?: number;
  lastLevelBestTimeSec?: number | null;
  lastLevelThreeStarSec?: number;
  lastLevelDamageTaken?: number;
  lastLevelBonusGoal?: {
    label: string;
    achieved: boolean;
    rewardScore: number;
    rewardShards: number;
    rewardXp: number;
  } | null;
  lastLevelShardsEarned?: number;
  lastLevelXpEarned?: number;
  lastLevelChapterReward?: {
    chapterNumber: number;
    name: string;
    title: string;
    bonusScore: number;
    shards: number;
    xp: number;
    accent: string;
    isCampaignFinale: boolean;
  } | null;
  heroEvoXp?: number;
  heroEvoNextXp?: number;
  comboCount?: number;
  comboMult?: number;
  comboTimerRatio?: number;
  currentStreak?: number;
  noDamageStreak?: number;
  isDailyChallenge?: boolean;
  dailyLabel?: string;
  dailyCompletedToday?: boolean;
  portalExiting?: boolean;
  playerDying?: boolean;
  bossArrival?: {
    name: string;
    chapterNumber: number;
    variant: BossVariant;
    maxPhases: 1 | 2 | 3;
    accent: string;
  } | null;
  isNewLevelRecord: boolean;
  isReplayMode: boolean;
  activeSaveSlotId: string | null;
  activeSaveSlotName: string | null;
  saveSlotsCount: number;
  activeSaveSlot: SaveSlot | null;
  invincible: boolean;
  minimapVisible: boolean;
  highContrastMode?: boolean;
  mazeBrightness?: number;
  lastSavedAt?: number | null;
  sessionSummary?: SessionSummary | null;
  levelBonus: number;
  recentAchievement: AchievementDef | null;
  savedRun: SavedRunData | null;
  evolutionStage?: EvolutionStage;
  evolutionShards?: number;
  evolutionReadyCount?: number;
  environmentMode?: EnvironmentMode;
  activeEnvironmentLabel?: string;
  activeHeroDecorId?: string;
  heroDecorOverrideId?: string | null;
  chapterBanner?: {
    chapterNumber: number;
    title: string;
    subtitle: string;
    accent: string;
    isBoss: boolean;
    biomeId?: ChapterId;
    narrative?: string;
    mechanic?: string;
    tip?: string;
  } | null;
}
