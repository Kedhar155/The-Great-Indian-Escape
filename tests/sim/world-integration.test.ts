import { expect, it } from "vitest";
import { balance, weekend } from "../../src/shared/config";
import type { Config, Frame, Point } from "../../src/shared/types";
import { createSim } from "../../src/sim";
import { grid } from "../../src/world/grid";

function walkApartment(config: Config = weekend) {
  const simulation = createSim(config, grid);
  let player = { ...grid.spawn };
  let view = simulation.step({ player, dt: 0, gait: "idle", actions: [] });

  function walk(...waypoints: Point[]) {
    for (const destination of waypoints) {
      const from = player;
      const length = Math.hypot(destination.x - from.x, destination.y - from.y);
      const frames = Math.ceil(length / (balance.tick * balance.speed.walk));
      for (let frame = 1; frame <= frames; frame++) {
        const next = {
          x: from.x + ((destination.x - from.x) * frame) / frames,
          y: from.y + ((destination.y - from.y) * frame) / frames,
        };
        expect(grid.stepOK(player, next)).toBe(true);
        player = next;
        view = simulation.step({
          player,
          dt: balance.tick,
          gait: "walk",
          actions: [],
        });
        expect(view.phase).toBe("playing");
      }
    }
    return view;
  }

  function action(action: Frame["actions"][number]) {
    view = simulation.step({ player, dt: 0, gait: "idle", actions: [action] });
    return view;
  }
  function wait(dt: number) {
    view = simulation.step({ player, dt, gait: "idle", actions: [] });
    return view;
  }
  const throughGuest = () =>
    walk(
      { x: 11, y: 3 },
      { x: 11, y: 4 },
      { x: 16, y: 4 },
      { x: 16, y: 5 },
      { x: 20, y: 5 },
    );
  const toGate = () => walk({ x: 20, y: 13 }, { x: 21, y: 13 });
  return { walk, action, wait, throughGuest, toGate };
}

it("completes the kitchen stealth route on the actual P1 grid", () => {
  const run = walkApartment();
  run.throughGuest();
  const atGate = run.toGate();
  expect(atGate.alerts.some(({ cue }) => cue === "step")).toBe(true);
  const result = run.action({ type: "interact", target: "gate" });
  expect(result.ending).toMatch(/^The (Ghost|Great Escape)$/);
});

it("washes, gets permission from the moving Amma, and exits on the actual P1 grid", () => {
  const run = walkApartment();
  run.walk({ x: 4, y: 3 });
  expect(run.action({ type: "interact", target: "lunchbox" }).items).toContain(
    "lunchbox",
  );
  run.throughGuest();
  run.walk({ x: 20, y: 3 }, { x: 21, y: 3 });
  const washed = run.action({ type: "interact", target: "sink" });
  expect(washed.trust).toBe(60);
  const amma = washed.actors.find(({ id }) => id === "amma")!;
  expect(amma.pos.x).toBeGreaterThan(17);
  run.walk({ x: 20, y: 3 }, { x: 20, y: 4 });
  const offered = run.action({ type: "interact", target: "amma" });
  expect(offered.phase).toBe("choice");
  expect(run.action({ type: "choice", id: "promise" }).permission).toBe(true);
  run.toGate();
  expect(run.action({ type: "interact", target: "gate" }).ending).toBe(
    "The Responsible Child",
  );
});

it("keeps the real kitchen stealth route viable after the demo betrayal", () => {
  const run = walkApartment({ ...weekend, demo: true });
  run.walk({ x: 11, y: 3 });
  expect(run.action({ type: "interact", target: "sibling" }).phase).toBe(
    "choice",
  );
  run.action({ type: "choice", id: "hire" });
  const after = run.wait(2.5);
  expect(after.alerts.some(({ cue }) => cue === "betrayal")).toBe(true);
  expect(after).toMatchObject({ cash: 40, suspicion: 0 });
  run.throughGuest();
  run.toGate();
  expect(run.action({ type: "interact", target: "gate" }).ending).toMatch(
    /^The (Ghost|Great Escape)$/,
  );
});
