import { describe, expect, it } from 'vitest';
import {
  clearSavedRun,
  exportSaveJson,
  getHighestUnlockedLevel,
  getSavedRun,
  importSaveJson,
  levelKey,
  loadSave,
  normalizeSave,
  persistSave,
  saveActiveRun,
  SAVE_STORAGE_KEY,
  SAVE_VERSION,
} from '../storage';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

describe('Versioned storage & migration', () => {
  it('migrates legacy v1 localStorage keys without wiping them', () => {
    const store = createMemoryStorage();
    store.setItem('labyrinthe_bulles_best_score', '1450');
    store.setItem('labyrinthe_bulles_volume', '0.35');
    store.setItem('chrystmaze_theme', 'ice');
    store.setItem('chrystmaze_mode', 'echo');
    store.setItem('chrystmaze_playlist_auto', '0');

    const save = loadSave(store);
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.bestScores.classic).toBe(1450);
    expect(save.stats.bestScoreOverall).toBe(1450);
    expect(save.preferences.musicVolume).toBeCloseTo(0.35, 2);
    expect(save.preferences.sfxVolume).toBeCloseTo(0.35, 2);
    expect(save.preferences.theme).toBe('ice');
    expect(save.preferences.lastMode).toBe('echo');
    expect(save.preferences.playlistAuto).toBe(false);
    // Legacy key remains preserved
    expect(store.getItem('labyrinthe_bulles_best_score')).toBe('1450');
  });

  it('recovers gracefully from corrupted JSON', () => {
    const store = createMemoryStorage();
    store.setItem(SAVE_STORAGE_KEY, '{not valid json!!!');
    store.setItem('labyrinthe_bulles_best_score', '600');

    const save = loadSave(store);
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.bestScores.classic).toBe(600);
  });

  it('clamps out-of-range values and supports JSON export/import round-trip', () => {
    const store = createMemoryStorage();
    const save = normalizeSave({
      preferences: { musicVolume: 99, sfxVolume: -5, touchControls: { scale: 4, opacity: 0.1 } },
      levels: {
        [levelKey('normale', 1)]: { completed: true, stars: 3, bestTimeSec: 42.5, bestScore: 800, plays: 2 },
        [levelKey('normale', 2)]: { completed: true, stars: 2, bestTimeSec: 68.1, bestScore: 1200, plays: 1 },
      },
    });
    expect(save.preferences.musicVolume).toBe(1);
    expect(save.preferences.sfxVolume).toBe(0);
    expect(save.preferences.touchControls.scale).toBe(1.3);
    expect(save.preferences.touchControls.opacity).toBe(0.45);
    expect(getHighestUnlockedLevel(save, 'normale')).toBe(3);

    persistSave(save, store);
    const json = exportSaveJson(save);
    const store2 = createMemoryStorage();
    const imported = importSaveJson(json, store2);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.save.levels[levelKey('normale', 1)].stars).toBe(3);
      expect(imported.save.levels[levelKey('normale', 2)].bestScore).toBe(1200);
    }

    expect(importSaveJson('not-json', store2).ok).toBe(false);
  });

  it('persists, ignores arena mode, and clears saved run checkpoints safely', () => {
    const store = createMemoryStorage();
    saveActiveRun(
      {
        level: 3,
        score: 940,
        elapsedSeconds: 128,
        enemiesDefeated: 7,
        character: 'Archer',
        difficulty: 'normale',
        gameMode: 'classic',
        theme: 'ice',
        runSeed: 4242,
        trapCharges: 3,
        updatedAt: Date.now(),
      },
      store,
    );
    const loaded = getSavedRun(store);
    expect(loaded).not.toBeNull();
    expect(loaded?.level).toBe(3);
    expect(loaded?.score).toBe(940);
    expect(loaded?.character).toBe('Archer');

    // Arena mode must NOT overwrite a campaign checkpoint
    saveActiveRun(
      {
        level: 1,
        score: 50,
        elapsedSeconds: 10,
        enemiesDefeated: 1,
        character: 'Sorcier',
        difficulty: 'facile',
        gameMode: 'arena',
        theme: 'classic',
        runSeed: 100,
        trapCharges: 2,
        updatedAt: Date.now(),
      },
      store,
    );
    expect(getSavedRun(store)?.level).toBe(3);

    clearSavedRun(store);
    expect(getSavedRun(store)).toBeNull();
  });
});
