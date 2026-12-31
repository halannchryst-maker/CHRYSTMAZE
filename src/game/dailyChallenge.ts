import { CAMPAIGN_LEVEL_COUNT } from './levels';
import type { DifficultyId, GameModeId } from './types';

export interface DailyChallengeDef {
  dateKey: string;
  label: string;
  runSeed: number;
  level: number;
  difficulty: DifficultyId;
  gameMode: Exclude<GameModeId, 'arena'>;
  shardMultiplier: number;
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0) || 1;
}

export function getDailyDateKey(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const SHORT_MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

export function getDailyChallenge(date = new Date()): DailyChallengeDef {
  const dateKey = getDailyDateKey(date);
  const hash = hashString(`chrystmaze-daily:${dateKey}`);
  const day = date.getUTCDate();
  const month = SHORT_MONTHS[date.getUTCMonth()] ?? '';
  const level = (hash % CAMPAIGN_LEVEL_COUNT) + 1;
  const diffs: DifficultyId[] = ['facile', 'normale', 'difficile'];
  const difficulty = diffs[(hash >>> 4) % diffs.length] ?? 'normale';
  const modes: Exclude<GameModeId, 'arena'>[] = ['classic', 'echo', 'timed'];
  const gameMode = modes[(hash >>> 7) % modes.length] ?? 'classic';

  return {
    dateKey,
    label: `${day} ${month}`.trim(),
    runSeed: 100_000 + (hash % 899_999),
    level,
    difficulty,
    gameMode,
    shardMultiplier: 2,
  };
}
