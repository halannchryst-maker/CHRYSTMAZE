import { TILE_SIZE } from './config';
import type { GridCoord, MazeData, Rect } from './types';

function createRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateMaze(
  level: number,
  requestedCols: number,
  requestedRows: number,
  seedOffset = 0,
): MazeData {
  // Odd dimensions guarantee clean borders and DFS corridor spacing
  const cols = requestedCols % 2 === 0 ? requestedCols + 1 : requestedCols;
  const rows = requestedRows % 2 === 0 ? requestedRows + 1 : requestedRows;
  const rand = createRng(level * 1009 + seedOffset * 97 + 13);

  const grid: number[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => 1),
  );
  const explored: boolean[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => false),
  );

  // Iterative DFS starting at (1,1) — same algorithm as labyrinthe.py
  const startRow = 1;
  const startCol = 1;
  grid[startRow][startCol] = 0;
  const stack: GridCoord[] = [{ row: startRow, col: startCol }];
  const visited = new Set<string>([`${startRow},${startCol}`]);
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
      if (nr > 0 && nr < rows - 1 && nc > 0 && nc < cols - 1 && !visited.has(`${nr},${nc}`)) {
        neighbors.push({ row: nr, col: nc });
      }
    }

    if (neighbors.length > 0) {
      const next = neighbors[Math.floor(rand() * neighbors.length)];
      grid[(current.row + next.row) / 2][(current.col + next.col) / 2] = 0;
      grid[next.row][next.col] = 0;
      visited.add(`${next.row},${next.col}`);
      stack.push(next);
    } else {
      stack.pop();
    }
  }

  // Braid a small fraction of interior walls to create loops for tactical chases
  const loopAttempts = Math.floor((rows * cols) * 0.055);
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

  // Entrance on left interior column
  let entrance: GridCoord = { row: 1, col: 1 };
  for (let r = 1; r < rows - 1; r++) {
    if (grid[r][1] === 0) {
      entrance = { row: r, col: 1 };
      break;
    }
  }

  // Exit portal spanning 2 vertical tiles on the right border (fixed vs single-rect bug in labyrinthe.py)
  let exitRow = rows - 3;
  for (let r = rows - 3; r >= 2; r--) {
    if (grid[r][cols - 2] === 0 || grid[r][cols - 3] === 0) {
      exitRow = r;
      break;
    }
  }
  const exitTiles: GridCoord[] = [
    { row: exitRow, col: cols - 2 },
    { row: exitRow + 1, col: cols - 2 },
  ];
  for (const tile of exitTiles) {
    grid[tile.row][tile.col] = 2;
    grid[tile.row][tile.col - 1] = 0;
  }

  const walls: Rect[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === 1) {
        walls.push({
          x: c * TILE_SIZE,
          y: r * TILE_SIZE,
          w: TILE_SIZE,
          h: TILE_SIZE,
        });
      }
    }
  }

  const exitRect: Rect = {
    x: (cols - 2) * TILE_SIZE,
    y: exitRow * TILE_SIZE,
    w: TILE_SIZE,
    h: TILE_SIZE * 2,
  };

  return {
    level,
    cols,
    rows,
    tileSize: TILE_SIZE,
    grid,
    explored,
    walls,
    entrance,
    exitTiles,
    exitRect,
  };
}

export function getFloorCells(maze: MazeData): GridCoord[] {
  const cells: GridCoord[] = [];
  for (let r = 1; r < maze.rows - 1; r++) {
    for (let c = 1; c < maze.cols - 1; c++) {
      if (maze.grid[r][c] === 0) {
        cells.push({ row: r, col: c });
      }
    }
  }
  return cells;
}

export function isWallAtWorld(maze: MazeData, wx: number, wy: number): boolean {
  const col = Math.floor(wx / maze.tileSize);
  const row = Math.floor(wy / maze.tileSize);
  if (row < 0 || row >= maze.rows || col < 0 || col >= maze.cols) return true;
  return maze.grid[row][col] === 1;
}
