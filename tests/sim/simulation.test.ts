import { describe, expect, it } from "vitest";
import { balance, weekend } from "../../src/shared/config";
import type {
  Config,
  Frame,
  Grid,
  Point,
  Target,
} from "../../src/shared/types";
import { createSim } from "../../src/sim";
import { createRandom } from "../../src/sim/director";

const source = { x: 3, y: 3 };
const watchedGate = { x: 14, y: 10 };
const unseenGate = { x: 22, y: 13 };
const byAmma = { x: 19, y: 5 };
const objects: Grid["objects"] = {
  slippers: { x: 2, y: 5 },
  lunchbox: { x: 5, y: 3 },
  sink: { x: 21, y: 2 },
  gate: unseenGate,
};
const interact = (target: Target): Frame["actions"] => [
  { type: "interact", target },
];
const choice = (id: string): Frame["actions"] => [{ type: "choice", id }];

function setup(config: Config = weekend, overrides: Partial<Grid> = {}) {
  const grid: Grid = {
    spawn: source,
    objects,
    stepOK: () => true,
    blocked: () => false,
    roomAt: () => "Hall",
    ...overrides,
  };
  const sim = createSim(config, grid);
  return {
    sim,
    step(
      player = source,
      actions: Frame["actions"] = [],
      dt = 0,
      gait: Frame["gait"] = "idle",
    ) {
      return sim.step({ player, actions, dt, gait });
    },
  };
}

type Harness = ReturnType<typeof setup>;

function wash({ step }: Harness) {
  step({ x: 4, y: 3 }, interact("lunchbox"));
  return step({ x: 21, y: 3 }, interact("sink"));
}

function requestPermission(harness: Harness) {
  wash(harness);
  return harness.step(byAmma, interact("amma"));
}

describe("offline simulation lifecycle", () => {
  it("initializes a Medium Weekend and all public fields", () => {
    expect(setup().step()).toMatchObject({
      runId: weekend.runId,
      phase: "playing",
      left: 180,
      cash: 70,
      trust: 40,
      suspicion: 0,
      peak: 0,
      permission: false,
      items: ["college_id", "biscuits"],
      actors: [
        { id: "amma", pos: { x: 19, y: 4 }, suspicion: 0 },
        { id: "appa", pos: { x: 10, y: 10 }, suspicion: 0 },
        { id: "sibling", pos: { x: 11, y: 4 }, suspicion: 0 },
      ],
      objective: "Reach the gate by 5:45 PM",
      prompt: "",
      choices: [],
      alerts: [],
      ending: null,
      tip: "",
    });
  });

  it.each(["easy", "medium", "hard"] as const)(
    "uses the %s duration and suspicion gain",
    (difficulty) => {
      const { step } = setup({ ...weekend, difficulty });
      expect(step().left).toBe(balance.seconds[difficulty]);
      const next = step({ x: 12, y: 10 }, [], balance.think, "run");
      expect(next.suspicion).toBeCloseTo(0.8 * balance.gain[difficulty]);
    },
  );

  it("applies the difficulty-specific sight range", () => {
    const player = { x: 14.5, y: 10 };
    expect(
      setup({ ...weekend, difficulty: "easy" }).step(player, [], 0.1, "run")
        .suspicion,
    ).toBe(0);
    expect(setup().step(player, [], 0.1, "run").suspicion).toBeCloseTo(0.8);
  });

  it("copies configuration at construction", () => {
    const config: Config = { ...weekend, runId: "original" };
    const { step } = setup(config);
    config.runId = "mutated";
    config.difficulty = "hard";
    expect(step({ x: 12, y: 10 }, [], 0.1, "run")).toMatchObject({
      runId: "original",
      left: 179.9,
      suspicion: 0.8,
    });
  });

  it("deep-freezes snapshots and detaches them from later steps", () => {
    const { step } = setup();
    const before = step({ x: 4, y: 3 }, interact("lunchbox"));
    expect(() => before.items.push("washed")).toThrow(TypeError);
    expect(() => {
      before.actors[0].pos.x = 99;
    }).toThrow(TypeError);
    expect(() => {
      before.alerts[0].text = "changed";
    }).toThrow(TypeError);
    const after = step({ x: 21, y: 3 }, interact("sink"), balance.tick);
    expect(after.items).toContain("washed");
    expect(before.items).toContain("lunchbox");
    expect(before.left).toBe(180);
  });

  it("advances the clock each frame and thinks once per six world frames", () => {
    const { step } = setup();
    const player = { x: 12, y: 10 };
    for (let tick = 0; tick < 5; tick++) {
      expect(step(player, [], balance.tick, "run").suspicion).toBe(0);
    }
    const view = step(player, [], balance.tick, "run");
    expect(view.left).toBeCloseTo(179.9);
    expect(view.suspicion).toBeCloseTo(0.8);
  });

  it("replays identical input and initializes repeatable random streams", () => {
    const replay = () => {
      const harness = setup();
      return [
        requestPermission(harness),
        harness.step(byAmma, choice("promise")),
        harness.step(unseenGate, interact("gate"), balance.tick),
      ];
    };
    expect(replay()).toEqual(replay());
    const first = createRandom(42);
    const second = createRandom(42);
    const different = createRandom(43);
    expect(Array.from({ length: 4 }, first)).toEqual(
      Array.from({ length: 4 }, second),
    );
    expect(createRandom(42)()).not.toBe(different());
  });

  it("disposes idempotently and leaves the last snapshot available", () => {
    const { sim, step } = setup();
    const view = step(source, [], balance.tick);
    sim.dispose();
    sim.dispose();
    expect(step(unseenGate, interact("gate"), 999)).toBe(view);
  });
});

describe("interactions and outcomes", () => {
  it("rejects missing targets, out-of-range actions, and obstructed reach", () => {
    const { step } = setup(weekend, { blocked: () => true });
    expect(step(source, interact("mixer")).tip).toMatch(/unavailable/);
    expect(step(source, interact("lunchbox")).tip).toMatch(/closer/);
    expect(step({ x: 4, y: 3 }, interact("lunchbox")).tip).toMatch(/blocks/);
    expect(step().items).toEqual(["college_id", "biscuits"]);
  });

  it("validates the nearest usable target", () => {
    const { step } = setup(weekend, {
      objects: { lunchbox: { x: 4, y: 3 }, gate: source },
    });
    expect(step(source, interact("lunchbox")).tip).toMatch(/select/);
  });

  it("picks up each item once and equips slippers for quieter steps", () => {
    const { step } = setup();
    const bySlippers = { x: 2, y: 4 };
    step(bySlippers, interact("slippers"));
    expect(
      step(bySlippers, interact("slippers")).items.filter(
        (id) => id === "slippers",
      ),
    ).toHaveLength(1);
    step({ x: 4, y: 3 }, interact("lunchbox"));
    expect(
      step({ x: 4, y: 3 }, interact("lunchbox")).items.filter(
        (id) => id === "lunchbox",
      ),
    ).toHaveLength(1);
    let view = step({ x: 4, y: 3 });
    for (let index = 1; index <= 20; index++) {
      view = step({ x: 4 + index * 0.05, y: 3 }, [], balance.tick, "walk");
    }
    expect(view.alerts.at(-1)).toMatchObject({ cue: "step", radius: 1 });
  });

  it("washes once, reduces suspicion, preserves peak, and prevents re-pickup", () => {
    const harness = setup();
    harness.step({ x: 12, y: 10 }, [], 2, "run");
    const washed = wash(harness);
    expect(washed).toMatchObject({
      trust: 60,
      cash: 70,
      items: ["college_id", "biscuits", "washed"],
    });
    expect(washed.suspicion).toBeCloseTo(1);
    expect(washed.peak).toBeCloseTo(16);
    expect(harness.step({ x: 21, y: 3 }, interact("sink")).trust).toBe(60);
    expect(
      harness.step({ x: 4, y: 3 }, interact("lunchbox")).items,
    ).not.toContain("lunchbox");
  });

  it("denies permission before the chore and recovers after washing", () => {
    const harness = setup();
    expect(harness.step(byAmma, interact("amma"))).toMatchObject({
      phase: "playing",
      permission: false,
      trust: 40,
      tip: expect.stringMatching(/wash/),
    });
    expect(requestPermission(harness).phase).toBe("choice");
  });

  it("freezes dialogue, rejects invalid choices, then accepts cancel and promise at dt 0", () => {
    const harness = setup();
    const opened = requestPermission(harness);
    const invalid = harness.step(byAmma, choice("hire"), 1);
    expect(invalid).toMatchObject({
      phase: "choice",
      cash: 70,
      left: opened.left,
    });
    expect(harness.step(byAmma, choice("cancel"))).toMatchObject({
      phase: "playing",
      permission: false,
      cash: 70,
      left: opened.left,
      choices: [],
    });
    harness.step(byAmma, interact("amma"));
    expect(harness.step(byAmma, choice("promise"))).toMatchObject({
      phase: "playing",
      permission: true,
      cash: 70,
      left: opened.left,
    });
  });

  it("wins cleanly through an unseen gate and freezes the result", () => {
    const { step } = setup();
    const won = step(unseenGate, interact("gate"), balance.tick);
    expect(won).toMatchObject({
      phase: "result",
      ending: "The Ghost",
      cash: 70,
    });
    expect(step(source, interact("lunchbox"), 180)).toBe(won);
  });

  it("charges a watched attempt once, then allows a recovered stealth win", () => {
    let obscured = false;
    const { step } = setup(weekend, {
      objects: { gate: watchedGate },
      blocked: (from) => obscured && from.x === 10 && from.y === 10,
    });
    const caughtAtGate = step(watchedGate, [
      ...interact("gate"),
      ...interact("gate"),
    ]);
    expect(caughtAtGate).toMatchObject({
      phase: "playing",
      suspicion: 20,
      ending: null,
    });
    const lastId = caughtAtGate.alerts.at(-1)?.id ?? 0;
    obscured = true;
    const won = step(watchedGate, interact("gate"));
    expect(won.ending).toBe("The Great Escape");
    expect(won.alerts.at(-1)?.id).toBeGreaterThan(lastId);
  });

  it("wins in view with permission", () => {
    const harness = setup(weekend, {
      objects: { ...objects, gate: watchedGate },
    });
    requestPermission(harness);
    harness.step(byAmma, choice("promise"));
    expect(harness.step(watchedGate, interact("gate"))).toMatchObject({
      phase: "result",
      ending: "The Responsible Child",
      suspicion: 0,
    });
  });

  it("prioritizes timeout over an otherwise eligible exit", () => {
    expect(setup().step(unseenGate, interact("gate"), 180)).toMatchObject({
      left: 0,
      ending: "Too Late",
    });
  });

  it("prioritizes Family Meeting over timeout on a simultaneous tick", () => {
    const { step } = setup(weekend, { objects: { gate: watchedGate } });
    step(source, [], 180 - balance.tick);
    for (let attempt = 0; attempt < 4; attempt++)
      step(watchedGate, interact("gate"));
    const result = step(watchedGate, interact("gate"), balance.tick);
    expect(result).toMatchObject({
      suspicion: 100,
      left: 0,
      ending: "The Prisoner",
    });
    expect(result.alerts.filter(({ cue }) => cue === "loss")).toHaveLength(1);
  });
});
