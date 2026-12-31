export interface BonusGoalInput {
  label: string;
  levelDamageTaken: number;
  levelTimeSec: number;
  bubblesCollected: number;
  enemiesKilled: number;
  isBoss: boolean;
}

export interface BonusGoalResult {
  label: string;
  achieved: boolean;
  rewardScore: number;
  rewardShards: number;
  rewardXp: number;
}

export function evaluateBonusGoal(input: BonusGoalInput): BonusGoalResult {
  const { label, levelDamageTaken, levelTimeSec, bubblesCollected, enemiesKilled, isBoss } = input;
  const normalized = label.toLowerCase();

  let achieved = false;
  let rewardScore = 80;
  let rewardShards = 2;
  let rewardXp = 35;

  if (normalized.includes('boss sans dégât')) {
    achieved = levelDamageTaken === 0;
    rewardScore = 200;
    rewardShards = 4;
    rewardXp = 60;
  } else if (normalized.includes('sans dégât')) {
    achieved = levelDamageTaken === 0;
    rewardScore = 90;
    rewardShards = 2;
    rewardXp = 35;
  } else if (normalized.includes('60 s') || normalized.includes('éclair')) {
    achieved = levelTimeSec <= 60;
    rewardScore = 110;
    rewardShards = 2;
    rewardXp = 40;
  } else if (normalized.includes('10+ bulles')) {
    achieved = bubblesCollected >= 10;
    rewardScore = 85;
    rewardShards = 2;
    rewardXp = 35;
  } else if (normalized.includes('vaincre 3 ennemis')) {
    achieved = enemiesKilled >= 3;
    rewardScore = 100;
    rewardShards = 2;
    rewardXp = 40;
  } else if (normalized.includes('gardien vaincu rapidement') || normalized.includes('rapidement')) {
    achieved = isBoss && levelTimeSec <= 75;
    rewardScore = 140;
    rewardShards = 3;
    rewardXp = 50;
  } else if (normalized.includes('pièges et santé')) {
    achieved = bubblesCollected >= 8 && levelDamageTaken <= 1;
    rewardScore = 95;
    rewardShards = 2;
    rewardXp = 35;
  } else if (normalized.includes('maîtrise sous pression')) {
    achieved = levelDamageTaken <= 1 && enemiesKilled >= 2;
    rewardScore = 125;
    rewardShards = 3;
    rewardXp = 45;
  } else {
    achieved = levelDamageTaken === 0;
  }

  return {
    label,
    achieved,
    rewardScore,
    rewardShards,
    rewardXp,
  };
}
