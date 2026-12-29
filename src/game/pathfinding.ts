import { isWallAtWorld } from './maze';
import type { GridCoord, MazeData } from './types';

function key(r: number, c: number): number {
  return (r << 10) | c;
}

export function findPathAStar(
  maze: MazeData,
  start: GridCoord,
  goal: GridCoord,
  maxExpanded?: number,
): GridCoord[] {
  if (start.row === goal.row && start.col === goal.col) return [];
  const { rows, cols, grid } = maze;
  const limit = maxExpanded ?? rows * cols;

  const open: Array<{ coord: GridCoord; f: number; g: number }> = [];
  const gScore = new Map<number, number>();
  const cameFrom = new Map<number, GridCoord>();
  const closed = new Set<number>();

  const startKey = key(start.row, start.col);
  gScore.set(startKey, 0);
  open.push({
    coord: start,
    g: 0,
    f: Math.abs(goal.row - start.row) + Math.abs(goal.col - start.col),
  });

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let expanded = 0;
  while (open.length > 0 && expanded < limit) {
    // Pick lowest f-score node
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i].f < open[bestIdx].f) bestIdx = i;
    }
    const current = open.splice(bestIdx, 1)[0];
    const currKey = key(current.coord.row, current.coord.col);

    if (current.coord.row === goal.row && current.coord.col === goal.col) {
      const path: GridCoord[] = [];
      let trace: GridCoord | undefined = current.coord;
      while (trace) {
        const tk = key(trace.row, trace.col);
        if (tk === startKey) break;
        path.push(trace);
        trace = cameFrom.get(tk);
      }
      path.reverse();
      return path;
    }

    closed.add(currKey);
    expanded++;

    for (const [dr, dc] of dirs) {
      const nr = current.coord.row + dr;
      const nc = current.coord.col + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      if (grid[nr][nc] === 1) continue;
      const nk = key(nr, nc);
      if (closed.has(nk)) continue;

      const tentativeG = current.g + 1;
      const prevG = gScore.get(nk);
      if (prevG === undefined || tentativeG < prevG) {
        gScore.set(nk, tentativeG);
        cameFrom.set(nk, current.coord);
        const h = Math.abs(goal.row - nr) + Math.abs(goal.col - nc);
        open.push({ coord: { row: nr, col: nc }, g: tentativeG, f: tentativeG + h });
      }
    }
  }

  return [];
}

/** Checks unobstructed line of sight between two world positions so enemies cannot shoot through walls. */
export function hasLineOfSight(
  maze: MazeData,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return true;
  const step = 12;
  const steps = Math.ceil(dist / step);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (isWallAtWorld(maze, x1 + dx * t, y1 + dy * t)) {
      return false;
    }
  }
  return true;
}
