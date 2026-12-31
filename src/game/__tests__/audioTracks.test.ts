import { describe, expect, it } from 'vitest';
import {
  MENU_SIGNATURE_TRACK_ID,
  MODE_TRACK_POOL,
  MUSIC_TRACKS,
  SFX_FILES,
  SFX_GAIN_SCALE,
  type SfxFileKey,
} from '../audioTracks';

describe('Audio tracks & SFX configuration', () => {
  it('defines unique track IDs and valid local MP3 URLs', () => {
    const ids = MUSIC_TRACKS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain(MENU_SIGNATURE_TRACK_ID);
    for (const track of MUSIC_TRACKS) {
      expect(track.url.startsWith('/assets/sounds/music/')).toBe(true);
      expect(track.url.endsWith('.mp3')).toBe(true);
      expect(track.gainScale).toBeGreaterThan(0);
    }
  });

  it('references only defined track IDs inside every mood pool', () => {
    const validIds = new Set(MUSIC_TRACKS.map((t) => t.id));
    for (const pool of Object.values(MODE_TRACK_POOL)) {
      expect(pool.length).toBeGreaterThan(0);
      for (const id of pool) {
        expect(validIds.has(id)).toBe(true);
      }
    }
  });

  it('assigns valid gain scaling for every SFX entry', () => {
    for (const key of Object.keys(SFX_FILES) as SfxFileKey[]) {
      expect(SFX_FILES[key].startsWith('/assets/sounds/')).toBe(true);
      expect(SFX_GAIN_SCALE[key]).toBeGreaterThan(0);
      expect(SFX_GAIN_SCALE[key]).toBeLessThanOrEqual(1);
    }
  });
});
