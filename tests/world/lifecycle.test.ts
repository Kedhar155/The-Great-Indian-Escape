import { nextRun } from "../../src/world/run";
import { it, expect } from "vitest";
import { createSim } from "../../src/sim";
import { weekend } from "../../src/shared/config";
import { grid, p } from "../../src/world/grid";
import type { Action } from "../../src/shared/types";
it("supports choice pause, cancel, a single diversion and a fresh run", () => {
  const sim = createSim({ ...weekend, demo: true }, grid);
  const next = (actions: Action[] = [], dt = 0) =>
    sim.step({ dt, player: p(11, 3), gait: "idle", actions });
  const talk: Action = { type: "interact", target: "sibling" };
  expect(next([talk]).phase).toBe("choice");
  expect(next([], 1).left).toBe(180);
  expect(next([{ type: "choice", id: "cancel" }]).cash).toBe(70);
  next([talk]);
  expect(next([{ type: "choice", id: "hire" }]).cash).toBe(40);
  expect(next([talk], 2).actors.length).toBe(4);
  expect(next([talk], 2).cash).toBe(40);
  expect(next().alerts.filter((a) => a.cue === "betrayal")).toHaveLength(1);
  sim.dispose();
  const fresh = createSim(weekend, grid).step({
    dt: 0,
    player: grid.spawn,
    gait: "idle",
    actions: [],
  });
  expect(fresh.actors).toHaveLength(3);
  expect(fresh.alerts).toEqual([]);
});
it("keeps the tumbler single-use and freezes timeout", () => {
  const sim = createSim(weekend, grid);
  const step = (dt: number) =>
    sim.step({ dt, player: p(6, 9), gait: "idle", actions: [] });
  expect(step(1).alerts[0]).toMatchObject({ radius: 8, cue: "clatter" });
  expect(step(1).alerts.filter((a) => a.cue === "clatter")).toHaveLength(1);
  expect(step(178).ending).toBe("Too Late");
  expect(step(10).left).toBe(0);
});

it("retries the same seed but gives every attempt an independent identity", () => {
  for (const seed of [0, 42, 4294967295]) {
    const start = nextRun({ ...weekend, seed }, "start");
    const retry = nextRun(start, "retry");
    const fresh = nextRun(retry, "new");
    expect(retry.seed).toBe(seed);
    expect(fresh.seed).not.toBe(seed);
    expect(new Set([start.runId, retry.runId, fresh.runId]).size).toBe(3);
  }
});
it("keeps patrols and sound investigations on walkable apartment segments", () => {
  const sim = createSim(weekend, grid);
  const last = new Map<string, { x: number; y: number }>();
  for (let tick = 0; tick < 1800; tick++) {
    const v = sim.step({
      dt: 0.1,
      gait: "idle",
      player: tick === 30 ? p(6, 9) : grid.spawn,
      actions: [],
    });
    for (const { id, pos } of v.actors) {
      expect(grid.stepOK(last.get(id) ?? pos, pos)).toBe(true);
      last.set(id, pos);
    }
  }
  sim.dispose();
});
