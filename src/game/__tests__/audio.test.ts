import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MENU_SIGNATURE_TRACK_ID,
  MODE_TRACK_POOL,
  MUSIC_TRACKS,
  SFX_FILES,
  SoundManager,
  detectOnsetOffset,
} from '../audio';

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

class MockAudio {
  public src = '';
  public preload = 'none';
  public volume = 1;
  public loop = false;
  public currentTime = 0;
  public paused = true;
  public ended = false;
  public listeners = new Map<string, Set<() => void>>();

  constructor(src = '') {
    this.src = src;
  }

  addEventListener(event: string, fn: () => void) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(fn);
  }

  removeEventListener(event: string, fn: () => void) {
    this.listeners.get(event)?.delete(fn);
  }

  emit(event: string) {
    if (event === 'ended') {
      this.ended = true;
      this.paused = true;
    }
    this.listeners.get(event)?.forEach((fn) => fn());
  }

  play(): Promise<void> {
    this.paused = false;
    this.ended = false;
    return Promise.resolve();
  }

  pause() {
    this.paused = true;
  }

  removeAttribute(attr: string) {
    if (attr === 'src') this.src = '';
  }

  load() {
    // No-op in mock
  }

  cloneNode() {
    return new MockAudio(this.src);
  }
}

describe('SoundManager lifecycle & volume controls', () => {
  const originalWindow = globalThis.window;
  const originalLocalStorage = globalThis.localStorage;
  const originalAudio = globalThis.Audio;
  let clearedIntervals = 0;

  beforeEach(() => {
    clearedIntervals = 0;
    const storage = makeMemoryStorage();
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('Audio', undefined);
    vi.stubGlobal('window', {
      localStorage: storage,
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      setInterval: globalThis.setInterval.bind(globalThis),
      clearInterval: (id: ReturnType<typeof setInterval>) => {
        clearedIntervals += 1;
        globalThis.clearInterval(id);
      },
    });
  });

  afterEach(() => {
    vi.stubGlobal('window', originalWindow);
    vi.stubGlobal('localStorage', originalLocalStorage);
    vi.stubGlobal('Audio', originalAudio);
  });

  it('exposes the 9 unique soundtrack files with valid URLs and signature menu theme', () => {
    expect(MUSIC_TRACKS).toHaveLength(9);
    const ids = new Set(MUSIC_TRACKS.map((t) => t.id));
    const urls = new Set(MUSIC_TRACKS.map((t) => t.url));
    expect(ids.size).toBe(9);
    expect(urls.size).toBe(9);
    for (const track of MUSIC_TRACKS) {
      expect(track.url.startsWith('/assets/sounds/music/')).toBe(true);
      expect(track.url.endsWith('.mp3')).toBe(true);
      expect(track.gainScale).toBeGreaterThan(0.5);
      expect(track.gainScale).toBeLessThan(1.5);
      expect(track.durationSec).toBeGreaterThan(15);
    }
    expect(ids.has(MENU_SIGNATURE_TRACK_ID)).toBe(true);
    expect(MODE_TRACK_POOL.menu).toEqual([MENU_SIGNATURE_TRACK_ID]);
    for (const pool of Object.values(MODE_TRACK_POOL)) {
      expect(pool.length).toBeGreaterThan(0);
      for (const id of pool) {
        expect(ids.has(id)).toBe(true);
      }
    }
  });

  it('keeps music and SFX volumes independent and clamps them to [0, 1]', () => {
    const audio = new SoundManager();
    audio.setMusicVolume(1.8);
    audio.setSfxVolume(-0.4);
    expect(audio.getMusicVolume()).toBe(1);
    expect(audio.getSfxVolume()).toBe(0);

    audio.setMusicVolume(0.3);
    audio.setSfxVolume(0.75);
    expect(audio.getMusicVolume()).toBe(0.3);
    expect(audio.getSfxVolume()).toBe(0.75);
    expect(audio.getVolume()).toBe(0.75);
    audio.destroy();
  });

  it('preserves volumes across mute toggle and wraps playlist tracks cleanly', () => {
    const audio = new SoundManager();
    audio.setMusicVolume(0.4);
    audio.setSfxVolume(0.9);

    expect(audio.toggleMute()).toBe(true);
    expect(audio.isMuted()).toBe(true);
    expect(audio.getMusicVolume()).toBe(0.4);
    expect(audio.getSfxVolume()).toBe(0.9);

    expect(audio.toggleMute()).toBe(false);
    audio.setTrack(0);
    audio.prevTrack();
    expect(audio.getTrackInfo().index).toBe(MUSIC_TRACKS.length - 1);
    audio.nextTrack();
    expect(audio.getTrackInfo().index).toBe(0);
    audio.destroy();
  });

  it('clears music timers cleanly on suspend and destroy', () => {
    const audio = new SoundManager();
    audio.setMusicMode('play');
    audio.suspend();
    expect(clearedIntervals).toBeGreaterThanOrEqual(1);

    const beforeResume = clearedIntervals;
    audio.resume();
    audio.destroy();
    expect(clearedIntervals).toBeGreaterThan(beforeResume);
  });

  it('supports independent music/SFX mute toggles and adaptive mood track switching', () => {
    const audio = new SoundManager();
    expect(audio.isMusicMuted()).toBe(false);
    expect(audio.isSfxMuted()).toBe(false);

    expect(audio.toggleMusicMute()).toBe(true);
    expect(audio.isMusicMuted()).toBe(true);
    expect(audio.isSfxMuted()).toBe(false);

    expect(audio.toggleSfxMute()).toBe(true);
    expect(audio.isSfxMuted()).toBe(true);

    audio.setMusicVolume(0.5);
    expect(audio.isMusicMuted()).toBe(false);
    expect(audio.isSfxMuted()).toBe(true);

    audio.setMusicMode('menu');
    expect(audio.getTrackInfo().name).toBe('Thème de ChrystMaze');

    audio.setMusicMode('boss');
    expect(audio.getMusicMode()).toBe('boss');
    expect(audio.getTrackInfo().name).toBe('L’Éveil du Gardien');

    audio.setMusicMode('suspense');
    expect(audio.getMusicMode()).toBe('suspense');
    expect(audio.getTrackInfo().name).toBe('Souffle d’Obsidienne');

    // Immediate downgrade from suspense to calm is held by hysteresis guard
    audio.setMusicMode('calm');
    expect(audio.getMusicMode()).toBe('suspense');

    // Once hysteresis window passes, calm mode transitions cleanly
    const origNow = Date.now;
    const baseNow = origNow();
    vi.spyOn(performance, 'now').mockReturnValue(baseNow + 3000);
    audio.setMusicMode('calm');
    expect(audio.getMusicMode()).toBe('calm');
    expect(['Clairière Sereine', 'Repos du Voyageur']).toContain(audio.getTrackInfo().name);
    vi.restoreAllMocks();

    audio.setMusicMode('victory');
    expect(audio.getMusicMode()).toBe('victory');
    expect(audio.getTrackInfo().name).toBe('Porte de Cristal');

    audio.setMusicMode('defeat');
    expect(audio.getMusicMode()).toBe('defeat');
    expect(audio.getTrackInfo().name).toBe('Chute dans l’Ombre');

    audio.destroy();
  });

  it('streams dual-deck HTMLAudioElement music with auto-advance and clean teardown', async () => {
    const created: MockAudio[] = [];
    vi.stubGlobal(
      'Audio',
      class extends MockAudio {
        constructor(src = '') {
          super(src);
          created.push(this);
        }
      },
    );

    const audio = new SoundManager();
    audio.setMusicVolume(0.7);
    audio.setMusicMode('menu');
    await Promise.resolve();
    expect(audio.getTrackInfo().name).toBe('Thème de ChrystMaze');
    expect(created.length).toBeGreaterThanOrEqual(2);

    // Switch to calm mood and verify track rotates without repeating immediately when ended
    audio.setMusicMode('calm');
    await Promise.resolve();
    const firstCalm = audio.getTrackInfo().name;
    expect(['Clairière Sereine', 'Repos du Voyageur']).toContain(firstCalm);

    const activeDeck = created.find((d) => !d.paused && d.src.includes('/assets/sounds/music/'));
    expect(activeDeck).toBeDefined();
    activeDeck!.emit('ended');
    await Promise.resolve();
    const secondCalm = audio.getTrackInfo().name;
    expect(secondCalm).not.toBe(firstCalm);
    expect(['Clairière Sereine', 'Repos du Voyageur']).toContain(secondCalm);

    audio.suspend();
    expect(created.every((d) => d.paused)).toBe(true);

    audio.destroy();
    const totalListeners = (d: MockAudio) =>
      Array.from(d.listeners.values()).reduce((sum, set) => sum + set.size, 0);
    expect(totalListeners(created[0])).toBe(0);
    expect(totalListeners(created[1])).toBe(0);
  });

  it('detects leading silence offset accurately for instant SFX synchronization', () => {
    const sampleRate = 1000;
    const left = new Float32Array(500);
    const right = new Float32Array(500);
    // Simulate 210ms leading silence like nav.mp3, with peak on right channel
    right[210] = 0.5;
    const offset = detectOnsetOffset([left, right], sampleRate);
    expect(offset).toBeCloseTo(0.208, 3);

    // Immediate transient stays at 0
    const instant = new Float32Array(100);
    instant[0] = 0.8;
    expect(detectOnsetOffset([instant], sampleRate)).toBe(0);

    // Pure silence returns 0 safely
    expect(detectOnsetOffset([new Float32Array(200)], sampleRate)).toBe(0);

    expect(Object.keys(SFX_FILES)).toEqual(['bubble', 'nav', 'shoot', 'pause', 'restart']);
  });

  it('pauses gameplay music cleanly, blocks new tracks while paused, resumes at saved position, and transitions to menu without overlap', async () => {
    vi.useFakeTimers();
    try {
      const storage = makeMemoryStorage();
      vi.stubGlobal('window', {
        localStorage: storage,
        setTimeout: globalThis.setTimeout.bind(globalThis),
        clearTimeout: globalThis.clearTimeout.bind(globalThis),
        setInterval: globalThis.setInterval.bind(globalThis),
        clearInterval: globalThis.clearInterval.bind(globalThis),
      });
      const created: MockAudio[] = [];
      vi.stubGlobal(
        'Audio',
        class extends MockAudio {
          constructor(src = '') {
            super(src);
            created.push(this);
          }
        },
      );

      const audio = new SoundManager();
      audio.setMusicVolume(0.7);
      audio.setMusicMode('play');
      await Promise.resolve();

      const activeDeck = created.find((d) => !d.paused && d.src.includes('/assets/sounds/music/'));
      expect(activeDeck).toBeDefined();
      const playingUrl = activeDeck!.src;
      activeDeck!.currentTime = 42.5;
      activeDeck!.volume = 0.6;

      // Pause fades out and locks music changes
      audio.pauseGameplayMusic(160);
      expect(audio.isGameplayPaused()).toBe(true);

      // Trying to switch mood while paused must be ignored
      audio.setMusicMode('menu');
      expect(audio.getMusicMode()).not.toBe('menu');

      vi.advanceTimersByTime(220);
      expect(created.every((d) => d.paused)).toBe(true);

      // Resume restores gameplay track from saved currentTime without spawning extra Audio instances
      const countBeforeResume = created.length;
      audio.resumeGameplayMusic(200);
      await Promise.resolve();
      await Promise.resolve();
      expect(audio.isGameplayPaused()).toBe(false);
      expect(created.length).toBe(countBeforeResume);
      expect(activeDeck!.paused).toBe(false);
      expect(activeDeck!.src).toBe(playingUrl);
      expect(activeDeck!.currentTime).toBeCloseTo(42.5, 1);

      vi.advanceTimersByTime(250);
      expect(activeDeck!.volume).toBeGreaterThan(0.1);
      // Transition to menu while gameplay is audible fades out before launching signature theme
      audio.transitionToMenuMusic(180, 220);
      expect(audio.getMusicMode()).toBe('stopped');
      vi.advanceTimersByTime(100);
      expect(audio.getMusicMode()).toBe('stopped');
      vi.advanceTimersByTime(150);
      await Promise.resolve();
      expect(audio.getMusicMode()).toBe('menu');
      expect(audio.getTrackInfo().name).toBe('Thème de ChrystMaze');

      // Pause + endPause clears lock cleanly
      audio.pauseGameplayMusic(120);
      expect(audio.isGameplayPaused()).toBe(true);
      audio.endPause();
      expect(audio.isGameplayPaused()).toBe(false);

      audio.destroy();
    } finally {
      vi.useRealTimers();
    }
  });
});

