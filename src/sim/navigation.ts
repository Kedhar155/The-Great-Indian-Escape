import type { Grid, Point } from "../shared/types";
import { distance } from "./perception";

const width = 24;
const height = 16;
const offsets = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

export const tileAt = (point: Point): Point => ({
  x: Math.round(point.x),
  y: Math.round(point.y),
});

export const samePoint = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

function inside({ x, y }: Point) {
  return x >= 0 && x < width && y >= 0 && y < height;
}

function neighbours(point: Point): Point[] {
  return offsets
    .map(({ x, y }) => ({ x: point.x + x, y: point.y + y }))
    .filter(inside);
}

// Search once from a tile centre. Prefer the exact goal, then the nearest
// reachable cardinal neighbour in breadth-first order.
export function findRoute(
  grid: Grid,
  start: Point,
  goal: Point,
): Point[] | null {
  if (!inside(start) || !inside(goal)) return null;
  const key = ({ x, y }: Point) => y * width + x;
  const queue = [start];
  const from = new Map<number, Point | null>([[key(start), null]]);
  const occupied = !grid.stepOK(goal, goal);
  let fallback: Point | undefined;
  let end: Point | undefined;
  for (let index = 0; index < queue.length; index++) {
    const current = queue[index];
    if (samePoint(current, goal)) {
      end = current;
      break;
    }
    if (
      occupied &&
      !fallback &&
      distance(current, goal) === 1 &&
      !grid.blocked(current, goal, "sound")
    )
      fallback = current;
    for (const next of neighbours(current)) {
      if (from.has(key(next)) || !grid.stepOK(current, next)) continue;
      from.set(key(next), current);
      queue.push(next);
    }
  }
  end ??= fallback;
  if (!end) return null;
  const route: Point[] = [];
  for (
    let current = end;
    !samePoint(current, start);
    current = from.get(key(current))!
  ) {
    route.push(current);
  }
  return route.reverse();
}
