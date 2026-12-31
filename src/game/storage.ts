import {
  createDefaultEvolution,
  ensureSlotEvolution,
  evolveCharacterInSlot,
  getCharacterEvolutionState,
  normalizeEvolution,
} from './evolution';
import { CAMPAIGN_LEVEL_COUNT } from './levels';
import type {
  AchievementId,
  CharacterId,
  CustomLevelData,
  DecorThemeId,
  DifficultyId,
  EnvironmentMode,
  EvolutionStage,
  GameModeId,
  GraphicsQuality,
  LevelProgress,
  PlayerStats,
  SavedRunData,
  SaveSlot,
  SaveSlotStatus,
  TouchControlsConfig,
} from './types';

export const SAVE_VERSION = 3;
export const SAVE_STORAGE_KEY = 'chrystmaze_save_v3';
export const SAVE_V2_BACKUP_KEY = 'chrystmaze_save_v2';
export const MAX_SAVE_SLOTS = 20;
export const MAX_SAVE_JSON_BYTES = 1_000_000;
const MAX_LEVEL_ENTRIES = 1000;
const MAX_CUSTOM_LEVELS = 50;
const MAX_ACHIEVEMENTS = 200;
const MAX_CLAIMED_REWARDS = 50;
const VALID_LEVEL_KEY_RE = /^(facile|normale|difficile):[1-9]\d{0,2}$/;
const UNSAFE_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

// Legacy keys read safely for automatic one-time migration without deleting them
const LEGACY_KEYS = {
  bestScore: 'labyrinthe_bulles_best_score',
  volume: 'labyrinthe_bulles_volume',
  track: 'chrystmaze_music_track',
  playlistAuto: 'chrystmaze_playlist_auto',
  theme: 'chrystmaze_theme',
  mode: 'chrystmaze_mode',
};

export interface SavePreferences {
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  musicMuted: boolean;
  sfxMuted: boolean;
  trackIndex: number;
  playlistAuto: boolean;
  theme: DecorThemeId;
  environmentMode: EnvironmentMode;
  heroDecorsAutoMigrated?: boolean;
  lastMode: GameModeId;
  lastDifficulty: DifficultyId;
  lastCharacter: CharacterId;
  graphicsQuality: GraphicsQuality;
  touchControls: TouchControlsConfig;
  minimapVisible: boolean;
  highContrastMode: boolean;
  mazeBrightness: number;
  tutorialSeen: boolean;
}

export interface SaveDataV2 {
  version: number;
  updatedAt: number;
  preferences: SavePreferences;
  bestScores: Record<GameModeId, number>;
  /** Global independent level records. Key format: `${difficulty}:${level}` */
  levels: Record<string, LevelProgress>;
  /** Independent campaign save slots (never overwritten by new games or replays). */
  saveSlots: SaveSlot[];
  /** Currently selected/last played save slot id (nullable if no save exists yet). */
  activeSlotId: string | null;
  unlockedCharacters: CharacterId[];
  stats: PlayerStats;
  achievements: AchievementId[];
  customLevels: CustomLevelData[];
  /** Legacy mirror of the active save slot checkpoint for backwards compatibility. */
  savedRun: SavedRunData | null;
}

export const ALL_CHARACTER_IDS: CharacterId[] = [
  'Sorcier',
  'Archer',
  'Mercenaire',
  'Sorciere',
  'Robot',
  'Chevalier',
  'Magicienne',
];

export const DEFAULT_TOUCH_CONTROLS: TouchControlsConfig = {
  leftHanded: false,
  scale: 1,
  opacity: 0.9,
  joystickOffsetY: 0,
  actionsOffsetY: 0,
};

export function createDefaultStats(): PlayerStats {
  return {
    totalRuns: 0,
    totalWins: 0,
    totalDeaths: 0,
    totalBubblesCollected: 0,
    totalKeysCollected: 0,
    totalEnemiesDefeated: 0,
    totalBossesDefeated: 0,
    totalPlayTimeSec: 0,
    bestScoreOverall: 0,
    bestWaveArena: 0,
    companionFusions: 0,
    perfectLevels: 0,
    currentStreak: 0,
    bestStreak: 0,
    noDamageStreak: 0,
    bestNoDamageStreak: 0,
    dailyCompletedDates: [],
    earnedChapterTitles: [],
  };
}

export function createDefaultSave(): SaveDataV2 {
  return {
    version: SAVE_VERSION,
    updatedAt: Date.now(),
    preferences: {
      musicVolume: 0.65,
      sfxVolume: 0.85,
      muted: false,
      musicMuted: false,
      sfxMuted: false,
      trackIndex: 0,
      playlistAuto: true,
      theme: 'classic',
      environmentMode: 'auto',
      heroDecorsAutoMigrated: true,
      lastMode: 'classic',
      lastDifficulty: 'normale',
      lastCharacter: 'Sorcier',
      graphicsQuality: 'auto',
      touchControls: { ...DEFAULT_TOUCH_CONTROLS },
      minimapVisible: true,
      highContrastMode: false,
      mazeBrightness: 1,
      tutorialSeen: false,
    },
    bestScores: {
      classic: 0,
      echo: 0,
      timed: 0,
      arena: 0,
    },
    levels: {},
    saveSlots: [],
    activeSlotId: null,
    unlockedCharacters: [...ALL_CHARACTER_IDS],
    stats: createDefaultStats(),
    achievements: [],
    customLevels: [],
    savedRun: null,
  };
}

export function levelKey(difficulty: DifficultyId, level: number): string {
  return `${difficulty}:${Math.max(1, Math.floor(level))}`;
}

function clamp(val: number, min: number, max: number, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? Math.max(min, Math.min(max, val)) : fallback;
}

const VALID_THEMES = new Set<DecorThemeId>(['classic', 'horror', 'ice', 'magma', 'emerald', 'cyber', 'astral']);
const VALID_MODES = new Set<GameModeId>(['classic', 'echo', 'timed', 'arena']);
const VALID_CAMPAIGN_MODES = new Set<Exclude<GameModeId, 'arena'>>(['classic', 'echo', 'timed']);
const VALID_DIFFS = new Set<DifficultyId>(['facile', 'normale', 'difficile']);
const VALID_QUALITY = new Set<GraphicsQuality>(['auto', 'low', 'balanced', 'high']);
const VALID_CHARS = new Set<CharacterId>(ALL_CHARACTER_IDS);

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function normalizeLevelProgressMap(raw: unknown): Record<string, LevelProgress> {
  const out: Record<string, LevelProgress> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  let count = 0;
  for (const [k, v] of Object.entries(raw as Record<string, Partial<LevelProgress>>)) {
    if (count >= MAX_LEVEL_ENTRIES) break;
    if (UNSAFE_OBJECT_KEYS.has(k) || !VALID_LEVEL_KEY_RE.test(k)) continue;
    if (!v || typeof v !== 'object') continue;
    out[k] = {
      completed: Boolean(v.completed),
      stars: Math.floor(clamp(v.stars ?? 0, 0, 3, 0)),
      bestTimeSec: typeof v.bestTimeSec === 'number' && Number.isFinite(v.bestTimeSec) ? Math.max(0, v.bestTimeSec) : null,
      bestScore: Math.max(0, Math.floor(clamp(v.bestScore ?? 0, 0, 1e9, 0))),
      plays: Math.max(0, Math.floor(clamp(v.plays ?? 0, 0, 1e7, 0))),
    };
    count += 1;
  }
  return out;
}

function normalizeSaveSlot(raw: unknown): SaveSlot | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<SaveSlot>;
  if (typeof s.id !== 'string' || !s.id.trim()) return null;
  const mode = s.gameMode && VALID_CAMPAIGN_MODES.has(s.gameMode) ? s.gameMode : 'classic';
  const diff = s.difficulty && VALID_DIFFS.has(s.difficulty) ? s.difficulty : 'normale';
  const char = s.character && VALID_CHARS.has(s.character) ? s.character : 'Sorcier';
  const theme = s.theme && VALID_THEMES.has(s.theme) ? s.theme : 'classic';
  const completedLevels = Array.isArray(s.completedLevels)
    ? Array.from(
        new Set(
          s.completedLevels
            .filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 1)
            .map((n) => Math.min(999, Math.floor(n))),
        ),
      ).sort((a, b) => a - b)
    : [];
  const currentLevel = Math.max(1, Math.min(999, Math.floor(clamp(s.currentLevel ?? 1, 1, 999, 1))));
  const inferredStatus: SaveSlotStatus =
    s.status === 'completed' || completedLevels.length >= CAMPAIGN_LEVEL_COUNT ? 'completed' : 'in_progress';
  const now = Date.now();
  return {
    id: s.id.trim().slice(0, 64),
    name: typeof s.name === 'string' && s.name.trim() ? s.name.trim().slice(0, 40) : 'Partie',
    character: char,
    difficulty: diff,
    gameMode: mode,
    theme,
    runSeed: Math.max(1, Math.floor(clamp(s.runSeed ?? 1, 1, 0x7fffffff, 1))),
    currentLevel,
    completedLevels,
    levelProgress: normalizeLevelProgressMap(s.levelProgress),
    claimedChapterRewards: Array.isArray(s.claimedChapterRewards)
      ? Array.from(
          new Set(
            s.claimedChapterRewards
              .filter((id): id is string => typeof id === 'string' && id.trim().length > 0 && id.length <= 64)
              .map((id) => id.trim()),
          ),
        ).slice(0, MAX_CLAIMED_REWARDS)
      : [],
    evolution: normalizeEvolution(s.evolution),
    totalScore: Math.max(0, Math.floor(clamp(s.totalScore ?? 0, 0, 1e9, 0))),
    elapsedSeconds: Math.max(0, clamp(s.elapsedSeconds ?? 0, 0, 1e8, 0)),
    enemiesDefeated: Math.max(0, Math.floor(clamp(s.enemiesDefeated ?? 0, 0, 1e7, 0))),
    trapCharges: Math.max(0, Math.floor(clamp(s.trapCharges ?? 2, 0, 4, 2))),
    status: inferredStatus,
    createdAt: typeof s.createdAt === 'number' && Number.isFinite(s.createdAt) ? s.createdAt : now,
    updatedAt: typeof s.updatedAt === 'number' && Number.isFinite(s.updatedAt) ? s.updatedAt : now,
  };
}

function slotToLegacySavedRun(slot: SaveSlot): SavedRunData {
  return {
    level: slot.currentLevel,
    score: slot.totalScore,
    elapsedSeconds: slot.elapsedSeconds,
    enemiesDefeated: slot.enemiesDefeated,
    character: slot.character,
    difficulty: slot.difficulty,
    gameMode: slot.gameMode,
    theme: slot.theme,
    runSeed: slot.runSeed,
    trapCharges: slot.trapCharges,
    updatedAt: slot.updatedAt,
  };
}

function generateSlotId(): string {
  return `slot_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/** Safely migrates raw parsed JSON (legacy v1, v2, or v3) into a validated SaveDataV2 (version 3) object. */
export function normalizeSave(raw: unknown): SaveDataV2 {
  const base = createDefaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<SaveDataV2>;

  if (obj.preferences && typeof obj.preferences === 'object') {
    const p = obj.preferences;
    base.preferences.musicVolume = clamp(p.musicVolume, 0, 1, base.preferences.musicVolume);
    base.preferences.sfxVolume = clamp(p.sfxVolume, 0, 1, base.preferences.sfxVolume);
    base.preferences.muted = Boolean(p.muted);
    base.preferences.musicMuted = Boolean(p.musicMuted);
    base.preferences.sfxMuted = Boolean(p.sfxMuted);
    base.preferences.trackIndex = Math.max(0, Math.floor(clamp(p.trackIndex, 0, 8, 0)));
    base.preferences.playlistAuto = p.playlistAuto !== false;
    if (p.theme && VALID_THEMES.has(p.theme)) base.preferences.theme = p.theme;
    if (p.environmentMode === 'auto' || (p.environmentMode && VALID_THEMES.has(p.environmentMode))) {
      base.preferences.environmentMode = p.heroDecorsAutoMigrated ? p.environmentMode : 'auto';
    } else {
      base.preferences.environmentMode = 'auto';
    }
    base.preferences.heroDecorsAutoMigrated = true;
    if (p.lastMode && VALID_MODES.has(p.lastMode)) base.preferences.lastMode = p.lastMode;
    if (p.lastDifficulty && VALID_DIFFS.has(p.lastDifficulty)) base.preferences.lastDifficulty = p.lastDifficulty;
    if (p.lastCharacter && VALID_CHARS.has(p.lastCharacter)) base.preferences.lastCharacter = p.lastCharacter;
    if (p.graphicsQuality && VALID_QUALITY.has(p.graphicsQuality)) base.preferences.graphicsQuality = p.graphicsQuality;
    base.preferences.minimapVisible = p.minimapVisible !== false;
    base.preferences.highContrastMode = Boolean(p.highContrastMode);
    base.preferences.mazeBrightness = clamp(p.mazeBrightness, 0.7, 1.45, 1);
    base.preferences.tutorialSeen = Boolean(p.tutorialSeen);

    if (p.touchControls && typeof p.touchControls === 'object') {
      const tc = p.touchControls;
      base.preferences.touchControls = {
        leftHanded: Boolean(tc.leftHanded),
        scale: clamp(tc.scale, 0.8, 1.3, 1),
        opacity: clamp(tc.opacity, 0.45, 1, 0.9),
        joystickOffsetY: clamp(tc.joystickOffsetY, -40, 40, 0),
        actionsOffsetY: clamp(tc.actionsOffsetY, -40, 40, 0),
      };
    }
  }

  if (obj.bestScores && typeof obj.bestScores === 'object') {
    for (const mode of VALID_MODES) {
      base.bestScores[mode] = Math.max(0, Math.floor(clamp(obj.bestScores[mode], 0, 1e9, 0)));
    }
  }

  // Global records per `${difficulty}:${level}`
  base.levels = normalizeLevelProgressMap(obj.levels);

  if (Array.isArray(obj.unlockedCharacters)) {
    const valid = obj.unlockedCharacters.filter((c): c is CharacterId => VALID_CHARS.has(c));
    if (valid.length > 0) {
      base.unlockedCharacters = Array.from(new Set(valid));
    }
  }

  if (obj.stats && typeof obj.stats === 'object') {
    const s = obj.stats;
    base.stats = {
      totalRuns: Math.max(0, Math.floor(clamp(s.totalRuns, 0, 1e8, 0))),
      totalWins: Math.max(0, Math.floor(clamp(s.totalWins, 0, 1e8, 0))),
      totalDeaths: Math.max(0, Math.floor(clamp(s.totalDeaths, 0, 1e8, 0))),
      totalBubblesCollected: Math.max(0, Math.floor(clamp(s.totalBubblesCollected, 0, 1e9, 0))),
      totalKeysCollected: Math.max(0, Math.floor(clamp(s.totalKeysCollected, 0, 1e9, 0))),
      totalEnemiesDefeated: Math.max(0, Math.floor(clamp(s.totalEnemiesDefeated, 0, 1e9, 0))),
      totalBossesDefeated: Math.max(0, Math.floor(clamp(s.totalBossesDefeated, 0, 1e8, 0))),
      totalPlayTimeSec: Math.max(0, clamp(s.totalPlayTimeSec, 0, 1e9, 0)),
      bestScoreOverall: Math.max(0, Math.floor(clamp(s.bestScoreOverall, 0, 1e9, 0))),
      bestWaveArena: Math.max(0, Math.floor(clamp(s.bestWaveArena, 0, 1e6, 0))),
      companionFusions: Math.max(0, Math.floor(clamp(s.companionFusions, 0, 1e8, 0))),
      perfectLevels: Math.max(0, Math.floor(clamp(s.perfectLevels, 0, 1e8, 0))),
      currentStreak: Math.max(0, Math.floor(clamp(s.currentStreak ?? 0, 0, 1e6, 0))),
      bestStreak: Math.max(0, Math.floor(clamp(s.bestStreak ?? 0, 0, 1e6, 0))),
      noDamageStreak: Math.max(0, Math.floor(clamp(s.noDamageStreak ?? 0, 0, 1e6, 0))),
      bestNoDamageStreak: Math.max(0, Math.floor(clamp(s.bestNoDamageStreak ?? 0, 0, 1e6, 0))),
      dailyCompletedDates: Array.isArray(s.dailyCompletedDates)
        ? Array.from(
            new Set(
              s.dailyCompletedDates.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)),
            ),
          ).slice(-60)
        : [],
      earnedChapterTitles: Array.isArray(s.earnedChapterTitles)
        ? Array.from(
            new Set(
              s.earnedChapterTitles.filter((t): t is string => typeof t === 'string' && t.trim().length > 0 && t.length <= 64),
            ),
          ).slice(0, 20)
        : [],
    };
  }

  if (Array.isArray(obj.achievements)) {
    base.achievements = Array.from(
      new Set(
        obj.achievements
          .filter((a): a is AchievementId => typeof a === 'string' && a.trim().length > 0 && a.length <= 64)
          .map((a) => a.trim() as AchievementId),
      ),
    ).slice(0, MAX_ACHIEVEMENTS);
  }

  if (Array.isArray(obj.customLevels)) {
    base.customLevels = obj.customLevels
      .filter(
        (lvl): lvl is CustomLevelData => {
          if (!lvl || typeof lvl !== 'object') return false;
          if (typeof lvl.id !== 'string' || lvl.id.trim().length === 0 || lvl.id.length > 64) return false;
          if (!Array.isArray(lvl.grid) || lvl.grid.length < 5 || lvl.grid.length > 25) return false;
          const firstRow = lvl.grid[0];
          if (!Array.isArray(firstRow) || firstRow.length < 5 || firstRow.length > 35) return false;
          const cols = firstRow.length;
          return lvl.grid.every(
            (row: unknown) =>
              Array.isArray(row) &&
              row.length === cols &&
              row.every((cell: unknown) => cell === 0 || cell === 1 || typeof cell === 'number'),
          );
        },
      )
      .slice(0, MAX_CUSTOM_LEVELS);
  }

  // Normalize legacy savedRun checkpoint
  if (obj.savedRun && typeof obj.savedRun === 'object') {
    const sr = obj.savedRun as Partial<SavedRunData>;
    const mode = sr.gameMode && VALID_MODES.has(sr.gameMode) ? sr.gameMode : null;
    const diff = sr.difficulty && VALID_DIFFS.has(sr.difficulty) ? sr.difficulty : null;
    const char = sr.character && VALID_CHARS.has(sr.character) ? sr.character : null;
    const theme = sr.theme && VALID_THEMES.has(sr.theme) ? sr.theme : 'classic';
    const lvl = typeof sr.level === 'number' && Number.isFinite(sr.level) ? Math.floor(sr.level) : 0;
    if (mode && mode !== 'arena' && diff && char && lvl >= 1) {
      base.savedRun = {
        level: Math.min(999, lvl),
        score: Math.max(0, Math.floor(clamp(sr.score ?? 0, 0, 1e9, 0))),
        elapsedSeconds: Math.max(0, clamp(sr.elapsedSeconds ?? 0, 0, 1e8, 0)),
        enemiesDefeated: Math.max(0, Math.floor(clamp(sr.enemiesDefeated ?? 0, 0, 1e7, 0))),
        character: char,
        difficulty: diff,
        gameMode: mode,
        theme,
        runSeed: Math.max(1, Math.floor(clamp(sr.runSeed ?? 1, 1, 0x7fffffff, 1))),
        trapCharges: Math.max(0, Math.floor(clamp(sr.trapCharges ?? 2, 0, 4, 2))),
        updatedAt: typeof sr.updatedAt === 'number' && Number.isFinite(sr.updatedAt) ? sr.updatedAt : Date.now(),
      };
    }
  }

  // Normalize v3 save slots
  if (Array.isArray(obj.saveSlots)) {
    const seenIds = new Set<string>();
    const slots: SaveSlot[] = [];
    for (const rawSlot of obj.saveSlots) {
      const normalized = normalizeSaveSlot(rawSlot);
      if (normalized && !seenIds.has(normalized.id)) {
        seenIds.add(normalized.id);
        slots.push(normalized);
      }
    }
    base.saveSlots = slots
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_SAVE_SLOTS);
  }

  // Automatic lossless migration from v2 savedRun / levels into a preserved SaveSlot
  const hasAnyCompletedLevel = Object.values(base.levels).some((l) => l.completed);
  if (base.saveSlots.length === 0 && (base.savedRun || hasAnyCompletedLevel)) {
    const sr = base.savedRun;
    const diff = sr?.difficulty ?? base.preferences.lastDifficulty;
    const completedNums: number[] = [];
    const slotLevels: Record<string, LevelProgress> = {};
    for (const [k, lp] of Object.entries(base.levels)) {
      if (k.startsWith(`${diff}:`) && lp.completed) {
        const parsedLvl = Number.parseInt(k.split(':')[1] ?? '', 10);
        if (Number.isFinite(parsedLvl) && parsedLvl >= 1) {
          completedNums.push(parsedLvl);
        }
        slotLevels[k] = { ...lp };
      }
    }
    completedNums.sort((a, b) => a - b);
    const now = sr?.updatedAt ?? Date.now();
    const migratedSlot: SaveSlot = {
      id: 'migrated_v2_slot',
      name: 'Partie sauvegardée',
      character: sr?.character ?? base.preferences.lastCharacter,
      difficulty: diff,
      gameMode: (sr?.gameMode && sr.gameMode !== 'arena' ? sr.gameMode : 'classic'),
      theme: sr?.theme ?? base.preferences.theme,
      runSeed: sr?.runSeed ?? 12345,
      currentLevel: sr?.level ?? (completedNums.length > 0 ? Math.min(CAMPAIGN_LEVEL_COUNT, completedNums[completedNums.length - 1] + 1) : 1),
      completedLevels: completedNums,
      levelProgress: slotLevels,
      totalScore: sr?.score ?? 0,
      elapsedSeconds: sr?.elapsedSeconds ?? 0,
      enemiesDefeated: sr?.enemiesDefeated ?? 0,
      trapCharges: sr?.trapCharges ?? 2,
      status: completedNums.length >= CAMPAIGN_LEVEL_COUNT ? 'completed' : 'in_progress',
      createdAt: now,
      updatedAt: now,
    };
    base.saveSlots = [migratedSlot];
    base.activeSlotId = migratedSlot.id;
    base.savedRun = slotToLegacySavedRun(migratedSlot);
  }

  // Ensure activeSlotId always points to a valid existing slot or null
  if (typeof obj.activeSlotId === 'string' && base.saveSlots.some((s) => s.id === obj.activeSlotId)) {
    base.activeSlotId = obj.activeSlotId;
  } else if (base.saveSlots.length > 0) {
    const mostRecent = [...base.saveSlots].sort((a, b) => b.updatedAt - a.updatedAt)[0];
    base.activeSlotId = mostRecent.id;
  } else {
    base.activeSlotId = null;
  }

  // Keep savedRun mirrored to the active slot when available
  if (base.activeSlotId) {
    const active = base.saveSlots.find((s) => s.id === base.activeSlotId);
    if (active) {
      base.savedRun = slotToLegacySavedRun(active);
    }
  }

  base.version = SAVE_VERSION;
  base.updatedAt = typeof obj.updatedAt === 'number' ? obj.updatedAt : Date.now();
  return base;
}

/** Reads legacy v1 localStorage keys without wiping them. */
export function migrateFromLegacy(storage: Storage | null): SaveDataV2 {
  const save = createDefaultSave();
  if (!storage) return save;

  try {
    const legacyBest = storage.getItem(LEGACY_KEYS.bestScore);
    if (legacyBest !== null) {
      const parsed = Number.parseInt(legacyBest, 10);
      if (Number.isFinite(parsed) && parsed > 0) {
        save.bestScores.classic = parsed;
        save.stats.bestScoreOverall = parsed;
      }
    }
    const legacyVol = storage.getItem(LEGACY_KEYS.volume);
    if (legacyVol !== null) {
      const parsed = Number.parseFloat(legacyVol);
      if (Number.isFinite(parsed)) {
        const v = Math.max(0, Math.min(1, parsed));
        save.preferences.musicVolume = v;
        save.preferences.sfxVolume = v;
      }
    }
    const legacyTrack = storage.getItem(LEGACY_KEYS.track);
    if (legacyTrack !== null) {
      const idx = Number.parseInt(legacyTrack, 10);
      if (Number.isFinite(idx) && idx >= 0 && idx < 9) save.preferences.trackIndex = idx;
    }
    if (storage.getItem(LEGACY_KEYS.playlistAuto) === '0') {
      save.preferences.playlistAuto = false;
    }
    const legacyTheme = storage.getItem(LEGACY_KEYS.theme) as DecorThemeId | null;
    if (legacyTheme && VALID_THEMES.has(legacyTheme)) {
      save.preferences.theme = legacyTheme;
    }
    const legacyMode = storage.getItem(LEGACY_KEYS.mode) as GameModeId | null;
    if (legacyMode && VALID_MODES.has(legacyMode)) {
      save.preferences.lastMode = legacyMode;
    }
  } catch {
    // Ignore storage read errors
  }

  return save;
}

let cachedSave: SaveDataV2 | null = null;

export function resetSaveCache(): void {
  cachedSave = null;
}

export function loadSave(customStorage?: Storage): SaveDataV2 {
  if (!customStorage && cachedSave) return cachedSave;
  const storage = customStorage ?? getStorage();
  if (!storage) {
    const fresh = createDefaultSave();
    if (!customStorage) cachedSave = fresh;
    return fresh;
  }

  // 1. Primary v3 save
  try {
    const rawV3 = storage.getItem(SAVE_STORAGE_KEY);
    if (rawV3) {
      const parsed = JSON.parse(rawV3);
      const normalized = normalizeSave(parsed);
      if (!customStorage) cachedSave = normalized;
      return normalized;
    }
  } catch {
    // Fall through to v2 backup on corrupted JSON
  }

  // 2. Seamless non-destructive migration from v2 save (keeps v2 key untouched!)
  try {
    const rawV2 = storage.getItem(SAVE_V2_BACKUP_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      const migrated = normalizeSave(parsed);
      persistSave(migrated, storage);
      if (!customStorage) cachedSave = migrated;
      return migrated;
    }
  } catch {
    // Fall through to legacy v1 migration
  }

  // 3. Fallback migration from legacy v1 keys
  const migrated = migrateFromLegacy(storage);
  persistSave(migrated, storage);
  if (!customStorage) cachedSave = migrated;
  return migrated;
}

let lastStorageError: string | null = null;

export function getLastStorageError(): string | null {
  return lastStorageError;
}

export function clearLastStorageError(): void {
  lastStorageError = null;
}

export function persistSave(save: SaveDataV2, customStorage?: Storage): void {
  save.version = SAVE_VERSION;
  save.updatedAt = Date.now();
  if (!customStorage) cachedSave = save;
  const storage = customStorage ?? getStorage();
  if (!storage) return;
  try {
    storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
    // Mirror legacy keys for backwards compatibility with older reads (never deletes v2 backup)
    storage.setItem(LEGACY_KEYS.bestScore, String(save.stats.bestScoreOverall));
    storage.setItem(LEGACY_KEYS.theme, save.preferences.theme);
    storage.setItem(LEGACY_KEYS.mode, save.preferences.lastMode);
    if (!customStorage) lastStorageError = null;
  } catch (err) {
    const isQuota =
      err instanceof Error &&
      (err.name === 'QuotaExceededError' || /quota/i.test(err.message));
    if (!customStorage) {
      lastStorageError = isQuota
        ? 'Espace de stockage local saturé : certaines données récentes peuvent ne pas être enregistrées.'
        : 'Impossible d’enregistrer la sauvegarde locale.';
    }
  }
}

export function updateSave(mutator: (draft: SaveDataV2) => void, customStorage?: Storage): SaveDataV2 {
  const save = loadSave(customStorage);
  mutator(save);
  persistSave(save, customStorage);
  return save;
}

/** Returns the highest unlocked level index for a difficulty (level 1 is always unlocked). */
export function getHighestUnlockedLevel(save: SaveDataV2, difficulty: DifficultyId): number {
  let maxCompleted = 0;
  for (let lvl = 1; lvl <= 999; lvl++) {
    const entry = save.levels[levelKey(difficulty, lvl)];
    if (entry?.completed) {
      maxCompleted = lvl;
    } else {
      break;
    }
  }
  return maxCompleted + 1;
}

export function exportSaveJson(save?: SaveDataV2): string {
  return JSON.stringify(save ?? loadSave(), null, 2);
}

export function importSaveJson(
  jsonText: string,
  customStorage?: Storage,
): { ok: true; save: SaveDataV2 } | { ok: false; error: string } {
  if (typeof jsonText !== 'string' || jsonText.length > MAX_SAVE_JSON_BYTES) {
    return { ok: false, error: 'Fichier de sauvegarde trop volumineux (max 1 Mo).' };
  }
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'Fichier de sauvegarde invalide.' };
    }
    const normalized = normalizeSave(parsed);
    persistSave(normalized, customStorage);
    return { ok: true, save: normalized };
  } catch {
    return { ok: false, error: 'Impossible de lire le fichier de sauvegarde.' };
  }
}

// ============================================================
// Multi-Save Slot API (A. Sauvegardes indépendantes)
// ============================================================

export function listSaveSlots(customStorage?: Storage): SaveSlot[] {
  const save = loadSave(customStorage);
  return [...save.saveSlots].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getSaveSlotById(slotId: string | null | undefined, customStorage?: Storage): SaveSlot | null {
  if (!slotId) return null;
  const save = loadSave(customStorage);
  return save.saveSlots.find((s) => s.id === slotId) ?? null;
}

export function getActiveSaveSlot(customStorage?: Storage): SaveSlot | null {
  const save = loadSave(customStorage);
  if (save.activeSlotId) {
    const found = save.saveSlots.find((s) => s.id === save.activeSlotId);
    if (found) return found;
  }
  if (save.saveSlots.length > 0) {
    return [...save.saveSlots].sort((a, b) => b.updatedAt - a.updatedAt)[0];
  }
  return null;
}

export function listSaveSlotsForCharacter(characterId: CharacterId, customStorage?: Storage): SaveSlot[] {
  const save = loadSave(customStorage);
  return save.saveSlots
    .filter((s) => s.character === characterId)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getSaveSlotForCharacter(characterId: CharacterId, customStorage?: Storage): SaveSlot | null {
  const slots = listSaveSlotsForCharacter(characterId, customStorage);
  return slots[0] ?? null;
}

export function setActiveSaveSlot(slotId: string | null, customStorage?: Storage): SaveSlot | null {
  let active: SaveSlot | null = null;
  updateSave((s) => {
    if (!slotId) {
      s.activeSlotId = null;
      s.savedRun = null;
      return;
    }
    const found = s.saveSlots.find((slot) => slot.id === slotId);
    if (found) {
      s.activeSlotId = found.id;
      s.savedRun = slotToLegacySavedRun(found);
      active = found;
    }
  }, customStorage);
  return active;
}

export interface CreateSaveSlotInput {
  name?: string;
  character: CharacterId;
  difficulty: DifficultyId;
  gameMode: Exclude<GameModeId, 'arena'>;
  theme: DecorThemeId;
  runSeed: number;
  currentLevel?: number;
}

const HERO_SAVE_NAME_TEMPLATES: Record<CharacterId, string[]> = {
  Sorcier: ['Grimoire du Sorcier', 'Veille Astrale', 'Chronique des Runes', 'Comète d’Obsidienne', 'Orbe du Crépuscule'],
  Archer: ['Sentier de l’Archer', 'Flèche Émeraude', 'Chronique des Bois', 'Vent de la Clairière', 'Piste Sylvestre'],
  Mercenaire: ['Contrat du Mercenaire', 'Lame de Braise', 'Chronique d’Acier', 'Serment des Cendres', 'Marche de la Forge'],
  Sorciere: ['Miroir de la Sorcière', 'Éclat de Givre', 'Chronique Lunaire', 'Voile d’Hiver', 'Sortilège Pâle'],
  Robot: ['Protocole Robot', 'Circuit Cyan', 'Chronique Titan', 'Séquence Orbitale', 'Noyau Mécanique'],
  Chevalier: ['Blason du Chevalier', 'Bannière d’Or', 'Chronique Sacrée', 'Vœu de l’Aube', 'Lance d’Argent'],
  Magicienne: ['Prisme de la Magicienne', 'Perle d’Aurore', 'Chronique des Songes', 'Lueur d’Opale', 'Étoile Nacrée'],
};

function toRoman(num: number): string {
  const table: Array<[number, string]> = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = Math.max(1, Math.floor(num));
  let out = '';
  for (const [val, sym] of table) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

export function generateUniqueSaveName(
  character: CharacterId,
  customStorage?: Storage,
  avoidNames?: string[],
): string {
  const existing = loadSave(customStorage).saveSlots;
  const taken = new Set<string>(existing.map((s) => s.name.trim().toLowerCase()));
  if (avoidNames) {
    for (const n of avoidNames) {
      const clean = n.trim().toLowerCase();
      if (clean) taken.add(clean);
    }
  }

  const templates = HERO_SAVE_NAME_TEMPLATES[character] ?? [`Saga de ${character}`];
  const heroCount = existing.filter((s) => s.character === character).length;

  for (let round = 0; round < 50; round++) {
    for (let i = 0; i < templates.length; i++) {
      const base = templates[(i + heroCount) % templates.length];
      const candidate = round === 0 ? base : `${base} ${toRoman(round + 1)}`;
      if (!taken.has(candidate.toLowerCase())) {
        return candidate.slice(0, 32);
      }
    }
  }

  let idx = existing.length + 1;
  while (taken.has(`saga de ${character} #${idx}`.toLowerCase())) {
    idx += 1;
  }
  return `Saga de ${character} #${idx}`.slice(0, 32);
}

export function createSaveSlot(
  input: CreateSaveSlotInput,
  customStorage?: Storage,
): { ok: true; slot: SaveSlot } | { ok: false; error: string } {
  const current = loadSave(customStorage);
  if (current.saveSlots.length >= MAX_SAVE_SLOTS) {
    return {
      ok: false,
      error: `Limite de ${MAX_SAVE_SLOTS} sauvegardes atteinte. Supprime une ancienne partie pour en créer une nouvelle.`,
    };
  }

  const now = Date.now();
  const trimmedName = input.name?.trim().slice(0, 40);
  const slot: SaveSlot = {
    id: generateSlotId(),
    name: trimmedName || generateUniqueSaveName(input.character, customStorage),
    character: input.character,
    difficulty: input.difficulty,
    gameMode: input.gameMode,
    theme: input.theme,
    runSeed: Math.max(1, Math.floor(input.runSeed) || 1),
    currentLevel: Math.max(1, Math.floor(input.currentLevel ?? 1)),
    completedLevels: [],
    levelProgress: {},
    claimedChapterRewards: [],
    evolution: createDefaultEvolution(),
    totalScore: 0,
    elapsedSeconds: 0,
    enemiesDefeated: 0,
    trapCharges: 2,
    status: 'in_progress',
    createdAt: now,
    updatedAt: now,
  };

  updateSave((s) => {
    s.saveSlots.push(slot);
    s.activeSlotId = slot.id;
    s.savedRun = slotToLegacySavedRun(slot);
  }, customStorage);

  return { ok: true, slot };
}

export function renameSaveSlot(slotId: string, newName: string, customStorage?: Storage): boolean {
  const cleaned = newName.trim().slice(0, 40);
  if (!cleaned) return false;
  let updated = false;
  updateSave((s) => {
    const slot = s.saveSlots.find((item) => item.id === slotId);
    if (!slot) return;
    slot.name = cleaned;
    slot.updatedAt = Date.now();
    updated = true;
  }, customStorage);
  return updated;
}

/** Deletes ONLY the specified save slot. Other slots and global records stay untouched. */
export function deleteSaveSlot(slotId: string, customStorage?: Storage): boolean {
  let deleted = false;
  updateSave((s) => {
    const idx = s.saveSlots.findIndex((item) => item.id === slotId);
    if (idx === -1) return;
    s.saveSlots.splice(idx, 1);
    deleted = true;
    if (s.activeSlotId === slotId) {
      const next = [...s.saveSlots].sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? null;
      s.activeSlotId = next ? next.id : null;
      s.savedRun = next ? slotToLegacySavedRun(next) : null;
    }
  }, customStorage);
  return deleted;
}

export function updateSaveSlot(
  slotId: string,
  mutator: (slot: SaveSlot) => void,
  customStorage?: Storage,
): SaveSlot | null {
  let result: SaveSlot | null = null;
  updateSave((s) => {
    const slot = s.saveSlots.find((item) => item.id === slotId);
    if (!slot) return;
    mutator(slot);
    slot.updatedAt = Date.now();
    if (s.activeSlotId === slot.id) {
      s.savedRun = slotToLegacySavedRun(slot);
    }
    result = slot;
  }, customStorage);
  return result;
}

// ============================================================
// Independent Level Records & Progression Helpers (B. & C.)
// ============================================================

export function getLevelRecord(difficulty: DifficultyId, level: number, customStorage?: Storage): LevelProgress | null {
  const save = loadSave(customStorage);
  return save.levels[levelKey(difficulty, level)] ?? null;
}

/** Increments attempt count on defeat without ever wiping progress or lowering records. */
export function recordLevelAttempt(
  difficulty: DifficultyId,
  level: number,
  slotId?: string | null,
  customStorage?: Storage,
): void {
  const key = levelKey(difficulty, level);
  updateSave((s) => {
    const prev = s.levels[key];
    s.levels[key] = {
      completed: prev?.completed ?? false,
      stars: prev?.stars ?? 0,
      bestTimeSec: prev?.bestTimeSec ?? null,
      bestScore: prev?.bestScore ?? 0,
      plays: (prev?.plays ?? 0) + 1,
    };
    if (slotId) {
      const slot = s.saveSlots.find((item) => item.id === slotId);
      if (slot) {
        const sp = slot.levelProgress[key];
        slot.levelProgress[key] = {
          completed: sp?.completed ?? false,
          stars: sp?.stars ?? 0,
          bestTimeSec: sp?.bestTimeSec ?? null,
          bestScore: sp?.bestScore ?? 0,
          plays: (sp?.plays ?? 0) + 1,
        };
        slot.updatedAt = Date.now();
      }
    }
  }, customStorage);
}

export interface RecordLevelCompletionResult {
  prevBestScore: number;
  newBestScore: number;
  isNewRecord: boolean;
}

/**
 * Records a completed level against independent global records (only updating
 * bestScore/bestTimeSec/stars when strictly better) and optionally updates
 * the active save slot's campaign progression without ever regressing it.
 */
export function recordLevelCompletion(
  params: {
    difficulty: DifficultyId;
    level: number;
    levelScore: number;
    levelTimeSec: number;
    stars: number;
    slotId?: string | null;
    isReplay?: boolean;
    nextCheckpoint?: {
      totalScore: number;
      elapsedSeconds: number;
      enemiesDefeated: number;
      trapCharges: number;
    };
  },
  customStorage?: Storage,
): RecordLevelCompletionResult {
  const key = levelKey(params.difficulty, params.level);
  let prevBestScore = 0;
  let newBestScore = 0;
  let isNewRecord = false;

  updateSave((s) => {
    const prev = s.levels[key];
    prevBestScore = prev?.bestScore ?? 0;
    const clampedScore = Math.max(0, Math.floor(params.levelScore));
    isNewRecord = clampedScore > prevBestScore;
    newBestScore = Math.max(prevBestScore, clampedScore);

    s.levels[key] = {
      completed: true,
      stars: Math.max(prev?.stars ?? 0, Math.floor(clamp(params.stars, 1, 3, 1))),
      bestTimeSec:
        prev?.bestTimeSec != null
          ? Math.min(prev.bestTimeSec, Math.max(0, params.levelTimeSec))
          : Math.max(0, params.levelTimeSec),
      bestScore: newBestScore,
      plays: (prev?.plays ?? 0) + 1,
    };

    if (params.slotId) {
      const slot = s.saveSlots.find((item) => item.id === params.slotId);
      if (slot) {
        const sp = slot.levelProgress[key];
        slot.levelProgress[key] = {
          completed: true,
          stars: Math.max(sp?.stars ?? 0, Math.floor(clamp(params.stars, 1, 3, 1))),
          bestTimeSec:
            sp?.bestTimeSec != null
              ? Math.min(sp.bestTimeSec, Math.max(0, params.levelTimeSec))
              : Math.max(0, params.levelTimeSec),
          bestScore: Math.max(sp?.bestScore ?? 0, clampedScore),
          plays: (sp?.plays ?? 0) + 1,
        };

        // Replaying an earlier level NEVER regresses currentLevel or completedLevels!
        if (!params.isReplay) {
          if (!slot.completedLevels.includes(params.level)) {
            slot.completedLevels.push(params.level);
            slot.completedLevels.sort((a, b) => a - b);
          }
          slot.currentLevel = Math.max(slot.currentLevel, params.level + 1);
          if (slot.completedLevels.length >= CAMPAIGN_LEVEL_COUNT) {
            slot.status = 'completed';
          }
          if (params.nextCheckpoint) {
            slot.totalScore = Math.max(0, Math.floor(params.nextCheckpoint.totalScore));
            slot.elapsedSeconds = Math.max(0, params.nextCheckpoint.elapsedSeconds);
            slot.enemiesDefeated = Math.max(0, Math.floor(params.nextCheckpoint.enemiesDefeated));
            slot.trapCharges = Math.max(0, Math.min(4, Math.floor(params.nextCheckpoint.trapCharges)));
          }
        }
        slot.updatedAt = Date.now();
        if (s.activeSlotId === slot.id) {
          s.savedRun = slotToLegacySavedRun(slot);
        }
      }
    }
  }, customStorage);

  return { prevBestScore, newBestScore, isNewRecord };
}

// ============================================================
// Backwards-Compatible Single-Checkpoint Helpers
// ============================================================

export function getSavedRun(customStorage?: Storage): SavedRunData | null {
  const active = getActiveSaveSlot(customStorage);
  if (active) return slotToLegacySavedRun(active);
  return loadSave(customStorage).savedRun;
}

export function saveActiveRun(run: SavedRunData, customStorage?: Storage): void {
  if (run.gameMode === 'arena') return;
  updateSave((s) => {
    const cleanRun: SavedRunData = { ...run, updatedAt: Date.now() };
    s.savedRun = cleanRun;
    if (s.activeSlotId) {
      const slot = s.saveSlots.find((item) => item.id === s.activeSlotId);
      if (slot) {
        slot.currentLevel = Math.max(1, Math.floor(run.level));
        slot.totalScore = Math.max(0, Math.floor(run.score));
        slot.elapsedSeconds = Math.max(0, run.elapsedSeconds);
        slot.enemiesDefeated = Math.max(0, Math.floor(run.enemiesDefeated));
        slot.character = run.character;
        slot.difficulty = run.difficulty;
        slot.gameMode = run.gameMode as Exclude<GameModeId, 'arena'>;
        slot.theme = run.theme;
        slot.runSeed = run.runSeed;
        slot.trapCharges = Math.max(0, Math.min(4, Math.floor(run.trapCharges)));
        slot.updatedAt = cleanRun.updatedAt;
        return;
      }
    }
    // Create a slot transparently if legacy caller saved a run with no active slot (respecting slot cap)
    if (s.saveSlots.length >= MAX_SAVE_SLOTS) {
      return;
    }
    const now = cleanRun.updatedAt;
    const slot: SaveSlot = {
      id: generateSlotId(),
      name: `Partie ${s.saveSlots.length + 1}`,
      character: run.character,
      difficulty: run.difficulty,
      gameMode: run.gameMode as Exclude<GameModeId, 'arena'>,
      theme: run.theme,
      runSeed: run.runSeed,
      currentLevel: Math.max(1, Math.floor(run.level)),
      completedLevels: [],
      levelProgress: {},
      totalScore: Math.max(0, Math.floor(run.score)),
      elapsedSeconds: Math.max(0, run.elapsedSeconds),
      enemiesDefeated: Math.max(0, Math.floor(run.enemiesDefeated)),
      trapCharges: Math.max(0, Math.min(4, Math.floor(run.trapCharges))),
      status: 'in_progress',
      createdAt: now,
      updatedAt: now,
    };
    s.saveSlots.push(slot);
    s.activeSlotId = slot.id;
  }, customStorage);
}

export function clearSavedRun(customStorage?: Storage): void {
  updateSave((s) => {
    if (s.activeSlotId) {
      s.saveSlots = s.saveSlots.filter((item) => item.id !== s.activeSlotId);
      const next = [...s.saveSlots].sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? null;
      s.activeSlotId = next ? next.id : null;
      s.savedRun = next ? slotToLegacySavedRun(next) : null;
    } else {
      s.savedRun = null;
    }
  }, customStorage);
}

// ============================================================
// Character Evolution Persistence Helpers (per SaveSlot)
// ============================================================

export function awardEvolutionProgress(
  slotId: string | null | undefined,
  characterId: CharacterId,
  delta: {
    shards?: number;
    xp?: number;
    levelsCompleted?: number;
    bossesDefeated?: number;
    enemiesDefeated?: number;
  },
  customStorage?: Storage,
): void {
  if (!slotId) return;
  updateSave((s) => {
    const slot = s.saveSlots.find((item) => item.id === slotId);
    if (!slot) return;
    const evo = ensureSlotEvolution(slot);
    let shardGain = Math.max(0, Math.floor(delta.shards ?? 0));
    const enemies = Math.max(0, Math.floor(delta.enemiesDefeated ?? 0));
    if (enemies > 0) {
      const totalToward = evo.enemiesTowardShard + enemies;
      shardGain += Math.floor(totalToward / 5);
      evo.enemiesTowardShard = totalToward % 5;
    }
    evo.shards += shardGain;

    const prev = getCharacterEvolutionState(evo, characterId);
    evo.characters[characterId] = {
      stage: prev.stage,
      xp: prev.xp + Math.max(0, Math.floor(delta.xp ?? 0)),
      levelsCompleted: prev.levelsCompleted + Math.max(0, Math.floor(delta.levelsCompleted ?? 0)),
      bossesDefeated: prev.bossesDefeated + Math.max(0, Math.floor(delta.bossesDefeated ?? 0)),
    };
    slot.updatedAt = Date.now();
  }, customStorage);
}

export function evolveSlotCharacter(
  slotId: string | null | undefined,
  characterId: CharacterId,
  customStorage?: Storage,
): { ok: true; fromStage: EvolutionStage; toStage: EvolutionStage } | { ok: false; error: string } {
  if (!slotId) {
    return { ok: false, error: 'Démarre d’abord une partie sauvegardée pour faire évoluer un héros.' };
  }
  let result: { ok: true; fromStage: EvolutionStage; toStage: EvolutionStage } | { ok: false; error: string } = {
    ok: false,
    error: 'Sauvegarde introuvable.',
  };
  updateSave((s) => {
    const slot = s.saveSlots.find((item) => item.id === slotId);
    if (!slot) return;
    result = evolveCharacterInSlot(slot, characterId);
    if (result.ok) {
      slot.updatedAt = Date.now();
    }
  }, customStorage);
  return result;
}
