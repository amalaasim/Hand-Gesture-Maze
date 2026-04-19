import test from "node:test";
import assert from "node:assert/strict";

import { findShortestPath, mapPointerToGridCell } from "../src/pathfinding.js";
import { generateMaze } from "../src/maze.js";

function createOpenGrid() {
  return {
    rows: 3,
    cols: 3,
    start: { row: 0, col: 0 },
    exit: { row: 2, col: 2 },
    cells: Array.from({ length: 3 }, (_, row) =>
      Array.from({ length: 3 }, (_, col) => ({
        walls: {
          top: row === 0,
          right: col === 2,
          bottom: row === 2,
          left: col === 0
        }
      }))
    )
  };
}

test("A* returns a shortest path on a known grid", () => {
  const grid = createOpenGrid();
  const path = findShortestPath(grid, { row: 0, col: 0 }, { row: 2, col: 2 });

  assert.equal(path.length, 5);
  assert.deepEqual(path.at(0), { row: 0, col: 0 });
  assert.deepEqual(path.at(-1), { row: 2, col: 2 });
});

test("pointer mapping clamps edges to a target cell", () => {
  const grid = createOpenGrid();
  const next = mapPointerToGridCell(
    { x: 4, y: -2, present: true, confidence: 1 },
    grid,
    { row: 1, col: 1 }
  );

  assert.deepEqual(next, { row: 0, col: 2 });
});

test("pointer mapping preserves previous cell when input is absent", () => {
  const grid = createOpenGrid();
  const current = { row: 1, col: 1 };
  const next = mapPointerToGridCell(
    { x: 0.4, y: 0.4, present: false, confidence: 0 },
    grid,
    current
  );

  assert.deepEqual(next, current);
});

test("generated mazes are solvable with distinct start and exit", () => {
  for (let index = 0; index < 12; index += 1) {
    const maze = generateMaze(10, 10);
    const path = findShortestPath(maze, maze.start, maze.exit);

    assert.notDeepEqual(maze.start, maze.exit);
    assert.ok(path.length > 0);
  }
});
