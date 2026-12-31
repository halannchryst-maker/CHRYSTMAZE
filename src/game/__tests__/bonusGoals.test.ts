import { describe, expect, it } from 'vitest';
import { evaluateBonusGoal } from '../bonusGoals';

describe('evaluateBonusGoal', () => {
  it('awards boss sans dégât only when damage is zero', () => {
    const ok = evaluateBonusGoal({
      label: 'Boss sans dégât',
      levelDamageTaken: 0,
      levelTimeSec: 90,
      bubblesCollected: 4,
      enemiesKilled: 1,
      isBoss: true,
    });
    expect(ok.achieved).toBe(true);
    expect(ok.rewardScore).toBe(200);
    expect(ok.rewardShards).toBe(4);
    expect(ok.rewardXp).toBe(60);

    const fail = evaluateBonusGoal({
      label: 'Boss sans dégât',
      levelDamageTaken: 1,
      levelTimeSec: 40,
      bubblesCollected: 12,
      enemiesKilled: 5,
      isBoss: true,
    });
    expect(fail.achieved).toBe(false);
  });

  it('awards sans dégât when no damage taken', () => {
    expect(
      evaluateBonusGoal({
        label: 'Collecte sans dégât',
        levelDamageTaken: 0,
        levelTimeSec: 80,
        bubblesCollected: 5,
        enemiesKilled: 0,
        isBoss: false,
      }).achieved,
    ).toBe(true);
    expect(
      evaluateBonusGoal({
        label: 'Collecte sans dégât',
        levelDamageTaken: 2,
        levelTimeSec: 20,
        bubblesCollected: 12,
        enemiesKilled: 4,
        isBoss: false,
      }).achieved,
    ).toBe(false);
  });

  it('awards éclair / 60 s only when levelTimeSec <= 60', () => {
    expect(
      evaluateBonusGoal({
        label: 'Éclair en moins de 60 s',
        levelDamageTaken: 1,
        levelTimeSec: 60,
        bubblesCollected: 4,
        enemiesKilled: 0,
        isBoss: false,
      }).achieved,
    ).toBe(true);
    expect(
      evaluateBonusGoal({
        label: 'Éclair en moins de 60 s',
        levelDamageTaken: 0,
        levelTimeSec: 61,
        bubblesCollected: 10,
        enemiesKilled: 3,
        isBoss: false,
      }).achieved,
    ).toBe(false);
  });

  it('awards 10+ bulles when bubblesCollected >= 10', () => {
    expect(
      evaluateBonusGoal({
        label: '10+ bulles récupérées',
        levelDamageTaken: 1,
        levelTimeSec: 90,
        bubblesCollected: 10,
        enemiesKilled: 0,
        isBoss: false,
      }).achieved,
    ).toBe(true);
    expect(
      evaluateBonusGoal({
        label: '10+ bulles récupérées',
        levelDamageTaken: 0,
        levelTimeSec: 30,
        bubblesCollected: 9,
        enemiesKilled: 5,
        isBoss: false,
      }).achieved,
    ).toBe(false);
  });

  it('awards vaincre 3 ennemis when enemiesKilled >= 3', () => {
    expect(
      evaluateBonusGoal({
        label: 'Vaincre 3 ennemis',
        levelDamageTaken: 2,
        levelTimeSec: 80,
        bubblesCollected: 4,
        enemiesKilled: 3,
        isBoss: false,
      }).achieved,
    ).toBe(true);
    expect(
      evaluateBonusGoal({
        label: 'Vaincre 3 ennemis',
        levelDamageTaken: 0,
        levelTimeSec: 20,
        bubblesCollected: 15,
        enemiesKilled: 2,
        isBoss: false,
      }).achieved,
    ).toBe(false);
  });

  it('awards gardien vaincu rapidement only on boss levels <= 75s', () => {
    expect(
      evaluateBonusGoal({
        label: 'Gardien vaincu rapidement',
        levelDamageTaken: 1,
        levelTimeSec: 75,
        bubblesCollected: 3,
        enemiesKilled: 1,
        isBoss: true,
      }).achieved,
    ).toBe(true);
    expect(
      evaluateBonusGoal({
        label: 'Gardien vaincu rapidement',
        levelDamageTaken: 0,
        levelTimeSec: 40,
        bubblesCollected: 10,
        enemiesKilled: 3,
        isBoss: false,
      }).achieved,
    ).toBe(false);
    expect(
      evaluateBonusGoal({
        label: 'Gardien vaincu rapidement',
        levelDamageTaken: 0,
        levelTimeSec: 76,
        bubblesCollected: 10,
        enemiesKilled: 3,
        isBoss: true,
      }).achieved,
    ).toBe(false);
  });

  it('awards pièges et santé when bubbles >= 8 and damage <= 1', () => {
    expect(
      evaluateBonusGoal({
        label: 'Pièges et santé préservée',
        levelDamageTaken: 1,
        levelTimeSec: 90,
        bubblesCollected: 8,
        enemiesKilled: 0,
        isBoss: false,
      }).achieved,
    ).toBe(true);
    expect(
      evaluateBonusGoal({
        label: 'Pièges et santé préservée',
        levelDamageTaken: 2,
        levelTimeSec: 40,
        bubblesCollected: 12,
        enemiesKilled: 4,
        isBoss: false,
      }).achieved,
    ).toBe(false);
  });

  it('awards maîtrise sous pression when damage <= 1 and enemies >= 2', () => {
    expect(
      evaluateBonusGoal({
        label: 'Maîtrise sous pression',
        levelDamageTaken: 1,
        levelTimeSec: 80,
        bubblesCollected: 5,
        enemiesKilled: 2,
        isBoss: false,
      }).achieved,
    ).toBe(true);
    expect(
      evaluateBonusGoal({
        label: 'Maîtrise sous pression',
        levelDamageTaken: 0,
        levelTimeSec: 30,
        bubblesCollected: 12,
        enemiesKilled: 1,
        isBoss: false,
      }).achieved,
    ).toBe(false);
  });
});
