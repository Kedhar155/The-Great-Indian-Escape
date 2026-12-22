import type { Point, Grid, Frame, View, Target } from "../shared/types";
import { balance } from "../shared/config";
export const p = (x: number, y: number) => ({ x, y });
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y);
const tile = (a: Point) => p(Math.round(a.x), Math.round(a.y));
export const rooms = ["Bedroom", "Guest room", "Kitchen", "Hall", "Entry"];
export function roomAt(a: Point) {
  const { x, y } = tile(a);
  return rooms[y < 7 ? Math.floor(x / 8) : x < 16 ? 3 : 4];
}
export function wall(a: Point, b: Point) {
  if ([a, b].some(({ x, y }) => x < 0 || x >= 24 || y < 0 || y >= 16))
    return true;
  if (roomAt(a) === roomAt(b)) return false;
  if (a.y !== b.y) return ![4, 12, 20].includes(a.x);
  return Math.max(a.x, b.x) === 8 ? a.y !== 3 : a.y !== (a.y < 7 ? 4 : 13);
}
// South-east foot tile, width along x, depth along y.
export const furniture: [string, number, number, number?, number?][] = [
  ["bed", 2, 2, 2, 3],
  ["desk", 6, 0, 2],
  ["plant", 0, 5],
  ["bookcase", 0, 1],
  ["wardrobe", 10, 0, 2],
  ["plant", 14, 0],
  ["cot", 15, 2, 1, 2],
  ["chest", 9, 5, 2],
  ["fridge", 16, 0],
  ["counter", 19, 0, 3],
  ["stove", 21, 0, 2],
  ["plant", 23, 5],
  ["sink", 21, 2],
  ["mixer", 17, 4],
  ["books", 1, 7, 2],
  ["plant", 0, 9],
  ["sofa", 9, 11, 3],
  ["tv", 14, 10],
  ["table", 4, 13, 3, 2],
  ["plant", 14, 14],
  ["chest", 9, 15, 2],
  ["rack", 17, 12],
  ["plant", 16, 8],
  ["bench", 22, 8, 2],
  ["plant", 23, 11],
  ["gate", 22, 13],
  ["plant", 22, 15],
];
const solid = new Map<string, string>();
for (const [name, x, y, w = 1, h = 1] of furniture)
  for (let i = 0; i < w; i++)
    for (let j = 0; j < h; j++) solid.set([x - i, y - j].join(), name);
export const prop = (a: Point) =>
  solid.get([Math.round(a.x), Math.round(a.y)].join());
export const inside = ({ x, y }: Point) =>
  x >= -0.5 && x < 23.5 && y >= -0.5 && y < 15.5;
// Grid traversal in parametric time. At a vertex check both possible edge pairs.
export function trace(
  a: Point,
  b: Point,
  kind: "move" | "sight" | "sound",
  geometry = { inside, wall, prop },
) {
  const { inside: contains, wall: edge, prop: object } = geometry;
  if (!contains(a) || !contains(b)) return true;
  let c = tile(a);
  const end = tile(b),
    dx = b.x - a.x,
    dy = b.y - a.y,
    sx = Math.sign(dx),
    sy = Math.sign(dy);
  function hit(u: Point, v: Point) {
    if (edge(u, v)) return true;
    if (
      kind === "sound" ||
      (kind === "sight" && v.x === end.x && v.y === end.y)
    )
      return false;
    const name = object(v);
    return (
      !!name &&
      (kind === "move" ||
        [
          "wardrobe",
          "tank",
          "hedge",
          "car",
          "booth",
          "washer",
          "shrine",
          "fridge",
          "books",
          "bookcase",
          "sofa",
          "tv",
          "gate",
        ].includes(name))
    );
  }
  while (c.x !== end.x || c.y !== end.y) {
    const tx = c.x === end.x ? Infinity : (c.x + sx * 0.5 - a.x) / dx,
      ty = c.y === end.y ? Infinity : (c.y + sy * 0.5 - a.y) / dy;
    const x = p(c.x + sx, c.y),
      y = p(c.x, c.y + sy),
      d = p(x.x, y.y);
    if (Math.abs(tx - ty) < 1e-9) {
      if (hit(c, x) || hit(c, y) || hit(x, d) || hit(y, d)) return true;
      c = d;
    } else {
      const next = tx < ty ? x : y;
      if (hit(c, next)) return true;
      c = next;
    }
  }
  return false;
}
export const grid: Grid = {
  spawn: p(3, 3),
  roomAt,
  objects: {
    slippers: p(2, 5),
    lunchbox: p(5, 3),
    sink: p(21, 2),
    mixer: p(17, 4),
    tumbler: p(6, 9),
    gate: p(22, 13),
  },
  blocked: trace,
  stepOK: (a, b) => !prop(a) && !prop(b) && !trace(a, b, "move"),
};
export function move(a: Point, d: Point, gait: Frame["gait"], local = grid) {
  if (gait === "idle" || !Math.hypot(d.x, d.y)) return a;
  const k = (balance.speed[gait] * balance.tick) / Math.hypot(d.x, d.y);
  const next = p(a.x + k * d.x, a.y + k * d.y);
  for (const b of [next, p(next.x, a.y), p(a.x, next.y)])
    if (local.stepOK(a, b)) return b;
  return a;
}
export function nearest(a: Point, v: View) {
  const list: Record<string, Point> = {
    ...grid.objects,
    ...Object.fromEntries(
      v.actors
        .filter((o) => ["amma", "appa", "sibling", "chithi"].includes(o.id))
        .map((o) => [o.id, o.pos]),
    ),
  };
  return (Object.keys(list) as Target[])
    .filter(
      (id) =>
        id !== "tumbler" &&
        !v.items.includes(id) &&
        !(id === "lunchbox" && v.items.includes("washed")) &&
        distance(a, list[id]) <= balance.reach &&
        !grid.blocked(a, list[id], "sight"),
    )
    .sort((u, w) => distance(a, list[u]) - distance(a, list[w]))[0];
}
export class Clock {
  private acc = 0;
  clear() {
    this.acc = 0;
  }
  advance(dt: number, step: () => void) {
    this.acc += Math.min(dt, 0.1);
    while (this.acc + 1e-10 >= balance.tick) {
      this.acc -= balance.tick;
      step();
    }
  }
}
