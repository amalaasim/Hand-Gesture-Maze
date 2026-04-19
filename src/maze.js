/**
 * @typedef {{ row: number, col: number }} GridPos
 * @typedef {{
 *   walls: { top: boolean, right: boolean, bottom: boolean, left: boolean }
 * }} MazeCell
 * @typedef {{
 *   rows: number,
 *   cols: number,
 *   cells: MazeCell[][],
 *   start: GridPos,
 *   exit: GridPos
 * }} MazeGrid
 */

const DIRECTIONS = [
  { key: "top", dr: -1, dc: 0, opposite: "bottom" },
  { key: "right", dr: 0, dc: 1, opposite: "left" },
  { key: "bottom", dr: 1, dc: 0, opposite: "top" },
  { key: "left", dr: 0, dc: -1, opposite: "right" }
];

function createCell() {
  return {
    walls: { top: true, right: true, bottom: true, left: true }
  };
}

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function inBounds(grid, row, col) {
  return row >= 0 && row < grid.rows && col >= 0 && col < grid.cols;
}

export function generateMaze(rows, cols) {
  const cells = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => createCell())
  );

  /** @type {MazeGrid} */
  const grid = {
    rows,
    cols,
    cells,
    start: { row: 0, col: 0 },
    exit: { row: rows - 1, col: cols - 1 }
  };

  const stack = [{ row: 0, col: 0 }];
  const visited = new Set(["0,0"]);

  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const neighbors = DIRECTIONS
      .map((direction) => ({
        direction,
        row: current.row + direction.dr,
        col: current.col + direction.dc
      }))
      .filter(({ row, col }) => inBounds(grid, row, col) && !visited.has(`${row},${col}`));

    if (neighbors.length === 0) {
      stack.pop();
      continue;
    }

    const next = randomItem(neighbors);
    cells[current.row][current.col].walls[next.direction.key] = false;
    cells[next.row][next.col].walls[next.direction.opposite] = false;
    visited.add(`${next.row},${next.col}`);
    stack.push({ row: next.row, col: next.col });
  }

  const start = { row: 0, col: 0 };
  const exit = findFarthestCell(grid, start).pos;

  grid.start = start;
  grid.exit = exit;
  return grid;
}

export function getNeighbors(grid, pos) {
  return DIRECTIONS.flatMap((direction) => {
    const nextRow = pos.row + direction.dr;
    const nextCol = pos.col + direction.dc;
    if (!inBounds(grid, nextRow, nextCol)) {
      return [];
    }

    if (grid.cells[pos.row][pos.col].walls[direction.key]) {
      return [];
    }

    return [{ row: nextRow, col: nextCol }];
  });
}

export function areAdjacentAndOpen(grid, from, to) {
  const dr = to.row - from.row;
  const dc = to.col - from.col;

  const direction = DIRECTIONS.find((item) => item.dr === dr && item.dc === dc);
  if (!direction) {
    return false;
  }

  return !grid.cells[from.row][from.col].walls[direction.key];
}

export function clampToGrid(grid, row, col) {
  return {
    row: Math.max(0, Math.min(grid.rows - 1, row)),
    col: Math.max(0, Math.min(grid.cols - 1, col))
  };
}

export function keyForPos(pos) {
  return `${pos.row},${pos.col}`;
}

function findFarthestCell(grid, start) {
  const queue = [{ pos: start, depth: 0 }];
  const visited = new Set([keyForPos(start)]);
  let farthest = queue[0];

  while (queue.length > 0) {
    const current = queue.shift();
    if (current.depth > farthest.depth) {
      farthest = current;
    }

    for (const neighbor of getNeighbors(grid, current.pos)) {
      const key = keyForPos(neighbor);
      if (visited.has(key)) {
        continue;
      }
      visited.add(key);
      queue.push({ pos: neighbor, depth: current.depth + 1 });
    }
  }

  return farthest;
}
