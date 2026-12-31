import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../config';
import {
  checkEvolutionEligibility,
  countReadyEvolutions,
  createDefaultEvolution,
  EVOLUTION_TREES,
  evolveCharacterInSlot,
  getCharacterEvolutionState,
  getEffectiveCharacterStats,
  normalizeEvolution,
  STAGE_2_REQ,
  STAGE_3_REQ,
} from '../evolution';
import { awardEvolutionProgress, createSaveSlot, evolveSlotCharacter, listSaveSlots } from '../storage';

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

describe('Character evolution system (3 stages)', () => {
  it('defines 3 distinct stages with meaningful stat progression for all 7 heroes', () => {
    expect(CHARACTERS).toHaveLength(7);
    for (const hero of CHARACTERS) {
      const tree = EVOLUTION_TREES[hero.id];
      expect(tree).toBeDefined();
      expect(tree.stages).toHaveLength(3);
      expect(tree.stages.map((s) => s.roman)).toEqual(['I', 'II', 'III']);

      const s1 = getEffectiveCharacterStats(hero.id, 1);
      const s2 = getEffectiveCharacterStats(hero.id, 2);
      const s3 = getEffectiveCharacterStats(hero.id, 3);

      expect(s2.speedMult).toBeGreaterThan(s1.speedMult);
      expect(s3.speedMult).toBeGreaterThan(s2.speedMult);
      expect(s2.fireCooldown).toBeLessThanOrEqual(s1.fireCooldown);
      expect(s3.fireCooldown).toBeLessThanOrEqual(s2.fireCooldown);
      expect(s3.maxHp).toBeGreaterThanOrEqual(s2.maxHp);
      expect(s2.abilityCooldown).toBeLessThan(s1.abilityCooldown);
      expect(s3.abilityCooldown).toBeLessThan(s2.abilityCooldown);
      expect(s2.dangerSenseRadius).toBeGreaterThan(0);
      expect(s3.dangerSenseRadius).toBeGreaterThan(s2.dangerSenseRadius);
    }
  });

  it('enforces shard and mastery requirements before unlocking stage 2 and stage 3', () => {
    const evo = createDefaultEvolution();
    expect(checkEvolutionEligibility(evo, 'Mercenaire').canEvolve).toBe(false);

    // Enough shards, missing mastery -> still blocked
    evo.shards = STAGE_2_REQ.shards;
    const noMastery = checkEvolutionEligibility(evo, 'Mercenaire');
    expect(noMastery.shardsMet).toBe(true);
    expect(noMastery.milestoneMet).toBe(false);
    expect(noMastery.canEvolve).toBe(false);

    // Add mastery via XP -> ready!
    evo.characters.Mercenaire = { stage: 1, xp: STAGE_2_REQ.xp, levelsCompleted: 0, bossesDefeated: 0 };
    const readyS2 = checkEvolutionEligibility(evo, 'Mercenaire');
    expect(readyS2.canEvolve).toBe(true);
    expect(readyS2.nextStage).toBe(2);
    expect(countReadyEvolutions(evo)).toBe(1);

    // Test stage 3 boss milestone path
    evo.shards = STAGE_3_REQ.shards;
    evo.characters.Mercenaire = { stage: 2, xp: 0, levelsCompleted: 0, bossesDefeated: 1 };
    const readyS3 = checkEvolutionEligibility(evo, 'Mercenaire');
    expect(readyS3.canEvolve).toBe(true);
    expect(readyS3.nextStage).toBe(3);

    // Max stage blocks further evolution
    evo.characters.Mercenaire.stage = 3;
    const maxed = checkEvolutionEligibility(evo, 'Mercenaire');
    expect(maxed.isMaxStage).toBe(true);
    expect(maxed.canEvolve).toBe(false);
  });

  it('deducts shards, records history, and keeps evolutions strictly isolated per save slot', () => {
    const store = createMemoryStorage();
    const s1 = createSaveSlot(
      { name: 'Slot A', character: 'Sorcier', difficulty: 'normale', gameMode: 'classic', theme: 'classic', runSeed: 101 },
      store,
    );
    const s2 = createSaveSlot(
      { name: 'Slot B', character: 'Sorcier', difficulty: 'normale', gameMode: 'classic', theme: 'classic', runSeed: 202 },
      store,
    );
    expect(s1.ok && s2.ok).toBe(true);
    if (!s1.ok || !s2.ok) return;

    // Award 10 shards & 2 completed levels to Slot A only
    awardEvolutionProgress(s1.slot.id, 'Sorcier', { shards: 10, xp: 40, levelsCompleted: 2 }, store);

    const res = evolveSlotCharacter(s1.slot.id, 'Sorcier', store);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.fromStage).toBe(1);
      expect(res.toStage).toBe(2);
    }

    const slots = listSaveSlots(store);
    const slotA = slots.find((x) => x.id === s1.slot.id)!;
    const slotB = slots.find((x) => x.id === s2.slot.id)!;

    expect(slotA.evolution?.shards).toBe(10 - STAGE_2_REQ.shards);
    expect(getCharacterEvolutionState(slotA.evolution, 'Sorcier').stage).toBe(2);
    expect(slotA.evolution?.history).toHaveLength(1);
    expect(slotA.evolution?.history[0].toStage).toBe(2);

    // Slot B must remain completely untouched
    expect(slotB.evolution?.shards).toBe(0);
    expect(getCharacterEvolutionState(slotB.evolution, 'Sorcier').stage).toBe(1);
    expect(slotB.evolution?.history).toHaveLength(0);

    // Attempting direct evolveCharacterInSlot without enough resources fails safely
    const fail = evolveCharacterInSlot(slotB, 'Sorcier');
    expect(fail.ok).toBe(false);
  });

  it('grants 1 evolution shard per 5 enemies defeated and carries over remainder across calls', () => {
    const store = createMemoryStorage();
    const s = createSaveSlot(
      { name: 'Chasseur', character: 'Archer', difficulty: 'normale', gameMode: 'classic', theme: 'classic', runSeed: 303 },
      store,
    );
    expect(s.ok).toBe(true);
    if (!s.ok) return;

    awardEvolutionProgress(s.slot.id, 'Archer', { enemiesDefeated: 3, xp: 30 }, store);
    let loaded = listSaveSlots(store)[0];
    expect(loaded.evolution?.shards).toBe(0);
    expect(loaded.evolution?.enemiesTowardShard).toBe(3);

    awardEvolutionProgress(s.slot.id, 'Archer', { enemiesDefeated: 4, xp: 40 }, store);
    loaded = listSaveSlots(store)[0];
    expect(loaded.evolution?.shards).toBe(1);
    expect(loaded.evolution?.enemiesTowardShard).toBe(2);
    expect(getCharacterEvolutionState(loaded.evolution, 'Archer').xp).toBe(70);
  });

  it('normalizes legacy/corrupted evolution payloads safely without crashing', () => {
    const fromNull = normalizeEvolution(null);
    expect(fromNull.shards).toBe(0);
    expect(fromNull.enemiesTowardShard).toBe(0);
    expect(fromNull.history).toEqual([]);

    const clamped = normalizeEvolution({
      shards: -12,
      enemiesTowardShard: 99,
      characters: {
        Robot: { stage: 99, xp: -5, levelsCompleted: 3.9, bossesDefeated: 1 },
      },
      history: [
        { characterId: 'Robot', fromStage: 1, toStage: 2, timestamp: 123, level: 0 },
        { characterId: 'GhostInvalid', fromStage: 1, toStage: 2, timestamp: 456, level: 2 },
      ],
    });
    expect(clamped.shards).toBe(0);
    expect(clamped.enemiesTowardShard).toBe(4);
    expect(clamped.characters.Robot).toEqual({
      stage: 1,
      xp: 0,
      levelsCompleted: 3,
      bossesDefeated: 1,
    });
    expect(clamped.history).toHaveLength(1);
    expect(clamped.history[0].characterId).toBe('Robot');
    expect(clamped.history[0].level).toBe(1);
  });

  it('grants Archer stage 3 upgraded projectile damage of 2', () => {
    expect(getEffectiveCharacterStats('Archer', 3).projectileDamage).toBe(2);
  });
});
