import { isWallAtWorld } from './maze';
import type { GridCoord, MazeData } from './types';

interface HeapNode {
  idx: number;
  f: number;
  g: number;
}

/** Lightweight binary min-heap ordered by f-score (tie-breaking on higher g-score). */
class MinHeap {
  private data: HeapNode[] = [];

  public get size(): number {
    return this.data.length;
  }

  public push(node: HeapNode): void {
    this.data.push(node);
    this.siftUp(this.data.length - 1);
  }

  public pop(): HeapNode | undefined {
    const len = this.data.length;
    if (len === 0) return undefined;
    const top = this.data[0];
    const last = this.data.pop()!;
    if (len > 1) {
      this.data[0] = last;
      this.siftDown(0);
    }
    return top;
  }

  private isBetter(a: HeapNode, b: HeapNode): boolean {
    if (a.f !== b.f) return a.f < b.f;
    return a.g > b.g;
  }

  private siftUp(i: number): void {
    let idx = i;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (!this.isBetter(this.data[idx], this.data[parent])) break;
      const tmp = this.data[idx];
      this.data[idx] = this.data[parent];
      this.data[parent] = tmp;
      idx = parent;
    }
  }

  private siftDown(i: number): void {
    let idx = i;
    const len = this.data.length;
    while (true) {
      const left = (idx << 1) + 1;
      const right = left + 1;
      let best = idx;
      if (left < len && this.isBetter(this.data[left], this.data[best])) best = left;
      if (right < len && this.isBetter(this.data[right], this.data[best])) best = right;
      if (best === idx) break;
      const tmp = this.data[idx];
      this.data[idx] = this.data[best];
      this.data[best] = tmp;
      idx = best;
    }
  }
}

let lastExpandedCount = 0;

export function getLastAStarExpandedCount(): number {
  return lastExpandedCount;
}

/**
 * Optimal 4-directional A* pathfinding using a Binary Min-Heap and typed arrays
 * for predictable frame times on mobile CPUs.
 */
export function findPathAStar(
  maze: MazeData,
  start: GridCoord,
  goal: GridCoord,
  maxExpanded?: number,
): GridCoord[] {
  lastExpandedCount = 0;
  const { rows, cols, grid } = maze;
  if (
    start.row < 0 ||
    start.row >= rows ||
    start.col < 0 ||
    start.col >= cols ||
    goal.row < 0 ||
    goal.row >= rows ||
    goal.col < 0 ||
    goal.col >= cols
  ) {
    return [];
  }
  if (grid[start.row][start.col] === 1 || grid[goal.row][goal.col] === 1) {
    return [];
  }
  if (start.row === goal.row && start.col === goal.col) return [];

  const total = rows * cols;
  const limit = maxExpanded ?? total;
  const startIdx = start.row * cols + start.col;
  const goalIdx = goal.row * cols + goal.col;

  const gScore = new Int32Array(total);
  gScore.fill(0x3fffffff);
  const cameFrom = new Int32Array(total);
  cameFrom.fill(-1);
  const closed = new Uint8Array(total);

  const open = new MinHeap();
  gScore[startIdx] = 0;
  open.push({
    idx: startIdx,
    g: 0,
    f: Math.abs(goal.row - start.row) + Math.abs(goal.col - start.col),
  });

  let expanded = 0;
  while (open.size > 0 && expanded < limit) {
    const current = open.pop()!;
    const currIdx = current.idx;
    if (closed[currIdx]) continue;

    if (currIdx === goalIdx) {
      lastExpandedCount = expanded;
      const path: GridCoord[] = [];
      let trace = currIdx;
      while (trace !== -1 && trace !== startIdx) {
        const r = (trace / cols) | 0;
        const c = trace - r * cols;
        path.push({ row: r, col: c });
        trace = cameFrom[trace];
      }
      path.reverse();
      return path;
    }

    closed[currIdx] = 1;
    expanded++;

    const cr = (currIdx / cols) | 0;
    const cc = currIdx - cr * cols;
    const tentativeG = current.g + 1;

    // 4-neighbors inline for speed
    if (cr + 1 < rows) {
      const ni = currIdx + cols;
      if (!closed[ni] && grid[cr + 1][cc] !== 1 && tentativeG < gScore[ni]) {
        gScore[ni] = tentativeG;
        cameFrom[ni] = currIdx;
        const h = Math.abs(goal.row - (cr + 1)) + Math.abs(goal.col - cc);
        open.push({ idx: ni, g: tentativeG, f: tentativeG + h });
      }
    }
    if (cr - 1 >= 0) {
      const ni = currIdx - cols;
      if (!closed[ni] && grid[cr - 1][cc] !== 1 && tentativeG < gScore[ni]) {
        gScore[ni] = tentativeG;
        cameFrom[ni] = currIdx;
        const h = Math.abs(goal.row - (cr - 1)) + Math.abs(goal.col - cc);
        open.push({ idx: ni, g: tentativeG, f: tentativeG + h });
      }
    }
    if (cc + 1 < cols) {
      const ni = currIdx + 1;
      if (!closed[ni] && grid[cr][cc + 1] !== 1 && tentativeG < gScore[ni]) {
        gScore[ni] = tentativeG;
        cameFrom[ni] = currIdx;
        const h = Math.abs(goal.row - cr) + Math.abs(goal.col - (cc + 1));
        open.push({ idx: ni, g: tentativeG, f: tentativeG + h });
      }
    }
    if (cc - 1 >= 0) {
      const ni = currIdx - 1;
      if (!closed[ni] && grid[cr][cc - 1] !== 1 && tentativeG < gScore[ni]) {
        gScore[ni] = tentativeG;
        cameFrom[ni] = currIdx;
        const h = Math.abs(goal.row - cr) + Math.abs(goal.col - (cc - 1));
        open.push({ idx: ni, g: tentativeG, f: tentativeG + h });
      }
    }
  }

  lastExpandedCount = expanded;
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
