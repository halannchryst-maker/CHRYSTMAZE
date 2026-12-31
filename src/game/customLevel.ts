import { buildMazeFromGrid, validateMaze } from './maze';
import type { CustomLevelData, GridCoord, MazeData, MazeValidationResult } from './types';

export function createEmptyCustomLevel(
  name = 'Mon Niveau',
  cols = 15,
  rows = 11,
): CustomLevelData {
  const safeCols = Math.max(7, Math.min(27, cols));
  const safeRows = Math.max(7, Math.min(21, rows));
  const grid: number[][] = Array.from({ length: safeRows }, (_, r) =>
    Array.from({ length: safeCols }, (_, c) =>
      r === 0 || c === 0 || r === safeRows - 1 || c === safeCols - 1 ? 1 : 0,
    ),
  );

  const entrance: GridCoord = { row: 1, col: 1 };
  const exitRow = Math.max(1, safeRows - 3);
  const exitTiles: GridCoord[] = [
    { row: exitRow, col: safeCols - 1 },
    { row: exitRow + 1, col: safeCols - 1 },
  ];
  for (const t of exitTiles) {
    grid[t.row][t.col] = 2;
  }

  return {
    id: `custom_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    name,
    cols: safeCols,
    rows: safeRows,
    grid,
    entrance,
    exitTiles,
    keys: [{ row: Math.floor(safeRows / 2), col: Math.floor(safeCols / 2) }],
    bubbles: [
      { row: 2, col: Math.floor(safeCols / 3) },
      { row: safeRows - 3, col: Math.floor((safeCols * 2) / 3) },
    ],
    enemies: [{ row: 2, col: safeCols - 4 }],
    boss: null,
    updatedAt: Date.now(),
  };
}

export function customLevelToMaze(data: CustomLevelData): MazeData {
  return buildMazeFromGrid(data.grid, data.entrance, data.exitTiles, 1, data.name);
}

/** Validates a custom level using the exact same BFS validator used by the game engine. */
export function validateCustomLevel(data: CustomLevelData): MazeValidationResult {
  const maze = customLevelToMaze(data);
  const required: GridCoord[] = [
    ...data.keys,
    ...data.bubbles,
    ...data.enemies,
    ...(data.boss ? [data.boss] : []),
  ];
  const result = validateMaze(maze, required);
  if (!data.name.trim()) {
    result.errors.unshift('Le niveau doit avoir un nom.');
    result.valid = false;
  }
  return result;
}

export function exportCustomLevelJson(data: CustomLevelData): string {
  return JSON.stringify(data, null, 2);
}

export const MAX_CUSTOM_COLS = 35;
export const MAX_CUSTOM_ROWS = 25;
export const MAX_CUSTOM_JSON_BYTES = 500_000;
const MAX_CUSTOM_ENTITIES = 200;

export function importCustomLevelJson(
  jsonText: string,
): { ok: true; level: CustomLevelData } | { ok: false; error: string } {
  if (typeof jsonText !== 'string' || jsonText.length > MAX_CUSTOM_JSON_BYTES) {
    return { ok: false, error: 'Fichier de niveau trop volumineux (max 500 Ko).' };
  }
  try {
    const raw = JSON.parse(jsonText) as Partial<CustomLevelData>;
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.grid) || raw.grid.length < 5) {
      return { ok: false, error: 'Grille de niveau invalide ou trop petite.' };
    }
    const rows = raw.grid.length;
    const cols = Array.isArray(raw.grid[0]) ? raw.grid[0].length : 0;
    if (cols < 5) {
      return { ok: false, error: 'Largeur de grille invalide.' };
    }
    if (cols > MAX_CUSTOM_COLS || rows > MAX_CUSTOM_ROWS) {
      return {
        ok: false,
        error: `Dimensions maximales dépassées (max ${MAX_CUSTOM_COLS}×${MAX_CUSTOM_ROWS}).`,
      };
    }

    const isCoord = (c: unknown): c is GridCoord =>
      Boolean(
        c &&
          typeof c === 'object' &&
          Number.isInteger((c as GridCoord).row) &&
          Number.isInteger((c as GridCoord).col) &&
          (c as GridCoord).row >= 0 &&
          (c as GridCoord).row < rows &&
          (c as GridCoord).col >= 0 &&
          (c as GridCoord).col < cols,
      );

    const grid = raw.grid.map((row, r) =>
      Array.isArray(row) && row.length === cols
        ? row.map((cell, c) => {
            const isBorder = r === 0 || c === 0 || r === rows - 1 || c === cols - 1;
            if (isBorder) return cell === 2 ? 2 : 1;
            return cell === 1 || cell === 2 ? cell : 0;
          })
        : Array.from({ length: cols }, () => 1),
    );

    const safeEntrance: GridCoord = isCoord(raw.entrance) ? raw.entrance : { row: 1, col: 1 };
    if (safeEntrance.row === 0 || safeEntrance.col === 0 || safeEntrance.row === rows - 1 || safeEntrance.col === cols - 1) {
      safeEntrance.row = Math.max(1, Math.min(rows - 2, safeEntrance.row));
      safeEntrance.col = Math.max(1, Math.min(cols - 2, safeEntrance.col));
    }
    grid[safeEntrance.row][safeEntrance.col] = 0;

    const level: CustomLevelData = {
      id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 64) : `custom_${Date.now()}`,
      name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 40) : 'Niveau importé',
      cols,
      rows,
      grid,
      entrance: safeEntrance,
      exitTiles: Array.isArray(raw.exitTiles) ? raw.exitTiles.filter(isCoord).slice(0, 12) : [],
      keys: Array.isArray(raw.keys) ? raw.keys.filter(isCoord).slice(0, 24) : [],
      bubbles: Array.isArray(raw.bubbles) ? raw.bubbles.filter(isCoord).slice(0, MAX_CUSTOM_ENTITIES) : [],
      enemies: Array.isArray(raw.enemies) ? raw.enemies.filter(isCoord).slice(0, 40) : [],
      boss: isCoord(raw.boss) ? raw.boss : null,
      updatedAt: Date.now(),
    };

    return { ok: true, level };
  } catch {
    return { ok: false, error: 'Fichier JSON de niveau illisible.' };
  }
}
