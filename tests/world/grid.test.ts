import { expect, it } from "vitest";
import {
  p,
  grid,
  move,
  Clock,
  distance,
  nearest,
  inside,
} from "../../src/world/grid";
import { sampleView } from "../../src/shared/config";
it("opens only the six bidirectional doors", () => {
  let n = 0;
  for (let x = 0; x < 24; x++)
    for (let y = 0; y < 16; y++)
      for (const [i, j] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ]) {
        const a = p(x, y),
          b = p(x + i, y + j);
        if (!inside(b)) {
          expect(grid.stepOK(a, b)).toBe(false);
          continue;
        }
        if (grid.roomAt(a) === grid.roomAt(b)) continue;
        const open =
          i === 0
            ? [4, 12, 20].includes(x)
            : Math.max(x, b.x) === 8
              ? y === 3
              : [4, 13].includes(y);
        expect(grid.stepOK(a, b)).toBe(open);
        expect(grid.blocked(a, b, "sound")).toBe(!open);
        if (open) n++;
      }
  expect(n).toBe(12);
});
it("both routes and every target are reachable", () => {
  for (const omit of ["Kitchen", "Hall"]) {
    const q = [grid.spawn],
      seen = new Set<string>(),
      found = new Set<string>();
    for (const a of q) {
      const key = JSON.stringify(a);
      if (seen.has(key)) continue;
      seen.add(key);
      found.add(nearest(a, sampleView));
      for (const b of [
        p(a.x - 1, a.y),
        p(a.x + 1, a.y),
        p(a.x, a.y - 1),
        p(a.x, a.y + 1),
      ])
        if (grid.stepOK(a, b) && grid.roomAt(b) !== omit) q.push(b);
    }
    for (const id of [
      "gate",
      "slippers",
      "lunchbox",
      "sibling",
      ...(omit === "Hall" ? ["sink", "mixer", "amma"] : ["appa"]),
    ])
      expect(found.has(id), id).toBe(true);
    if (omit === "Kitchen")
      expect(seen.has(JSON.stringify(p(6, 9)))).toBe(true);
  }
});
it("blocks corner cuts, walls, cover and through-wall targets", () => {
  expect(grid.stepOK(p(7, 3), p(8, 4))).toBe(false);
  expect(grid.blocked(p(8, 10), p(8, 12), "sight")).toBe(true);
  expect(grid.blocked(p(8, 10), p(8, 12), "sound")).toBe(false);
  expect(grid.stepOK(p(8, 10), p(8, 12))).toBe(false);
  expect(
    nearest(p(7, 2), {
      ...sampleView,
      actors: [{ ...sampleView.actors[0], pos: p(8, 2) }],
    }),
  ).toBeUndefined();
  let a = p(7, 2);
  for (let i = 0; i < 90; i++) a = move(a, p(1, 0), "run");
  expect(a.x).toBeLessThan(7.5);
});
it("normalizes all gaits and clears residual time", () => {
  for (const fps of [30, 60]) {
    const clock = new Clock();
    let a = p(0, 3);
    for (let i = 0; i < 5 * fps; i++)
      clock.advance(1 / fps, () => (a = move(a, p(1, 0), "walk")));
    expect(a.x).toBeCloseTo(15);
    clock.advance(0.012, () => {});
    clock.clear();
    clock.advance(0.006, () => {
      throw Error("stale tick");
    });
  }
  for (const gait of ["run", "walk", "crouch"] as const)
    expect(distance(grid.spawn, move(grid.spawn, p(1, 1), gait))).toBeCloseTo(
      distance(grid.spawn, move(grid.spawn, p(1, 0), gait)),
    );
});
