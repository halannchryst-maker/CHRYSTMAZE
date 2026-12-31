import { describe, expect, it } from 'vitest';
import { getDailyChallenge, getDailyDateKey } from '../dailyChallenge';
import { CAMPAIGN_LEVEL_COUNT } from '../levels';

describe('dailyChallenge', () => {
  it('formats UTC date keys as YYYY-MM-DD', () => {
    expect(getDailyDateKey(new Date('2026-04-07T23:59:59Z'))).toBe('2026-04-07');
  });

  it('is deterministic for the same UTC date and varies across dates', () => {
    const a1 = getDailyChallenge(new Date('2026-04-07T01:00:00Z'));
    const a2 = getDailyChallenge(new Date('2026-04-07T22:30:00Z'));
    const b = getDailyChallenge(new Date('2026-04-08T01:00:00Z'));

    expect(a1).toEqual(a2);
    expect(a1.dateKey).not.toBe(b.dateKey);
    expect(a1.runSeed).not.toBe(b.runSeed);
  });

  it('returns valid bounds and double shard multiplier', () => {
    for (let day = 1; day <= 30; day += 1) {
      const def = getDailyChallenge(new Date(Date.UTC(2026, 5, day)));
      expect(def.level).toBeGreaterThanOrEqual(1);
      expect(def.level).toBeLessThanOrEqual(CAMPAIGN_LEVEL_COUNT);
      expect(def.runSeed).toBeGreaterThanOrEqual(100_000);
      expect(['facile', 'normale', 'difficile']).toContain(def.difficulty);
      expect(['classic', 'echo', 'timed']).toContain(def.gameMode);
      expect(def.shardMultiplier).toBe(2);
    }
  });
});
