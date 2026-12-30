import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyCustomLevel } from '../customLevel';
import { LabyrintheEngine } from '../engine';
import { getSavedRun } from '../storage';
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

  it('resumes saved campaign run after returning to menu and ignores arena/custom overwrites', () => {
    engine!.setCharacter('Magicienne');
    engine!.setGameMode('echo');
    engine!.startAtLevel(3);
    expect(getSavedRun()?.level).toBe(3);
    expect(getSavedRun()?.gameMode).toBe('echo');

    // Entering Arena must not overwrite the saved campaign checkpoint
    engine!.setGameMode('arena');
    engine!.startNewGame();
    expect(getSavedRun()?.level).toBe(3);
    expect(getSavedRun()?.gameMode).toBe('echo');

    // Testing a custom level must not overwrite the saved campaign checkpoint
    const custom = createEmptyCustomLevel('Test', 13, 9);
    engine!.loadCustomLevel(custom);
    expect(latestHud?.isCustomLevel).toBe(true);
    expect(getSavedRun()?.level).toBe(3);

    // Continuing saved run restores Echo level 3 with Magicienne
    engine!.returnToMenu();
    engine!.continueSavedRun();
    expect(latestHud?.screen).toBe('PLAYING');
    expect(latestHud?.level).toBe(3);
    expect(latestHud?.gameMode).toBe('echo');
    expect(latestHud?.character).toBe('Magicienne');
    expect(latestHud?.isCustomLevel).toBe(false);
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
});
