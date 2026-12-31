import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LabyrintheEngine } from '../engine';
import { getSavedRun, resetSaveCache } from '../storage';
import type { HudSnapshot } from '../types';

function makeMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
  };
}

function makeCanvasStub() {
  const noop = () => undefined;
  const ctx = {
    setTransform: noop,
    clearRect: noop,
    fillRect: noop,
    strokeRect: noop,
    beginPath: noop,
    closePath: noop,
    arc: noop,
    ellipse: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    fill: noop,
    stroke: noop,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    clip: noop,
    drawImage: noop,
    fillText: noop,
    measureText: () => ({ width: 20 }),
    createRadialGradient: () => ({ addColorStop: noop }),
    createLinearGradient: () => ({ addColorStop: noop }),
    setLineDash: noop,
    roundRect: noop,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    shadowBlur: 0,
    shadowColor: '',
  };

  const makeEl = () => ({
    width: 800,
    height: 600,
    style: { width: '800px', height: '600px' },
    getContext: () => ctx,
  });

  return makeEl();
}

describe('LabyrintheEngine gameplay & checkpoint persistence', () => {
  let latestHud: HudSnapshot | null = null;
  let engine: LabyrintheEngine | null = null;
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;
  const originalImage = globalThis.Image;
  const originalLocalStorage = globalThis.localStorage;

  beforeEach(() => {
    const memoryStorage = makeMemoryStorage();
    vi.stubGlobal('localStorage', memoryStorage);
    resetSaveCache();
    vi.stubGlobal('window', {
      localStorage: memoryStorage,
      innerWidth: 1280,
      innerHeight: 720,
      devicePixelRatio: 1,
      matchMedia: () => ({ matches: false }),
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      setInterval: globalThis.setInterval.bind(globalThis),
      clearInterval: globalThis.clearInterval.bind(globalThis),
    });
    vi.stubGlobal('document', {
      createElement: () => makeCanvasStub(),
    });
    vi.stubGlobal(
      'Image',
      class {
        src = '';
        onload: (() => void) | null = null;
        complete = false;
        naturalWidth = 0;
      },
    );

    latestHud = null;
    const canvas = makeCanvasStub() as unknown as HTMLCanvasElement;
    engine = new LabyrintheEngine(canvas, (snapshot) => {
      latestHud = snapshot;
    });
  });

  afterEach(() => {
    engine?.destroy();
    engine = null;
    vi.stubGlobal('window', originalWindow);
    vi.stubGlobal('document', originalDocument);
    vi.stubGlobal('Image', originalImage);
    vi.stubGlobal('localStorage', originalLocalStorage);
  });

  it('saves checkpoint at level 2 on win, preserves it on defeat, and retries level 2 with full HP', () => {
    expect(engine).not.toBeNull();
    engine!.setCharacter('Chevalier');
    engine!.setDifficulty('normale');
    engine!.setGameMode('classic');
    engine!.startNewGame();

    expect(latestHud?.screen).toBe('PLAYING');
    expect(latestHud?.level).toBe(1);
    expect(latestHud?.hp).toBe(5); // Chevalier has 5 HP
    expect(getSavedRun()?.level).toBe(1);

    // Complete level 1 -> checkpoint immediately advances to level 2
    engine!.simulateWin();
    expect(latestHud?.screen).toBe('LEVEL_COMPLETE');
    const afterWinSave = getSavedRun();
    expect(afterWinSave?.level).toBe(2);
    expect(afterWinSave?.character).toBe('Chevalier');

    // Move into level 2, then lose -> checkpoint must STILL be level 2
    engine!.nextLevel();
    expect(latestHud?.screen).toBe('PLAYING');
    expect(latestHud?.level).toBe(2);

    engine!.simulateDefeat();
    expect(latestHud?.screen).toBe('GAME_OVER');
    expect(getSavedRun()?.level).toBe(2);

    // Pressing 'R' on GAME_OVER at level 2 retries level 2 with full HP
    engine!.handleKeyDown('r');
    expect(latestHud?.screen).toBe('PLAYING');
    expect(latestHud?.level).toBe(2);
    expect(latestHud?.hp).toBe(latestHud?.maxHp);
  });

  it('resumes saved campaign run after returning to menu and locks difficulty/mode mid-run', () => {
    engine!.setCharacter('Magicienne');
    engine!.setDifficulty('difficile');
    engine!.setGameMode('echo');
    engine!.startAtLevel(3);
    expect(getSavedRun()?.level).toBe(3);
    expect(getSavedRun()?.gameMode).toBe('echo');

    // Difficulty and game mode must be locked during active gameplay
    engine!.setDifficulty('facile');
    engine!.setGameMode('classic');
    expect(latestHud?.difficulty).toBe('difficile');
    expect(latestHud?.gameMode).toBe('echo');

    // Entering Arena via explicit New Game must not overwrite the saved campaign checkpoint
    engine!.startNewGame({ gameMode: 'arena', character: 'Magicienne' });
    expect(getSavedRun()?.level).toBe(3);
    expect(getSavedRun()?.gameMode).toBe('echo');

    // Continuing saved run restores Echo level 3 with Magicienne
    engine!.returnToMenu();
    engine!.continueSavedRun();
    expect(latestHud?.screen).toBe('PLAYING');
    expect(latestHud?.level).toBe(3);
    expect(latestHud?.gameMode).toBe('echo');
    expect(latestHud?.character).toBe('Magicienne');
    expect(latestHud?.difficulty).toBe('difficile');
  });

  it('handles combat, traps, active ability, and pause cleanly', () => {
    engine!.setCharacter('Robot');
    engine!.startNewGame();
    const initialTraps = latestHud!.trapCharges;

    engine!.triggerTouchShoot();
    engine!.triggerTouchTrap();
    expect(latestHud?.trapCharges).toBe(initialTraps - 1);

    engine!.triggerTouchAbility();
    expect(latestHud?.abilityReady).toBe(false);

    engine!.togglePause();
    expect(latestHud?.screen).toBe('PAUSED');
    engine!.togglePause();
    expect(latestHud?.screen).toBe('PLAYING');
  });

  it('advances elapsed time during PLAYING frames and freezes when paused or backgrounded', () => {
    let rafCallback: ((now: number) => void) | null = null;
    let fakeNow = 1000;

    vi.stubGlobal('requestAnimationFrame', (cb: (now: number) => void) => {
      rafCallback = cb;
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', () => {
      rafCallback = null;
    });
    vi.spyOn(performance, 'now').mockImplementation(() => fakeNow);

    engine!.startNewGame();
    engine!.setTouchMove(1, 0);
    engine!.triggerTouchShoot();
    engine!.start();

    const stepFrames = (count: number, stepMs = 40) => {
      for (let i = 0; i < count; i++) {
        fakeNow += stepMs;
        const cb = rafCallback;
        if (cb) cb(fakeNow);
      }
    };

    // Chapter title banner stays open and freezes simulation until the player clicks "Commencer"
    stepFrames(10);
    expect(latestHud?.chapterBanner).not.toBeNull();
    expect(latestHud?.elapsedSeconds ?? 0).toBe(0);

    engine!.dismissChapterBanner();
    stepFrames(15); // ~0.6s active gameplay
    const afterPlay = latestHud?.elapsedSeconds ?? 0;
    expect(afterPlay).toBeGreaterThan(0.3);

    // Pause freezes simulation clock
    engine!.togglePause();
    const pausedElapsed = latestHud?.elapsedSeconds ?? 0;
    expect(pausedElapsed).toBeCloseTo(0.6, 2);
    stepFrames(10);
    expect(latestHud?.elapsedSeconds).toBeCloseTo(pausedElapsed, 3);

    // Resume then background auto-pauses safely and freezes clock
    engine!.togglePause();
    engine!.setBackgrounded(true);
    expect(latestHud?.screen).toBe('PAUSED');
    stepFrames(10);
    expect(latestHud?.elapsedSeconds).toBeCloseTo(pausedElapsed, 3);

    // Foreground keeps player safely paused until explicit resume
    engine!.setBackgrounded(false);
    stepFrames(5);
    expect(latestHud?.screen).toBe('PAUSED');
    expect(latestHud?.elapsedSeconds).toBeCloseTo(pausedElapsed, 3);

    // Explicit resume continues simulation clock cleanly without dt spike
    engine!.togglePause();
    stepFrames(10);
    expect(latestHud?.screen).toBe('PLAYING');
    expect(latestHud?.elapsedSeconds).toBeGreaterThan(pausedElapsed + 0.2);

    vi.restoreAllMocks();
  });

  it('keeps multiple save slots independent, resumes after quit-on-defeat, and preserves progress during replay', async () => {
    const { getLevelRecord, listSaveSlots, renameSaveSlot, deleteSaveSlot } = await import('../storage');

    // Create save 1, advance to level 3
    engine!.setCharacter('Chevalier');
    engine!.setDifficulty('normale');
    engine!.setGameMode('classic');
    const created1 = engine!.startNewGame({ name: 'Campagne Alpha' });
    expect(created1.ok).toBe(true);
    const slot1Id = latestHud?.activeSaveSlotId;
    expect(slot1Id).toBeTruthy();

    engine!.simulateWin(); // level 1 done -> checkpoint level 2
    engine!.nextLevel();
    engine!.simulateWin(); // level 2 done -> checkpoint level 3
    engine!.nextLevel();
    expect(latestHud?.level).toBe(3);

    // Lose at level 3, quit to menu, reopen save 1 -> still at level 3
    engine!.simulateDefeat();
    expect(latestHud?.screen).toBe('GAME_OVER');
    engine!.returnToMenu();
    engine!.continueSavedRun(slot1Id!);
    expect(latestHud?.screen).toBe('PLAYING');
    expect(latestHud?.level).toBe(3);

    // Create save 2 -> save 1 MUST remain untouched at level 3
    engine!.returnToMenu();
    engine!.setCharacter('Archer');
    const created2 = engine!.startNewGame({ name: 'Campagne Beta' });
    expect(created2.ok).toBe(true);
    const slot2Id = latestHud?.activeSaveSlotId;
    expect(slot2Id).not.toBe(slot1Id);

    const slots = listSaveSlots();
    expect(slots.length).toBe(2);
    expect(slots.find((s) => s.id === slot1Id)?.currentLevel).toBe(3);
    expect(slots.find((s) => s.id === slot2Id)?.currentLevel).toBe(1);

    // Rename save 1 & verify sync
    expect(renameSaveSlot(slot1Id!, 'Alpha Renommée')).toBe(true);
    engine!.continueSavedRun(slot1Id!);
    expect(latestHud?.activeSaveSlotName).toBe('Alpha Renommée');

    // Lose at level 1 on a fresh run -> 'R' retries level 1 cleanly
    engine!.continueSavedRun(slot2Id!);
    engine!.simulateDefeat();
    expect(latestHud?.screen).toBe('GAME_OVER');
    engine!.handleKeyDown('r');
    expect(latestHud?.screen).toBe('PLAYING');
    expect(latestHud?.level).toBe(1);

    // Replay completed level 1 -> isReplayMode true, does NOT regress slot1
    const recBefore = getLevelRecord('normale', 1)?.bestScore ?? 0;
    engine!.continueSavedRun(slot1Id!);
    engine!.replayLevel('normale', 1);
    expect(latestHud?.isReplayMode).toBe(true);
    expect(latestHud?.level).toBe(1);
    engine!.simulateWin();
    expect(latestHud?.screen).toBe('LEVEL_COMPLETE');
    expect(latestHud?.isReplayMode).toBe(true);
    expect(getLevelRecord('normale', 1)?.bestScore).toBeGreaterThanOrEqual(recBefore);
    expect(listSaveSlots().find((s) => s.id === slot1Id)?.currentLevel).toBe(3);

    // Delete save 2 -> save 1 and level records survive
    expect(deleteSaveSlot(slot2Id!)).toBe(true);
    engine!.syncSaveSlots();
    expect(latestHud?.saveSlotsCount).toBe(1);
    expect(listSaveSlots()[0].id).toBe(slot1Id);
    expect(getLevelRecord('normale', 2)?.completed).toBe(true);
  });

  it('supports high contrast mode, maze brightness clamping, chapter tactical tips, and session summaries', () => {
    engine!.setHighContrastMode(true);
    engine!.setMazeBrightness(1.3);
    expect(latestHud?.highContrastMode).toBe(true);
    expect(latestHud?.mazeBrightness).toBeCloseTo(1.3, 2);

    engine!.setMazeBrightness(9);
    expect(latestHud?.mazeBrightness).toBe(1.45);

    engine!.setCharacter('Sorcier');
    engine!.startNewGame();
    expect(latestHud?.chapterBanner?.tip).toBeTruthy();

    engine!.simulateWin();
    expect(latestHud?.lastSavedAt).toBeTruthy();

    engine!.returnToMenu();
    expect(latestHud?.sessionSummary).not.toBeNull();
    expect(latestHud?.sessionSummary?.levelsCompleted).toBe(1);

    engine!.dismissSessionSummary();
    expect(latestHud?.sessionSummary).toBeNull();
  });
});
