import { describe, expect, it } from 'vitest';
import { CHARACTER_CLASSIC_THEME, CHARACTERS } from '../config';
import { createDefaultEvolution, getStageDef } from '../evolution';
import { getHeroCampaign, HERO_CAMPAIGNS } from '../heroCampaigns';
import {
  getCanonicalHeroStartSeed,
  getHeroDecors,
  getHeroDefaultDecor,
  getUnifiedHeroDecors,
  mixActionSeed,
  resolveHeroDecorForLevel,
} from '../heroDecors';
import { getChaptersForCharacter, getLevelSpec, getLevelsForChapter } from '../levels';
import { computeNextMilestone } from '../milestones';
import { decorToBiomeTint, resolveHeroBiomeTint } from '../biomes';
import { createSaveSlot, generateUniqueSaveName, getSaveSlotForCharacter } from '../storage';
import type { CharacterId } from '../types';

function makeMemoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key: string) => data.get(key) ?? null,
    key: (index: number) => Array.from(data.keys())[index] ?? null,
    removeItem: (key: string) => {
      data.delete(key);
    },
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

describe('7 Unique Hero Campaigns, 49 Decors, Deterministic Starts & Unique Save Names', () => {
  const heroIds: CharacterId[] = CHARACTERS.map((c) => c.id);

  it('provides 49 completely distinct hero decors plus each hero default classic theme (56 total unified)', () => {
    const decorIds = new Set<string>();
    const decorNames = new Set<string>();
    const defaultThemes = new Set<string>();

    for (const id of heroIds) {
      const decors = getHeroDecors(id);
      expect(decors).toHaveLength(7);

      const defaultDecor = getHeroDefaultDecor(id);
      expect(defaultDecor.isDefault).toBe(true);
      expect(defaultDecor.themeHint).toBe(CHARACTER_CLASSIC_THEME[id]);
      defaultThemes.add(defaultDecor.themeHint);

      const unified = getUnifiedHeroDecors(id);
      expect(unified).toHaveLength(8);
      expect(unified[0].id).toBe(defaultDecor.id);

      const heroPoolIds = new Set(unified.map((d) => d.id));
      for (const d of decors) {
        decorIds.add(d.id);
        decorNames.add(d.name);
        const tint = decorToBiomeTint(d);
        expect(tint.floorOverlay).toBeTruthy();
        expect(tint.wallOverlay).toBeTruthy();
        expect(tint.fogColor).toBeTruthy();
      }

      // Level 1 always opens on the hero's signature default decor
      const canonicalSeed = getCanonicalHeroStartSeed(id);
      const startA = resolveHeroDecorForLevel(id, 1, canonicalSeed);
      const startB = resolveHeroDecorForLevel(id, 1, canonicalSeed);
      expect(startA.id).toBe(defaultDecor.id);
      expect(startB.id).toBe(defaultDecor.id);

      // Levels 2..9 visit all 8 unified decors with zero back-to-back repeats
      const cycleIds = new Set<string>();
      let prevId = startA.id;
      for (let lvl = 2; lvl <= 24; lvl++) {
        const picked = resolveHeroDecorForLevel(id, lvl, canonicalSeed);
        expect(heroPoolIds.has(picked.id)).toBe(true);
        expect(picked.id).not.toBe(prevId);
        prevId = picked.id;
        if (lvl <= 9) cycleIds.add(picked.id);
      }
      expect(cycleIds.size).toBe(8);
    }

    expect(defaultThemes.size).toBe(7);
    expect(decorIds.size).toBe(49);
    expect(decorNames.size).toBe(49);
  });

  it('keeps game starts identical and diverges strictly from player actions', () => {
    const baseSeed = getCanonicalHeroStartSeed('Archer');
    const identicalActions = {
      level: 1,
      levelScore: 420,
      enemiesKilled: 5,
      levelTimeSec: 38,
      damageTaken: 0,
      bubblesCollected: 12,
      trapCharges: 2,
    };
    const differentActions = {
      ...identicalActions,
      enemiesKilled: 7,
      damageTaken: 1,
    };

    const nextA1 = mixActionSeed(baseSeed, identicalActions);
    const nextA2 = mixActionSeed(baseSeed, identicalActions);
    const nextB = mixActionSeed(baseSeed, differentActions);

    expect(nextA1).toBe(nextA2);
    expect(nextA1).not.toBe(baseSeed);
    expect(nextB).not.toBe(nextA1);
  });

  it('always generates unique editable default save names across existing slots', () => {
    const mem = makeMemoryStorage();
    const generated = new Set<string>();

    for (let i = 0; i < 8; i++) {
      const name = generateUniqueSaveName('Sorcier', mem);
      expect(name.length).toBeGreaterThan(3);
      expect(generated.has(name.toLowerCase())).toBe(false);
      generated.add(name.toLowerCase());

      const res = createSaveSlot(
        {
          character: 'Sorcier',
          difficulty: 'normale',
          gameMode: 'classic',
          theme: 'classic',
          runSeed: getCanonicalHeroStartSeed('Sorcier'),
        },
        mem,
      );
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.slot.name).toBe(name);
      }
    }

    // Also respects avoidNames when cycling inside the input form
    const first = generateUniqueSaveName('Archer', mem);
    const second = generateUniqueSaveName('Archer', mem, [first]);
    expect(second.toLowerCase()).not.toBe(first.toLowerCase());
  });

  it('gives all 7 heroes completely distinct sagas, biomes, maze salts, bosses, and level titles', () => {
    const sagas = new Set<string>();
    const realms = new Set<string>();
    const decors = new Set<string>();
    const salts = new Set<number>();
    const chapterNames = new Set<string>();
    const bossNames = new Set<string>();
    const levelTitles = new Set<string>();

    for (const id of heroIds) {
      const campaign = HERO_CAMPAIGNS[id];
      expect(campaign).toBeDefined();
      sagas.add(campaign.sagaTitle);
      realms.add(campaign.realmName);
      decors.add(campaign.biome.decorName);
      salts.add(campaign.mazeProfile.salt);

      const chapters = getChaptersForCharacter(id);
      expect(chapters).toHaveLength(5);

      for (const ch of chapters) {
        expect(ch.narrative?.length).toBeGreaterThan(20);
        expect(ch.questSummary?.length).toBeGreaterThan(10);
        chapterNames.add(ch.name);
        bossNames.add(ch.bossName);

        const levels = getLevelsForChapter(ch.id, id);
        expect(levels).toHaveLength(6);
        for (const lvl of levels) {
          levelTitles.add(lvl.name);
        }
      }

      const tint = resolveHeroBiomeTint(id, chapters[0].id, 'classic', 1);
      expect(tint.floorOverlay).toBeTruthy();
      expect(tint.wallOverlay).toBeTruthy();
      expect(tint.fogColor).toBeTruthy();
    }

    expect(sagas.size).toBe(7);
    expect(realms.size).toBe(7);
    expect(decors.size).toBe(7);
    expect(salts.size).toBe(7);
    expect(chapterNames.size).toBe(35);
    expect(bossNames.size).toBe(35);
    expect(levelTitles.size).toBe(210);
  });

  it('resolves distinct level specs and chapters per hero', () => {
    const sorcierL1 = getLevelSpec(1, 'Sorcier');
    const archerL1 = getLevelSpec(1, 'Archer');
    const robotL1 = getLevelSpec(1, 'Robot');

    expect(sorcierL1.name).not.toBe(archerL1.name);
    expect(archerL1.name).not.toBe(robotL1.name);
    expect(sorcierL1.chapter.bossName).not.toBe(archerL1.chapter.bossName);
    expect(getHeroCampaign('Robot').biome.id).not.toBe(getHeroCampaign('Chevalier').biome.id);
  });

  it('strictly isolates save slots per character', () => {
    const mem = makeMemoryStorage();

    const sorcierSlot = createSaveSlot(
      {
        name: 'Saga de Sorcier',
        character: 'Sorcier',
        difficulty: 'normale',
        gameMode: 'classic',
        theme: 'classic',
        runSeed: getCanonicalHeroStartSeed('Sorcier'),
        currentLevel: 7,
      },
      mem,
    );
    expect(sorcierSlot.ok).toBe(true);

    // Selecting Archer when only Sorcier has a save MUST return null — never Sorcier's slot.
    expect(getSaveSlotForCharacter('Archer', mem)).toBeNull();
    expect(getSaveSlotForCharacter('Sorcier', mem)?.character).toBe('Sorcier');
    expect(getSaveSlotForCharacter('Sorcier', mem)?.currentLevel).toBe(7);

    const archerSlot = createSaveSlot(
      {
        name: 'Saga de Archer',
        character: 'Archer',
        difficulty: 'facile',
        gameMode: 'classic',
        theme: 'emerald',
        runSeed: getCanonicalHeroStartSeed('Archer'),
        currentLevel: 2,
      },
      mem,
    );
    expect(archerSlot.ok).toBe(true);

    expect(getSaveSlotForCharacter('Archer', mem)?.currentLevel).toBe(2);
    expect(getSaveSlotForCharacter('Sorcier', mem)?.currentLevel).toBe(7);
  });

  it('computes accurate next milestone goals in priority order', () => {
    const mem = makeMemoryStorage();
    const created = createSaveSlot(
      {
        name: 'Saga de Sorcier',
        character: 'Sorcier',
        difficulty: 'normale',
        gameMode: 'classic',
        theme: 'classic',
        runSeed: getCanonicalHeroStartSeed('Sorcier'),
        currentLevel: 6,
      },
      mem,
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const dailyGoal = computeNextMilestone({
      character: 'Sorcier',
      difficulty: 'normale',
      activeSlot: created.slot,
      levels: {},
      dailyCompletedToday: false,
      dailyLabel: 'Défi test',
    });
    expect(dailyGoal.id).toBe('daily_challenge');

    const bossGoal = computeNextMilestone({
      character: 'Sorcier',
      difficulty: 'normale',
      activeSlot: created.slot,
      levels: {},
      dailyCompletedToday: true,
    });
    expect(bossGoal.id).toBe('chapter_boss');
    expect(bossGoal.title).toContain(getLevelSpec(6, 'Sorcier').chapter.bossName);

    const stage2Shards = getStageDef('Sorcier', 2).requirements.shards;
    const nearEvo = createDefaultEvolution();
    nearEvo.shards = Math.max(1, stage2Shards - 2);
    const nearEvoGoal = computeNextMilestone({
      character: 'Sorcier',
      difficulty: 'normale',
      activeSlot: {
        ...created.slot,
        evolution: nearEvo,
      },
      levels: {},
      dailyCompletedToday: false,
    });
    expect(nearEvoGoal.id).toBe('evolution_shards');
  });
});
