import { TILE_SIZE } from './config';
import type { GridCoord, MazeData, MazeValidationResult, Rect } from './types';

function createRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Generates a reproducible positive 32-bit seed for a new game run. */
export function generateRunSeed(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return (arr[0] % 999999) + 1;
  }
  return Math.floor(Math.random() * 999999) + 1;
}

/** Combines a run seed, level number, and difficulty offset into a deterministic level seed. */
export function hashLevelSeed(runSeed: number, level: number, difficultyOffset = 0): number {
  let h = (runSeed | 0) ^ Math.imul(level | 0, 0x9e3779b1) ^ Math.imul(difficultyOffset | 0, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) || 1;
}

function buildWalls(grid: number[][], rows: number, cols: number, tileSize = TILE_SIZE): Rect[] {
  const walls: Rect[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === 1) {
        walls.push({
          x: c * tileSize,
          y: r * tileSize,
          w: tileSize,
          h: tileSize,
        });
      }
    }
  }
  return walls;
}

function computeExitRect(exitTiles: GridCoord[], rows: number, cols: number, tileSize = TILE_SIZE): Rect {
  if (exitTiles.length === 0) {
    return {
      x: (cols - 1) * tileSize,
      y: Math.max(0, rows - 3) * tileSize,
      w: tileSize,
      h: tileSize * 2,
    };
  }
  let minR = exitTiles[0].row;
  let maxR = exitTiles[0].row;
  let minC = exitTiles[0].col;
  let maxC = exitTiles[0].col;
  for (const t of exitTiles) {
    if (t.row < minR) minR = t.row;
    if (t.row > maxR) maxR = t.row;
    if (t.col < minC) minC = t.col;
    if (t.col > maxC) maxC = t.col;
  }
  return {
    x: minC * tileSize,
    y: minR * tileSize,
    w: (maxC - minC + 1) * tileSize,
    h: (maxR - minR + 1) * tileSize,
  };
}

/**
 * Generates a procedural maze using iterative DFS with Uint8Array visited tracking.
 * When `seedOffset` is passed with a full seed (e.g. from `hashLevelSeed`), the same
 * parameters always reproduce the exact same maze layout.
 */
export function generateMaze(
  level: number,
  requestedCols: number,
  requestedRows: number,
  seedOffset = 0,
  arenaMode = false,
): MazeData {
  // Odd dimensions guarantee clean borders and DFS corridor spacing
  const safeCols = Math.max(7, requestedCols);
  const safeRows = Math.max(7, requestedRows);
  const cols = safeCols % 2 === 0 ? safeCols + 1 : safeCols;
  const rows = safeRows % 2 === 0 ? safeRows + 1 : safeRows;
  const finalSeed = hashLevelSeed(seedOffset, level, arenaMode ? 777 : 0);
  const rand = createRng(finalSeed);

  const grid: number[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => 1),
  );
  const explored: boolean[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => false),
  );

  // Iterative DFS starting at (1,1)
  const startRow = 1;
  const startCol = 1;
  grid[startRow][startCol] = 0;
  const stack: GridCoord[] = [{ row: startRow, col: startCol }];
  const visited = new Uint8Array(rows * cols);
  visited[startRow * cols + startCol] = 1;
  const dirs = [
    [-2, 0],
    [2, 0],
    [0, -2],
    [0, 2],
  ];

  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const neighbors: GridCoord[] = [];
    for (const [dr, dc] of dirs) {
      const nr = current.row + dr;
      const nc = current.col + dc;
      if (nr > 0 && nr < rows - 1 && nc > 0 && nc < cols - 1 && !visited[nr * cols + nc]) {
        neighbors.push({ row: nr, col: nc });
      }
    }

    if (neighbors.length > 0) {
      const next = neighbors[Math.floor(rand() * neighbors.length)];
      grid[(current.row + next.row) / 2][(current.col + next.col) / 2] = 0;
      grid[next.row][next.col] = 0;
      visited[next.row * cols + next.col] = 1;
      stack.push(next);
    } else {
      stack.pop();
    }
  }

  // Braid a small fraction of interior walls to create loops for tactical chases
  const loopAttempts = Math.floor(rows * cols * 0.055);
  for (let i = 0; i < loopAttempts; i++) {
    const r = 2 + Math.floor(rand() * (rows - 4));
    const c = 2 + Math.floor(rand() * (cols - 4));
    if (grid[r][c] !== 1) continue;
    const horizOpen = grid[r][c - 1] === 0 && grid[r][c + 1] === 0;
    const vertOpen = grid[r - 1][c] === 0 && grid[r + 1][c] === 0;
    if ((horizOpen && !vertOpen) || (vertOpen && !horizOpen)) {
      grid[r][c] = 0;
    }
  }

  // Arena / Survival mode: open wide combat lanes while keeping tactical cover pillars
  if (arenaMode) {
    for (let r = 2; r < rows - 2; r++) {
      for (let c = 2; c < cols - 2; c++) {
        if (grid[r][c] !== 1) continue;
        const isPillar = r % 4 === 0 && c % 4 === 0;
        if (!isPillar && rand() < 0.72) {
          grid[r][c] = 0;
        }
      }
    }
  }

  // Entrance on left interior column
  let entrance: GridCoord = { row: 1, col: 1 };
  for (let r = 1; r < rows - 1; r++) {
    if (grid[r][1] === 0) {
      entrance = { row: r, col: 1 };
      break;
    }
  }

  // Exit doorway carved directly into the right outer wall (2 vertical tiles tall)
  let exitRow = rows - 3;
  for (let r = rows - 3; r >= 2; r--) {
    if (grid[r][cols - 2] === 0 || grid[r][cols - 3] === 0) {
      exitRow = r;
      break;
    }
  }
  const exitTiles: GridCoord[] = [
    { row: exitRow, col: cols - 1 },
    { row: exitRow + 1, col: cols - 1 },
  ];
  for (const tile of exitTiles) {
    grid[tile.row][tile.col] = 2;
    // Guarantee an open 3-tile-deep chamber in front of the doorway for fair Guardian boss combat
    for (let dc = 1; dc <= 3; dc++) {
      const cc = tile.col - dc;
      if (cc > 1 && cc < cols - 1) {
        grid[tile.row][cc] = 0;
      }
    }
  }
  if (exitRow - 1 > 0) {
    grid[exitRow - 1][cols - 2] = 0;
    grid[exitRow - 1][cols - 3] = 0;
    grid[exitRow - 1][cols - 4] = 0;
  }

  const maze: MazeData = {
    level,
    cols,
    rows,
    tileSize: TILE_SIZE,
    grid,
    explored,
    walls: buildWalls(grid, rows, cols, TILE_SIZE),
    entrance,
    exitTiles,
    exitRect: computeExitRect(exitTiles, rows, cols, TILE_SIZE),
    seed: finalSeed,
  };

  // Guarantee a walkable path from entrance to exit even if an edge case occurs
  if (!isExitReachable(maze)) {
    let r = entrance.row;
    let c = entrance.col;
    const target = exitTiles[0];
    while (c < target.col) {
      if (grid[r][c] === 1) grid[r][c] = 0;
      c += 1;
    }
    const step = target.row >= r ? 1 : -1;
    while (r !== target.row) {
      if (grid[r][c] === 1) grid[r][c] = 0;
      r += step;
    }
    maze.walls = buildWalls(grid, rows, cols, TILE_SIZE);
  }

  return maze;
}

/** Builds a playable MazeData from a custom grid (shared with the Level Editor). */
export function buildMazeFromGrid(
  gridInput: number[][],
  entrance: GridCoord,
  exitTiles: GridCoord[],
  level = 1,
  customName?: string,
): MazeData {
  const rows = gridInput.length;
  const cols = rows > 0 ? gridInput[0].length : 0;
  const grid = gridInput.map((row) => row.slice());
  const explored = Array.from({ length: rows }, () => Array.from({ length: cols }, () => false));
  const walls = buildWalls(grid, rows, cols, TILE_SIZE);
  const exitRect = computeExitRect(exitTiles, rows, cols, TILE_SIZE);

  return {
    level,
    cols,
    rows,
    tileSize: TILE_SIZE,
    grid,
    explored,
    walls,
    entrance: { ...entrance },
    exitTiles: exitTiles.map((t) => ({ ...t })),
    exitRect,
    isCustom: true,
    customName,
  };
}

/** Zero-allocation BFS returning a visited Uint8Array mask from the entrance. */
function computeReachabilityMask(maze: MazeData): { visited: Uint8Array; count: number } {
  const { rows, cols, grid, entrance } = maze;
  const visited = new Uint8Array(rows * cols);
  if (
    rows === 0 ||
    cols === 0 ||
    entrance.row < 0 ||
    entrance.row >= rows ||
    entrance.col < 0 ||
    entrance.col >= cols ||
    grid[entrance.row][entrance.col] === 1
  ) {
    return { visited, count: 0 };
  }

  const queue = new Int32Array(rows * cols);
  let head = 0;
  let tail = 0;
  const startIdx = entrance.row * cols + entrance.col;
  visited[startIdx] = 1;
  queue[tail++] = startIdx;
  let count = 0;

  while (head < tail) {
    const idx = queue[head++];
    const r = (idx / cols) | 0;
    const c = idx - r * cols;
    if (grid[r][c] === 0) count++;

    if (r + 1 < rows) {
      const ni = idx + cols;
      if (!visited[ni] && grid[r + 1][c] !== 1) {
        visited[ni] = 1;
        queue[tail++] = ni;
      }
    }
    if (r - 1 >= 0) {
      const ni = idx - cols;
      if (!visited[ni] && grid[r - 1][c] !== 1) {
        visited[ni] = 1;
        queue[tail++] = ni;
      }
    }
    if (c + 1 < cols) {
      const ni = idx + 1;
      if (!visited[ni] && grid[r][c + 1] !== 1) {
        visited[ni] = 1;
        queue[tail++] = ni;
      }
    }
    if (c - 1 >= 0) {
      const ni = idx - 1;
      if (!visited[ni] && grid[r][c - 1] !== 1) {
        visited[ni] = 1;
        queue[tail++] = ni;
      }
    }
  }

  return { visited, count };
}

/** Validates maze structural integrity and BFS reachability of exit & required points. */
export function validateMaze(maze: MazeData, requiredPoints: GridCoord[] = []): MazeValidationResult {
  const errors: string[] = [];
  const { rows, cols, grid, entrance, exitTiles } = maze;

  if (rows < 5 || cols < 5) {
    errors.push('La grille doit mesurer au moins 5×5.');
  }

  const entranceValid =
    entrance.row >= 0 &&
    entrance.row < rows &&
    entrance.col >= 0 &&
    entrance.col < cols &&
    grid[entrance.row][entrance.col] !== 1;
  if (!entranceValid) {
    errors.push('Point de départ manquant ou placé dans un mur.');
  }

  if (exitTiles.length === 0) {
    errors.push('Aucune sortie définie.');
  }

  let totalWalkable = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === 0) totalWalkable++;
    }
  }

  const { visited, count } = computeReachabilityMask(maze);

  if (entranceValid && exitTiles.length > 0) {
    const anyExitReachable = exitTiles.some(
      (t) =>
        t.row >= 0 &&
        t.row < rows &&
        t.col >= 0 &&
        t.col < cols &&
        visited[t.row * cols + t.col] === 1,
    );
    if (!anyExitReachable) {
      errors.push('La sortie est inaccessible depuis le point de départ.');
    }
  }

  const unreachablePoints: GridCoord[] = [];
  for (const pt of requiredPoints) {
    if (
      pt.row < 0 ||
      pt.row >= rows ||
      pt.col < 0 ||
      pt.col >= cols ||
      grid[pt.row][pt.col] === 1 ||
      visited[pt.row * cols + pt.col] !== 1
    ) {
      unreachablePoints.push(pt);
    }
  }
  if (unreachablePoints.length > 0) {
    errors.push(`${unreachablePoints.length} élément(s) requis sont inaccessibles.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    reachableCount: count,
    totalWalkable,
    unreachablePoints,
  };
}

export function getReachableFloorCells(maze: MazeData): GridCoord[] {
  const { rows, cols, grid } = maze;
  const { visited } = computeReachabilityMask(maze);
  const cells: GridCoord[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (visited[r * cols + c] && grid[r][c] === 0) {
        cells.push({ row: r, col: c });
      }
    }
  }
  return cells;
}

export function isExitReachable(maze: MazeData): boolean {
  if (maze.exitTiles.length === 0) return false;
  const { visited } = computeReachabilityMask(maze);
  return maze.exitTiles.some(
    (t) =>
      t.row >= 0 &&
      t.row < maze.rows &&
      t.col >= 0 &&
      t.col < maze.cols &&
      visited[t.row * maze.cols + t.col] === 1,
  );
}

export function getFloorCells(maze: MazeData): GridCoord[] {
  return getReachableFloorCells(maze);
}

export function isWallAtWorld(maze: MazeData, wx: number, wy: number): boolean {
  const col = Math.floor(wx / maze.tileSize);
  const row = Math.floor(wy / maze.tileSize);
  if (row < 0 || row >= maze.rows || col < 0 || col >= maze.cols) return true;
  return maze.grid[row][col] === 1;
}
