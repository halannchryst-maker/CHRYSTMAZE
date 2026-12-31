import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MUSIC_TRACKS, SoundManager } from '../audio';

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

describe('SoundManager lifecycle & volume controls', () => {
  const originalWindow = globalThis.window;
  const originalLocalStorage = globalThis.localStorage;
  let clearedIntervals = 0;

  beforeEach(() => {
    clearedIntervals = 0;
    const storage = makeMemoryStorage();
    vi.stubGlobal('localStorage', storage);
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

  it('supports independent music/SFX mute toggles and adaptive mood modes', () => {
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

    audio.setMusicMode('suspense');
    expect(audio.getMusicMode()).toBe('suspense');
    audio.setMusicMode('danger');
    expect(audio.getMusicMode()).toBe('danger');
    audio.setMusicMode('victory');
    expect(audio.getMusicMode()).toBe('victory');
    audio.setMusicMode('defeat');
    expect(audio.getMusicMode()).toBe('defeat');
    audio.destroy();
  });
});
