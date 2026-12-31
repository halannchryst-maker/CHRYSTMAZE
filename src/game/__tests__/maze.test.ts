import { describe, expect, it } from 'vitest';
import {
  buildMazeFromGrid,
  createRng,
  generateMaze,
  generateRunSeed,
  getReachableFloorCells,
  hashLevelSeed,
  isExitReachable,
  shuffleWithRng,
  validateMaze,
} from '../maze';

describe('Maze generation & BFS validation', () => {
  it('generates valid reachable mazes across 300 seeds and modes', () => {
    const configs = [
      { cols: 23, rows: 17, arena: false },
      { cols: 33, rows: 23, arena: false },
      { cols: 41, rows: 29, arena: false },
      { cols: 33, rows: 23, arena: true },
    ];

    let count = 0;
    for (const cfg of configs) {
      for (let seed = 1; seed <= 75; seed++) {
        const level = (seed % 8) + 1;
        const maze = generateMaze(level, cfg.cols, cfg.rows, seed * 17, cfg.arena);
        expect(isExitReachable(maze)).toBe(true);
        const validation = validateMaze(maze);
        expect(validation.valid).toBe(true);
        expect(validation.errors).toHaveLength(0);
        expect(validation.reachableCount).toBeGreaterThan(20);
        const floor = getReachableFloorCells(maze);
        expect(floor.length).toBe(validation.reachableCount);
        count++;
      }
    }
    expect(count).toBe(300);
  });

  it('produces identical layouts for the same seed and distinct layouts for different seeds', () => {
    const m1 = generateMaze(2, 27, 19, 424242, false);
    const m2 = generateMaze(2, 27, 19, 424242, false);
    const m3 = generateMaze(2, 27, 19, 987654, false);

    expect(m1.grid).toEqual(m2.grid);
    expect(m1.entrance).toEqual(m2.entrance);
    expect(m1.exitTiles).toEqual(m2.exitTiles);
    expect(m1.seed).toBe(m2.seed);
    expect(m1.grid).not.toEqual(m3.grid);
  });

  it('generates valid positive run seeds and deterministic level hashes', () => {
    const s = generateRunSeed();
    expect(Number.isInteger(s)).toBe(true);
    expect(s).toBeGreaterThan(0);

    const h1 = hashLevelSeed(12345, 1, 2);
    const h2 = hashLevelSeed(12345, 1, 2);
    const h3 = hashLevelSeed(12345, 2, 2);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });

  it('detects blocked exits and unreachable required items in validateMaze', () => {
    const grid = [
      [1, 1, 1, 1, 1, 1, 1],
      [1, 0, 0, 1, 0, 0, 2],
      [1, 0, 0, 1, 0, 0, 2],
      [1, 1, 1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1, 1, 1],
    ];
    const maze = buildMazeFromGrid(
      grid,
      { row: 1, col: 1 },
      [
        { row: 1, col: 6 },
        { row: 2, col: 6 },
      ],
      1,
      'Blocked',
    );
    const res = validateMaze(maze, [{ row: 1, col: 4 }]);
    expect(res.valid).toBe(false);
    expect(res.unreachablePoints).toHaveLength(1);
    expect(res.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('provides deterministic createRng and non-mutating shuffleWithRng', () => {
    const r1 = createRng(424242);
    const r2 = createRng(424242);
    const r3 = createRng(1337);
    const seq1 = [r1(), r1(), r1(), r1(), r1()];
    const seq2 = [r2(), r2(), r2(), r2(), r2()];
    const seq3 = [r3(), r3(), r3(), r3(), r3()];
    expect(seq1).toEqual(seq2);
    expect(seq1).not.toEqual(seq3);

    const input = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const snapshot = [...input];
    const sh1 = shuffleWithRng(input, createRng(99));
    const sh2 = shuffleWithRng(input, createRng(99));
    expect(sh1).toEqual(sh2);
    expect(input).toEqual(snapshot);
    expect([...sh1].sort((a, b) => a - b)).toEqual(snapshot);
  });
});
