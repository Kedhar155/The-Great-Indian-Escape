import { describe, expect, it } from "vitest";
import { balance, weekend } from "../../src/shared/config";
import type { Frame, Grid, Level, Point, View } from "../../src/shared/types";
import { createSim } from "../../src/sim";
import { hearSound, updateFamily } from "../../src/sim/family";
import { findRoute, tileAt } from "../../src/sim/navigation";
import { createState } from "../../src/sim/state";

const spawn = { x: 3, y: 3 };
const sink = { x: 21, y: 2 };
const appaHome = { x: 10, y: 10 };
const evidence = { x: 13, y: 10 };
const pointKey = ({ x, y }: Point) => `${x},${y}`;

function fixture(
  overrides: Partial<Grid> = {},
  furniture: Point[] = [sink],
): Grid {
  const occupied = new Set(furniture.map(pointKey));
  return {
    spawn,
    objects: {
      sink,
      lunchbox: { x: 5, y: 3 },
      gate: { x: 22, y: 13 },
    },
    stepOK: (from, to) =>
      ![from, to].some((p) => occupied.has(pointKey(tileAt(p)))),
    blocked: () => false,
    roomAt: () => "Hall",
    ...overrides,
  };
}

function run(grid = fixture(), level: Level = "weekend") {
  const sim = createSim({ ...weekend, level }, grid);
  function step(
    player = spawn,
    dt: number = balance.think,
    gait: Frame["gait"] = "idle",
    actions: Frame["actions"] = [],
  ) {
    return sim.step({ dt, player, gait, actions });
  }
  function frames(count: number, player = spawn) {
    return Array.from({ length: count }, () => step(player, balance.tick));
  }
  return { sim, step, frames };
}

function actor(view: View, id: string) {
  return view.actors.find((candidate) => candidate.id === id)!;
}

describe("bounded household navigation", () => {
  it("uses deterministic cardinal segments, including around occupied tiles", () => {
    const grid = fixture({}, [{ x: 2, y: 1 }]);
    const start = { x: 1, y: 1 };
    const goal = { x: 3, y: 1 };
    const route = findRoute(grid, start, goal);
    expect(route).toEqual([
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 3, y: 0 },
      goal,
    ]);
    let from = start;
    for (const to of route!) {
      expect(grid.stepOK(from, to)).toBe(true);
      expect(Math.abs(from.x - to.x) + Math.abs(from.y - to.y)).toBe(1);
      from = to;
    }
  });

  it("approaches occupied furniture through a reachable adjacent tile", () => {
    const grid = fixture();
    const from = { x: 19, y: 4 };
    const route = findRoute(grid, from, sink);
    expect(route?.at(-1)).toEqual({ x: 20, y: 2 });
    expect(route).not.toContainEqual(sink);
  });

  it("rejects sealed regions and out-of-bounds destinations", () => {
    const grid = fixture({
      stepOK: (a, b) => a.x <= 4 === b.x <= 4,
    });
    expect(findRoute(grid, spawn, { x: 5, y: 3 })).toBeNull();
    expect(findRoute(grid, spawn, { x: 24, y: 2 })).toBeNull();
  });

  it("keeps an actor stationary after an unreachable goal search", () => {
    const grid = fixture({ stepOK: (a, b) => pointKey(a) === pointKey(b) });
    const { frames } = run(grid, "home");
    expect(
      frames(300).every((view) => pointKey(actor(view, "amma").pos) === "19,4"),
    ).toBe(true);
  });
});

describe("household routines and evidence", () => {
  it.each([
    ["home", ["amma"]],
    ["weekend", ["amma", "appa", "sibling"]],
    ["invasion", ["amma", "appa", "sibling", "chithi"]],
  ] as const)("creates the %s roster", (level, ids) => {
    expect(
      run(fixture(), level)
        .step(spawn, 0)
        .actors.map(({ id }) => id),
    ).toEqual(ids);
  });

  it("moves Amma predictably through fractional positions without entering the sink", () => {
    const play = () =>
      run(fixture(), "home")
        .frames(900)
        .map((view) => actor(view, "amma"));
    const samples = play();
    expect(samples).toEqual(play());
    expect(samples[0].pos).toEqual({ x: 19, y: 4 });
    expect(samples).toContainEqual(
      expect.objectContaining({ pos: { x: 20, y: 2 }, facingDeg: 270 }),
    );
    expect(samples).toContainEqual(
      expect.objectContaining({ pos: { x: 18, y: 4 }, facingDeg: 180 }),
    );
    expect(
      samples.some(
        ({ pos }) => !Number.isInteger(pos.x) || !Number.isInteger(pos.y),
      ),
    ).toBe(true);
    expect(
      samples.every(({ pos }) => pointKey(tileAt(pos)) !== pointKey(sink)),
    ).toBe(true);
    for (let i = 1; i < samples.length; i++) {
      const previous = samples[i - 1].pos;
      const current = samples[i].pos;
      expect(
        Math.hypot(current.x - previous.x, current.y - previous.y),
      ).toBeLessThanOrEqual(0.150001);
    }
  });

  it("provides a repeatable north-facing kitchen patrol gap and allows an unseen exit", () => {
    const grid = fixture({ roomAt: ({ y }) => (y >= 7 ? "Entry" : "Kitchen") });
    const { frames, step } = run(grid, "home");
    frames(300);
    const gap = actor(step({ x: 20, y: 6 }), "amma");
    expect(gap).toMatchObject({ pos: { x: 20, y: 2 }, facingDeg: 270 });
    const gate = grid.objects.gate!;
    expect(
      step(gate, balance.think, "idle", [{ type: "interact", target: "gate" }])
        .ending,
    ).toBe("The Ghost");
  });

  it("telegraphs Appa's turn and return before the public facing changes", () => {
    const { step, frames } = run();
    expect(actor(step(spawn, 0), "appa").facingDeg).toBe(0);
    const warning = frames(420).at(-1)!;
    expect(warning.alerts.at(-1)?.text).toMatch(/check the hall/);
    expect(actor(warning, "appa").facingDeg).toBe(0);
    expect(actor(frames(29).at(-1)!, "appa").facingDeg).toBe(0);
    expect(actor(frames(1)[0], "appa").facingDeg).toBe(90);
    const returning = frames(180).at(-1)!;
    expect(returning.alerts.at(-1)?.text).toMatch(/turn back to the TV/);
    expect(actor(returning, "appa").facingDeg).toBe(90);
    expect(actor(frames(30).at(-1)!, "appa").facingDeg).toBe(0);
  });

  it("investigates sight evidence for three seconds, then walks home", () => {
    const { step, frames } = run();
    const first = actor(step(evidence, balance.think, "run"), "appa");
    expect(first.state).toBe("investigate");
    expect(first.suspicion).toBeCloseTo(0.8);
    const lastInvestigation = actor(frames(179).at(-1)!, "appa");
    expect(lastInvestigation).toMatchObject({
      pos: evidence,
      state: "investigate",
    });
    const returning = actor(frames(1)[0], "appa");
    expect(returning.state).toBe("return");
    expect(returning.pos.x).toBeLessThan(evidence.x);
    expect(actor(frames(126).at(-1)!, "appa")).toMatchObject({
      pos: appaHome,
      state: "routine",
    });
  });

  it("takes the same path toward remembered evidence for two different hidden player positions", () => {
    const replay = (hidden: Point) => {
      const grid = fixture({
        blocked: (_a, b, kind) =>
          kind === "sight" && pointKey(b) !== pointKey(evidence),
      });
      const { step, frames } = run(grid);
      step(evidence, 0);
      step(evidence, balance.think, "run");
      step(hidden, balance.think, "run");
      return frames(160, hidden).map((view) => actor(view, "appa"));
    };
    const west = replay({ x: 9, y: 10 });
    expect(west).toEqual(replay({ x: 15, y: 12 }));
    expect(west.at(-1)?.pos).toEqual(evidence);
  });

  it("refreshes investigation only when new evidence is obtained", () => {
    const { step, frames } = run();
    step(evidence, balance.think, "run");
    frames(120);
    const newer = { x: 14, y: 10 };
    const refreshed = step(newer, balance.think, "run");
    expect(actor(refreshed, "appa").state).toBe("investigate");
    expect(actor(frames(174).at(-1)!, "appa").pos).toEqual(newer);
    expect(actor(frames(5).at(-1)!, "appa").state).toBe("investigate");
    expect(actor(frames(1)[0], "appa").state).toBe("return");
  });

  it("hears a clatter once through cover and applies wall attenuation", () => {
    const tumbler = { x: 6, y: 9 };
    const grid = fixture({
      objects: { tumbler },
      blocked: (_a, _b, kind) => kind === "sight",
    });
    const { step, frames } = run(grid);
    const heard = step(tumbler);
    expect(actor(heard, "appa")).toMatchObject({
      state: "investigate",
      suspicion: 25,
    });
    expect(heard.alerts).toContainEqual(
      expect.objectContaining({
        cue: "clatter",
        pos: tumbler,
        radius: 8,
        text: expect.stringMatching(/Appa heard/),
      }),
    );
    const latest = frames(60, tumbler).at(-1)!;
    expect(latest.alerts.filter(({ cue }) => cue === "clatter")).toHaveLength(
      1,
    );
    expect(actor(latest, "appa").suspicion).toBe(25);
    expect(actor(latest, "appa").pos.x).toBeLessThan(appaHome.x);

    const muffled = run(
      fixture({ objects: { tumbler }, blocked: () => true }),
    ).step(tumbler);
    expect(actor(muffled, "appa")).toMatchObject({
      state: "routine",
      suspicion: 0,
    });
  });

  it("investigates a footstep without adding suspicion", () => {
    const grid = fixture({
      spawn: { x: 10, y: 7 },
      blocked: (_a, _b, kind) => kind === "sight",
    });
    const { step } = run(grid);
    let view = step(grid.spawn, 0);
    for (let i = 1; i <= 20; i++)
      view = step({ x: 10, y: 7 + i * 0.05 }, balance.tick, "walk");
    expect(actor(view, "appa")).toMatchObject({
      state: "investigate",
      suspicion: 0,
    });
    expect(
      view.alerts.some(({ text }) => /Appa heard footsteps/.test(text)),
    ).toBe(true);
  });

  it("keeps the sibling out of hearing and suspicion", () => {
    const tumbler = { x: 11, y: 5 };
    const { step } = run(
      fixture({ objects: { tumbler }, blocked: () => true }),
    );
    const view = step(tumbler);
    expect(actor(view, "sibling")).toMatchObject({
      pos: { x: 11, y: 4 },
      suspicion: 0,
    });
    expect(view.suspicion).toBe(0);
  });

  it("supports an internal diversion goal and lets a clatter interrupt it", () => {
    const grid = fixture();
    const state = createState(weekend, spawn);
    const appa = state.family.find(({ actor }) => actor.id === "appa")!;
    const sibling = state.family.find(({ actor }) => actor.id === "sibling")!;
    const frame: Frame = {
      player: spawn,
      gait: "idle",
      dt: balance.think,
      actions: [],
    };
    appa.distraction = { goal: { x: 10, y: 9 }, until: 10 };
    sibling.distraction = { goal: { x: 11, y: 5 }, until: 2 };
    updateFamily(state, frame, grid);
    expect(appa.actor.state).toBe("distracted");
    expect(appa.actor.pos.y).toBeLessThan(appaHome.y);
    expect(sibling.actor.pos.y).toBeGreaterThan(4);
    hearSound(state, grid, "clatter", { x: 8, y: 10 }, balance.noise.clatter);
    updateFamily(state, frame, grid);
    expect(appa.distraction).toBeUndefined();
    expect(appa.actor.state).toBe("investigate");
    expect(sibling.actor.state).toBe("return");
    for (let tick = 0; tick < 14; tick++) updateFamily(state, frame, grid);
    expect(sibling.actor).toMatchObject({
      pos: { x: 11, y: 4 },
      suspicion: 0,
      state: "routine",
    });
    expect(state.view.cash).toBe(70);
  });

  it("marks a witnessed gate attempt as questioning and freezes on disposal", () => {
    const gate = { x: 14, y: 10 };
    const { step, sim } = run(fixture({ objects: { gate } }));
    const question = step(gate, 0, "idle", [
      { type: "interact", target: "gate" },
    ]);
    expect(actor(question, "appa")).toMatchObject({
      state: "question",
      suspicion: 20,
    });
    sim.dispose();
    expect(step(spawn, 5)).toBe(question);
  });

  it("freezes a moving household during dialogue and result and preserves a permission win", () => {
    const { step, frames } = run();
    const use = (
      target: "lunchbox" | "sink" | "amma" | "gate",
    ): Frame["actions"] => [{ type: "interact", target }];
    const view = frames(165).at(-1)!;
    const amma = actor(view, "amma");
    expect(amma.pos).not.toEqual({ x: 19, y: 4 });
    step({ x: 4, y: 3 }, 0, "idle", use("lunchbox"));
    step({ x: 22, y: 2 }, 0, "idle", use("sink"));
    const dialogue = step(
      { x: amma.pos.x, y: amma.pos.y + 1 },
      0,
      "idle",
      use("amma"),
    );
    expect(dialogue.phase).toBe("choice");
    expect(step(spawn, 8).actors).toEqual(dialogue.actors);
    const agreed = step(spawn, 0, "idle", [{ type: "choice", id: "promise" }]);
    expect(agreed.permission).toBe(true);
    const won = step({ x: 22, y: 13 }, 0, "idle", use("gate"));
    expect(won.ending).toBe("The Responsible Child");
    expect(step(spawn, 8)).toBe(won);
  });
});
