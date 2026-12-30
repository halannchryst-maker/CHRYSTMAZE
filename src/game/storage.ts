import type {
  AchievementId,
  CharacterId,
  CustomLevelData,
  DecorThemeId,
  DifficultyId,
  GameModeId,
  GraphicsQuality,
  LevelProgress,
  PlayerStats,
  SavedRunData,
  TouchControlsConfig,
} from './types';

export const SAVE_VERSION = 2;
export const SAVE_STORAGE_KEY = 'chrystmaze_save_v2';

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
  trackIndex: number;
  playlistAuto: boolean;
  theme: DecorThemeId;
  lastMode: GameModeId;
  lastDifficulty: DifficultyId;
  lastCharacter: CharacterId;
  graphicsQuality: GraphicsQuality;
  touchControls: TouchControlsConfig;
  minimapVisible: boolean;
  tutorialSeen: boolean;
}

export interface SaveDataV2 {
  version: number;
  updatedAt: number;
  preferences: SavePreferences;
  bestScores: Record<GameModeId, number>;
  /** Key format: `${difficulty}:${level}` */
  levels: Record<string, LevelProgress>;
  unlockedCharacters: CharacterId[];
  stats: PlayerStats;
  achievements: AchievementId[];
  customLevels: CustomLevelData[];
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
      trackIndex: 0,
      playlistAuto: true,
      theme: 'classic',
      lastMode: 'classic',
      lastDifficulty: 'normale',
      lastCharacter: 'Sorcier',
      graphicsQuality: 'auto',
      touchControls: { ...DEFAULT_TOUCH_CONTROLS },
      minimapVisible: true,
      tutorialSeen: false,
    },
    bestScores: {
      classic: 0,
      echo: 0,
      timed: 0,
      arena: 0,
    },
    levels: {},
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

const VALID_THEMES = new Set<DecorThemeId>(['classic', 'horror', 'ice', 'magma', 'emerald']);
const VALID_MODES = new Set<GameModeId>(['classic', 'echo', 'timed', 'arena']);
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

/** Safely migrates raw parsed JSON (legacy or v2) into a validated SaveDataV2 object. */
export function normalizeSave(raw: unknown): SaveDataV2 {
  const base = createDefaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<SaveDataV2>;

  if (obj.preferences && typeof obj.preferences === 'object') {
    const p = obj.preferences;
    base.preferences.musicVolume = clamp(p.musicVolume, 0, 1, base.preferences.musicVolume);
    base.preferences.sfxVolume = clamp(p.sfxVolume, 0, 1, base.preferences.sfxVolume);
    base.preferences.muted = Boolean(p.muted);
    base.preferences.trackIndex = Math.max(0, Math.floor(clamp(p.trackIndex, 0, 4, 0)));
    base.preferences.playlistAuto = p.playlistAuto !== false;
    if (p.theme && VALID_THEMES.has(p.theme)) base.preferences.theme = p.theme;
    if (p.lastMode && VALID_MODES.has(p.lastMode)) base.preferences.lastMode = p.lastMode;
    if (p.lastDifficulty && VALID_DIFFS.has(p.lastDifficulty)) base.preferences.lastDifficulty = p.lastDifficulty;
    if (p.lastCharacter && VALID_CHARS.has(p.lastCharacter)) base.preferences.lastCharacter = p.lastCharacter;
    if (p.graphicsQuality && VALID_QUALITY.has(p.graphicsQuality)) base.preferences.graphicsQuality = p.graphicsQuality;
    base.preferences.minimapVisible = p.minimapVisible !== false;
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

  if (obj.levels && typeof obj.levels === 'object') {
    for (const [k, v] of Object.entries(obj.levels)) {
      if (!v || typeof v !== 'object') continue;
      base.levels[k] = {
        completed: Boolean(v.completed),
        stars: Math.floor(clamp(v.stars, 0, 3, 0)),
        bestTimeSec: typeof v.bestTimeSec === 'number' && Number.isFinite(v.bestTimeSec) ? Math.max(0, v.bestTimeSec) : null,
        bestScore: Math.max(0, Math.floor(clamp(v.bestScore, 0, 1e9, 0))),
        plays: Math.max(0, Math.floor(clamp(v.plays, 0, 1e7, 0))),
      };
    }
  }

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
    };
  }

  if (Array.isArray(obj.achievements)) {
    base.achievements = Array.from(
      new Set(obj.achievements.filter((a): a is AchievementId => typeof a === 'string')),
    ) as AchievementId[];
  }

  if (Array.isArray(obj.customLevels)) {
    base.customLevels = obj.customLevels.filter(
      (lvl): lvl is CustomLevelData =>
        Boolean(lvl && typeof lvl === 'object' && typeof lvl.id === 'string' && Array.isArray(lvl.grid)),
    );
  }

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
      if (Number.isFinite(idx) && idx >= 0 && idx < 5) save.preferences.trackIndex = idx;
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

  try {
    const raw = storage.getItem(SAVE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const normalized = normalizeSave(parsed);
      if (!customStorage) cachedSave = normalized;
      return normalized;
    }
  } catch {
    // Fall through to legacy migration on corrupted JSON
  }

  const migrated = migrateFromLegacy(storage);
  persistSave(migrated, storage);
  if (!customStorage) cachedSave = migrated;
  return migrated;
}

export function persistSave(save: SaveDataV2, customStorage?: Storage): void {
  save.version = SAVE_VERSION;
  save.updatedAt = Date.now();
  if (!customStorage) cachedSave = save;
  const storage = customStorage ?? getStorage();
  if (!storage) return;
  try {
    storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
    // Mirror legacy keys for backwards compatibility with older reads
    storage.setItem(LEGACY_KEYS.bestScore, String(save.stats.bestScoreOverall));
    storage.setItem(LEGACY_KEYS.theme, save.preferences.theme);
    storage.setItem(LEGACY_KEYS.mode, save.preferences.lastMode);
  } catch {
    // Ignore quota errors gracefully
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
  for (let lvl = 1; lvl <= 50; lvl++) {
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

export function importSaveJson(jsonText: string, customStorage?: Storage): { ok: true; save: SaveDataV2 } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Format JSON invalide.' };
    }
    const normalized = normalizeSave(parsed);
    persistSave(normalized, customStorage);
    return { ok: true, save: normalized };
  } catch {
    return { ok: false, error: 'Impossible de lire le fichier de sauvegarde.' };
  }
}

export function getSavedRun(customStorage?: Storage): SavedRunData | null {
  return loadSave(customStorage).savedRun;
}

export function saveActiveRun(run: SavedRunData, customStorage?: Storage): void {
  if (run.gameMode === 'arena') return;
  updateSave((s) => {
    s.savedRun = { ...run, updatedAt: Date.now() };
  }, customStorage);
}

export function clearSavedRun(customStorage?: Storage): void {
  updateSave((s) => {
    s.savedRun = null;
  }, customStorage);
}
