import { clampToGrid, getNeighbors, keyForPos } from "./maze.js";

/**
 * @typedef {{ row: number, col: number }} GridPos
 * @typedef {{ x: number, y: number, present: boolean, confidence: number }} HandInputState
 */

function heuristic(a, b) {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col);
}

function reconstructPath(cameFrom, current) {
  const path = [current];
  let cursor = keyForPos(current);

  while (cameFrom.has(cursor)) {
    const previous = cameFrom.get(cursor);
    path.unshift(previous);
    cursor = keyForPos(previous);
  }

  return path;
}

export function findShortestPath(grid, from, to) {
  const startKey = keyForPos(from);
  const targetKey = keyForPos(to);
  const open = [from];
  const openKeys = new Set([startKey]);
  const cameFrom = new Map();
  const gScore = new Map([[startKey, 0]]);
  const fScore = new Map([[startKey, heuristic(from, to)]]);

  while (open.length > 0) {
    open.sort((left, right) => (fScore.get(keyForPos(left)) ?? Infinity) - (fScore.get(keyForPos(right)) ?? Infinity));
    const current = open.shift();
    const currentKey = keyForPos(current);
    openKeys.delete(currentKey);

    if (currentKey === targetKey) {
      return reconstructPath(cameFrom, current);
    }

    for (const neighbor of getNeighbors(grid, current)) {
      const neighborKey = keyForPos(neighbor);
      const tentativeG = (gScore.get(currentKey) ?? Infinity) + 1;

      if (tentativeG >= (gScore.get(neighborKey) ?? Infinity)) {
        continue;
      }

      cameFrom.set(neighborKey, current);
      gScore.set(neighborKey, tentativeG);
      fScore.set(neighborKey, tentativeG + heuristic(neighbor, to));

      if (!openKeys.has(neighborKey)) {
        open.push(neighbor);
        openKeys.add(neighborKey);
      }
    }
  }

  return [];
}

export function mapPointerToGridCell(handPos, grid, previousCell) {
  if (!handPos.present) {
    return previousCell;
  }

  return clampToGrid(
    grid,
    Math.floor(handPos.y * grid.rows),
    Math.floor(handPos.x * grid.cols)
  );
}
