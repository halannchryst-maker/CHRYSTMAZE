import { describe, expect, it } from 'vitest';
import {
  clearLastStorageError,
  clearSavedRun,
  exportSaveJson,
  getHighestUnlockedLevel,
  getLastStorageError,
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

  it('migrates v2 save (chrystmaze_save_v2) losslessly to v3 while keeping v2 backup untouched', () => {
    const store = createMemoryStorage();
    const v2Payload = {
      version: 2,
      bestScores: { classic: 2100, echo: 850, timed: 0, arena: 400 },
      preferences: {
        lastCharacter: 'Archer',
        lastDifficulty: 'difficile',
        lastMode: 'classic',
        theme: 'lava',
        musicVolume: 0.7,
        sfxVolume: 0.9,
        muted: false,
        playlistAuto: true,
        graphicsQuality: 'high',
        minimapVisible: true,
        touchControls: { leftHanded: false, scale: 1, opacity: 0.9, joystickOffsetY: 0, actionsOffsetY: 0 },
      },
      stats: { bestScoreOverall: 2100, levelsCompleted: 2, enemiesDefeated: 18 },
      achievements: ['first_blood'],
      levels: {
        [levelKey('difficile', 1)]: { completed: true, stars: 3, bestTimeSec: 38, bestScore: 950, plays: 2 },
        [levelKey('difficile', 2)]: { completed: true, stars: 2, bestTimeSec: 55, bestScore: 1150, plays: 3 },
      },
      savedRun: {
        level: 3,
        score: 2100,
        elapsedSeconds: 93,
        enemiesDefeated: 18,
        character: 'Archer',
        difficulty: 'difficile',
        gameMode: 'classic',
        theme: 'lava',
        runSeed: 9876,
        trapCharges: 3,
        updatedAt: 1700000000000,
      },
    };
    const rawV2 = JSON.stringify(v2Payload);
    store.setItem('chrystmaze_save_v2', rawV2);

    const migrated = loadSave(store);
    expect(migrated.version).toBe(SAVE_VERSION);
    expect(migrated.bestScores.classic).toBe(2100);
    expect(migrated.levels[levelKey('difficile', 1)].bestScore).toBe(950);
    expect(migrated.levels[levelKey('difficile', 2)].stars).toBe(2);
    expect(migrated.saveSlots.length).toBe(1);
    expect(migrated.saveSlots[0].currentLevel).toBe(3);
    expect(migrated.saveSlots[0].character).toBe('Archer');
    expect(migrated.saveSlots[0].difficulty).toBe('difficile');
    expect(migrated.saveSlots[0].totalScore).toBe(2100);
    expect(migrated.activeSlotId).toBe(migrated.saveSlots[0].id);

    // Backup v2 key MUST NEVER be deleted or altered
    expect(store.getItem('chrystmaze_save_v2')).toBe(rawV2);
  });

  it('manages multiple independent save slots, rename, delete without touching global records, and enforces 20-slot cap', async () => {
    const {
      MAX_SAVE_SLOTS,
      createSaveSlot,
      deleteSaveSlot,
      getLevelRecord,
      listSaveSlots,
      recordLevelCompletion,
      renameSaveSlot,
      setActiveSaveSlot,
    } = await import('../storage');

    const store = createMemoryStorage();
    const s1 = createSaveSlot(
      { name: 'Aventure 1', character: 'Mercenaire', difficulty: 'normale', gameMode: 'classic', theme: 'classic', runSeed: 111 },
      store,
    );
    expect(s1.ok).toBe(true);
    if (!s1.ok) return;

    // Advance save 1 to level 3 with independent level records
    recordLevelCompletion(
      {
        difficulty: 'normale',
        level: 1,
        levelScore: 600,
        levelTimeSec: 40,
        stars: 2,
        slotId: s1.slot.id,
        nextCheckpoint: { totalScore: 600, elapsedSeconds: 40, enemiesDefeated: 4, trapCharges: 2 },
      },
      store,
    );
    recordLevelCompletion(
      {
        difficulty: 'normale',
        level: 2,
        levelScore: 850,
        levelTimeSec: 52,
        stars: 3,
        slotId: s1.slot.id,
        nextCheckpoint: { totalScore: 1450, elapsedSeconds: 92, enemiesDefeated: 9, trapCharges: 3 },
      },
      store,
    );

    // Create save 2 -> save 1 MUST remain intact at level 3
    const s2 = createSaveSlot(
      { name: 'Run Difficile', character: 'Sorcier', difficulty: 'difficile', gameMode: 'echo', theme: 'ice', runSeed: 222 },
      store,
    );
    expect(s2.ok).toBe(true);
    if (!s2.ok) return;

    const allAfter2 = listSaveSlots(store);
    expect(allAfter2.length).toBe(2);
    const loadedS1 = allAfter2.find((x) => x.id === s1.slot.id);
    const loadedS2 = allAfter2.find((x) => x.id === s2.slot.id);
    expect(loadedS1?.currentLevel).toBe(3);
    expect(loadedS1?.completedLevels).toEqual([1, 2]);
    expect(loadedS1?.totalScore).toBe(1450);
    expect(loadedS2?.currentLevel).toBe(1);
    expect(loadedS2?.totalScore).toBe(0);

    // Replay level 2 with LOWER score -> global record stays 850, save 1 does NOT regress
    const lowerReplay = recordLevelCompletion(
      {
        difficulty: 'normale',
        level: 2,
        levelScore: 300,
        levelTimeSec: 95,
        stars: 1,
        slotId: s1.slot.id,
        isReplay: true,
      },
      store,
    );
    expect(lowerReplay.isNewRecord).toBe(false);
    expect(lowerReplay.newBestScore).toBe(850);
    expect(getLevelRecord('normale', 2, store)?.bestScore).toBe(850);
    expect(getLevelRecord('normale', 2, store)?.stars).toBe(3);
    expect(listSaveSlots(store).find((x) => x.id === s1.slot.id)?.currentLevel).toBe(3);
    expect(listSaveSlots(store).find((x) => x.id === s1.slot.id)?.totalScore).toBe(1450);

    // Replay level 2 with HIGHER score -> global record updates to 1200, save 1 STILL at level 3
    const higherReplay = recordLevelCompletion(
      {
        difficulty: 'normale',
        level: 2,
        levelScore: 1200,
        levelTimeSec: 35,
        stars: 3,
        slotId: s1.slot.id,
        isReplay: true,
      },
      store,
    );
    expect(higherReplay.isNewRecord).toBe(true);
    expect(higherReplay.newBestScore).toBe(1200);
    expect(getLevelRecord('normale', 2, store)?.bestScore).toBe(1200);
    expect(getLevelRecord('normale', 2, store)?.plays).toBe(3);
    expect(listSaveSlots(store).find((x) => x.id === s1.slot.id)?.currentLevel).toBe(3);

    // Rename save 1
    expect(renameSaveSlot(s1.slot.id, 'Ma Légende', store)).toBe(true);
    expect(listSaveSlots(store).find((x) => x.id === s1.slot.id)?.name).toBe('Ma Légende');
    expect(renameSaveSlot(s1.slot.id, '   ', store)).toBe(false);

    // Delete save 1 -> save 2 and global records MUST stay intact
    expect(deleteSaveSlot(s1.slot.id, store)).toBe(true);
    expect(listSaveSlots(store).length).toBe(1);
    expect(listSaveSlots(store)[0].id).toBe(s2.slot.id);
    expect(getLevelRecord('normale', 2, store)?.bestScore).toBe(1200);
    expect(setActiveSaveSlot(s2.slot.id, store)?.id).toBe(s2.slot.id);

    // Fill to MAX_SAVE_SLOTS (20) -> 21st creation fails cleanly without deleting any existing slot
    for (let i = 2; i <= MAX_SAVE_SLOTS; i++) {
      const res = createSaveSlot(
        { name: `Slot ${i}`, character: 'Robot', difficulty: 'facile', gameMode: 'classic', theme: 'classic', runSeed: 300 + i },
        store,
      );
      expect(res.ok).toBe(true);
    }
    expect(listSaveSlots(store).length).toBe(MAX_SAVE_SLOTS);
    const overflow = createSaveSlot(
      { name: 'Trop plein', character: 'Robot', difficulty: 'facile', gameMode: 'classic', theme: 'classic', runSeed: 999 },
      store,
    );
    expect(overflow.ok).toBe(false);
    expect(listSaveSlots(store).length).toBe(MAX_SAVE_SLOTS);
  });

  it('enforces MAX_SAVE_SLOTS in saveActiveRun and reports quota errors cleanly', async () => {
    const { MAX_SAVE_SLOTS, createSaveSlot, listSaveSlots } = await import('../storage');
    const store = createMemoryStorage();

    for (let i = 1; i <= MAX_SAVE_SLOTS; i++) {
      const res = createSaveSlot(
        { name: `Slot ${i}`, character: 'Sorcier', difficulty: 'normale', gameMode: 'classic', theme: 'classic', runSeed: i },
        store,
      );
      expect(res.ok).toBe(true);
    }

    // Attempt to save a new active run without an existing active slot
    const save = loadSave(store);
    save.activeSlotId = null;
    persistSave(save, store);

    saveActiveRun(
      {
        level: 4,
        score: 500,
        elapsedSeconds: 60,
        enemiesDefeated: 5,
        character: 'Sorcier',
        difficulty: 'normale',
        gameMode: 'classic',
        theme: 'classic',
        runSeed: 9999,
        trapCharges: 3,
        updatedAt: Date.now(),
      },
      store,
    );
    expect(listSaveSlots(store).length).toBe(MAX_SAVE_SLOTS);

    // Simulate quota exceeded error through the real browser storage path
    clearLastStorageError();
    expect(getLastStorageError()).toBeNull();
    const { resetSaveCache } = await import('../storage');
    const prevLocalStorage = (globalThis as { localStorage?: Storage }).localStorage;
    const prevWindow = (globalThis as { window?: unknown }).window;
    const failingStore: Storage = {
      ...store,
      setItem: () => {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      },
    };
    Object.defineProperty(globalThis, 'localStorage', {
      value: failingStore,
      configurable: true,
      writable: true,
    });
    if (prevWindow === undefined) {
      Object.defineProperty(globalThis, 'window', {
        value: { localStorage: failingStore },
        configurable: true,
        writable: true,
      });
    }
    try {
      persistSave(save);
      expect(getLastStorageError()).not.toBeNull();
      clearLastStorageError();
      expect(getLastStorageError()).toBeNull();
    } finally {
      if (prevLocalStorage === undefined) {
        delete (globalThis as { localStorage?: Storage }).localStorage;
      } else {
        Object.defineProperty(globalThis, 'localStorage', {
          value: prevLocalStorage,
          configurable: true,
          writable: true,
        });
      }
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      }
      resetSaveCache();
    }
  });

  it('rejects oversized save JSON, arrays, unsafe level keys, and enforces collection caps', async () => {
    const { MAX_SAVE_JSON_BYTES, MAX_SAVE_SLOTS } = await import('../storage');
    const store = createMemoryStorage();

    // Oversized import rejected
    const huge = 'x'.repeat(MAX_SAVE_JSON_BYTES + 1);
    expect(importSaveJson(huge, store).ok).toBe(false);

    // Non-object root rejected
    expect(importSaveJson('[1,2,3]', store).ok).toBe(false);

    // Unsafe and malformed level keys dropped while valid ones preserved
    const rawWithUnsafe = JSON.parse('{"levels":{"__proto__":{"completed":true},"constructor":{"completed":true},"badkey":{"completed":true},"normale:1":{"completed":true,"stars":3,"bestScore":500,"plays":1}}}');
    const normalized = normalizeSave(rawWithUnsafe);
    expect(Object.keys(normalized.levels)).toEqual(['normale:1']);
    expect(normalized.levels['normale:1'].bestScore).toBe(500);

    // Slot cap enforced during normalization (keeps newest MAX_SAVE_SLOTS)
    const manySlots = Array.from({ length: MAX_SAVE_SLOTS + 8 }, (_, idx) => ({
      id: `slot_${idx}`,
      name: `Slot ${idx}`,
      character: 'Sorcier',
      difficulty: 'normale',
      gameMode: 'classic',
      theme: 'classic',
      runSeed: idx + 1,
      currentLevel: 1,
      completedLevels: [],
      levelProgress: {},
      totalScore: idx,
      elapsedSeconds: 0,
      enemiesDefeated: 0,
      trapCharges: 2,
      status: 'in_progress',
      createdAt: idx * 100,
      updatedAt: idx * 100,
    }));
    const capped = normalizeSave({ saveSlots: manySlots });
    expect(capped.saveSlots.length).toBe(MAX_SAVE_SLOTS);
    expect(capped.saveSlots[0].id).toBe(`slot_${MAX_SAVE_SLOTS + 7}`);

    // Invalid custom levels dropped
    const withBadCustom = normalizeSave({
      customLevels: [
        { id: '', grid: [[0]] },
        { id: 'too_small', grid: [[1, 1], [1, 1]] },
        {
          id: 'valid_lvl',
          grid: Array.from({ length: 5 }, () => Array.from({ length: 5 }, () => 0)),
        },
      ],
    });
    expect(withBadCustom.customLevels.length).toBe(1);
    expect(withBadCustom.customLevels[0].id).toBe('valid_lvl');
  });

  it('persists and clamps highContrastMode and mazeBrightness accessibility preferences', () => {
    const def = normalizeSave({});
    expect(def.preferences.highContrastMode).toBe(false);
    expect(def.preferences.mazeBrightness).toBe(1);

    const high = normalizeSave({
      preferences: { highContrastMode: true, mazeBrightness: 2.5 },
    });
    expect(high.preferences.highContrastMode).toBe(true);
    expect(high.preferences.mazeBrightness).toBe(1.45);

    const low = normalizeSave({
      preferences: { highContrastMode: false, mazeBrightness: 0.2 },
    });
    expect(low.preferences.highContrastMode).toBe(false);
    expect(low.preferences.mazeBrightness).toBe(0.7);
  });
});
