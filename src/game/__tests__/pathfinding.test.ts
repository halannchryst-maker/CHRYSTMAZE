import { describe, expect, it } from 'vitest';
import { buildMazeFromGrid, generateMaze, getReachableFloorCells } from '../maze';
import { findPathAStar, hasLineOfSight } from '../pathfinding';
import type { GridCoord, MazeData } from '../types';

function bfsShortestLength(maze: MazeData, start: GridCoord, goal: GridCoord): number {
  const { rows, cols, grid } = maze;
  const visited = new Uint8Array(rows * cols);
  const queue: Array<{ r: number; c: number; d: number }> = [{ r: start.row, c: start.col, d: 0 }];
  visited[start.row * cols + start.col] = 1;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (cur.r === goal.row && cur.c === goal.col) return cur.d;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nr = cur.r + dr;
      const nc = cur.c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      if (grid[nr][nc] === 1) continue;
      const idx = nr * cols + nc;
      if (visited[idx]) continue;
      visited[idx] = 1;
      queue.push({ r: nr, c: nc, d: cur.d + 1 });
    }
  }
  return -1;
}

describe('Binary Min-Heap A* pathfinding', () => {
  it('matches exact BFS shortest path length across random reachable pairs', () => {
    const maze = generateMaze(3, 29, 21, 5511, false);
    const floor = getReachableFloorCells(maze);
    const pairs = [
      [floor[0], floor[floor.length - 1]],
      [floor[3], floor[Math.floor(floor.length / 2)]],
      [floor[Math.floor(floor.length / 3)], floor[Math.floor((floor.length * 4) / 5)]],
      [floor[1], floor[Math.min(floor.length - 1, 25)]],
    ];

    for (const [start, goal] of pairs) {
      const path = findPathAStar(maze, start, goal);
      const expectedLen = bfsShortestLength(maze, start, goal);
      expect(path.length).toBe(expectedLen);
      if (expectedLen > 0) {
        expect(path[path.length - 1]).toEqual(goal);
        for (const step of path) {
          expect(maze.grid[step.row][step.col]).not.toBe(1);
        }
      }
    }
  });

  it('returns empty path for unreachable goals, walls, or out-of-bounds coords', () => {
    const grid = [
      [1, 1, 1, 1, 1],
      [1, 0, 1, 0, 1],
      [1, 0, 1, 0, 1],
      [1, 0, 1, 0, 1],
      [1, 1, 1, 1, 1],
    ];
    const maze = buildMazeFromGrid(grid, { row: 1, col: 1 }, [{ row: 1, col: 3 }], 1, 'Split');

    expect(findPathAStar(maze, { row: 1, col: 1 }, { row: 1, col: 3 })).toEqual([]);
    expect(findPathAStar(maze, { row: 0, col: 0 }, { row: 1, col: 1 })).toEqual([]);
    expect(findPathAStar(maze, { row: -1, col: 1 }, { row: 1, col: 1 })).toEqual([]);
    expect(findPathAStar(maze, { row: 1, col: 1 }, { row: 1, col: 1 })).toEqual([]);
  });

  it('respects walls in line-of-sight checks', () => {
    const grid = [
      [1, 1, 1, 1, 1],
      [1, 0, 0, 0, 1],
      [1, 0, 1, 0, 1],
      [1, 0, 0, 0, 1],
      [1, 1, 1, 1, 1],
    ];
    const maze = buildMazeFromGrid(grid, { row: 1, col: 1 }, [{ row: 3, col: 3 }], 1, 'LOS');
    const ts = maze.tileSize;
    expect(hasLineOfSight(maze, 1.5 * ts, 1.5 * ts, 3.5 * ts, 1.5 * ts)).toBe(true);
    expect(hasLineOfSight(maze, 1.5 * ts, 2.5 * ts, 3.5 * ts, 2.5 * ts)).toBe(false);
  });
});
