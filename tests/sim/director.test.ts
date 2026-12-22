import { describe, expect, it } from "vitest";
import { balance, weekend } from "../../src/shared/config";
import type { LegacyConfig as Config, Frame, Grid, Point } from "../../src/shared/types";
import { activeContract, applyBuyout } from "../../src/sim/contract";
import {
  applyDecision,
  cricketActive,
  directorObjective,
  legalEvents,
  localSelection,
  openDecision,
  processDirector,
} from "../../src/sim/director";
import { createSim } from "../../src/sim";
import { advanceWorld } from "../../src/sim/physical";
import { choose, interact, resolve } from "../../src/sim/rules";
import { createState } from "../../src/sim/state";
import { grid as apartment } from "../../src/world/grid";

const spawn = { x: 3, y: 3 };
const sibling = { x: 11, y: 4 };
const gate = { x: 22, y: 13 };
const grid: Grid = {
  spawn,
  objects: { gate, lunchbox: { x: 5, y: 3 }, sink: { x: 21, y: 2 } },
  stepOK: () => true,
  blocked: () => false,
  roomAt: () => "Bedroom",
};
const use = (
  target: "sibling" | "lunchbox" | "sink" | "amma" | "gate",
): Frame["actions"] => [{ type: "interact", target }];
const answer = (id: string): Frame["actions"] => [{ type: "choice", id }];
const frame = (
  dt: number,
  player = spawn,
  actions: Frame["actions"] = [],
  gait: Frame["gait"] = "idle",
): Frame => ({ dt, player, actions, gait });

function setup(config: Config = weekend, map: Grid = grid) {
  const state = createState(config, map.spawn);
  const advance = (
    dt: number,
    player = map.spawn,
    gait: Frame["gait"] = "idle",
  ) => advanceWorld(state, frame(dt, player, [], gait), map, "live");
  const positionAt = (seconds: number) => {
    state.elapsed = seconds;
    state.view.left = balance.seconds[state.settings.difficulty] - seconds;
    state.householdTick = Math.round(seconds / balance.think);
  };
  const hire = () => {
    interact(state, "sibling", frame(0, sibling), map);
    choose(state, { type: "choice", id: "hire" });
    expect(state.view.cash).toBe(40);
    return activeContract(state)!;
  };
  const pressure = (score: number) => {
    const appa = state.family.find((entry) => entry.actor.id === "appa")!;
    appa.actor.suspicion = score;
    appa.lastGainAt = state.elapsed;
    state.view.suspicion = score;
    return appa;
  };
  return { state, advance, positionAt, hire, pressure };
}

function publicHire(config: Config = weekend, map: Grid = grid) {
  const sim = createSim(config, map);
  expect(sim.step(frame(0, sibling, use("sibling"))).phase).toBe("choice");
  expect(sim.step(frame(0, sibling, answer("hire"))).cash).toBe(40);
  return sim;
}

describe("director scheduling and decision boundary", () => {
  it("excludes ordinary events before 15 seconds and enforces exact cooldown and budget", () => {
    const { state, advance, pressure, positionAt } = setup();
    advance(14.999);
    expect(state.director.applied).toEqual([]);
    expect(legalEvents(state, grid)).toEqual(["none"]);
    advance(0.001);
    expect(state.director.applied.map(({ id, at }) => [id, at])).toEqual([
      ["chore_reminder", 15],
    ]);
    positionAt(39.999);
    pressure(65);
    expect(legalEvents(state, grid)).toEqual(["none"]);
    advance(0.001);
    expect(state.director.applied.map(({ id, at }) => [id, at])).toEqual([
      ["chore_reminder", 15],
      ["cricket", 40],
    ]);
    positionAt(80);
    pressure(70);
    expect(legalEvents(state, grid)).toEqual(["none"]);
    processDirector(state, grid);
    expect(state.director.applied).toHaveLength(2);
  });

  it("keeps none available and consumes neither budget nor cooldown on none or rejection", () => {
    const { state, positionAt } = setup();
    positionAt(15);
    const first = openDecision(state, grid);
    expect(first.allowed).toContain("none");
    expect(applyDecision(state, grid, first, { event: "none" })).toBe(true);
    const second = openDecision(state, grid);
    expect(
      applyDecision(state, grid, second, { event: "relative_visit" }),
    ).toBe(false);
    expect(state.director.applied).toEqual([]);
    expect(state.director.decisions.map(({ result }) => result)).toEqual([
      "none",
      "rejected",
    ]);
    expect(localSelection(state, openDecision(state, grid))).toBe(
      "chore_reminder",
    );
  });

  it("revalidates the shortlist, decision identity, event and optional flavour", () => {
    const { state, positionAt } = setup();
    positionAt(15);
    const stale = openDecision(state, grid);
    const current = openDecision(state, grid);
    expect(applyDecision(state, grid, stale, { event: "chore_reminder" })).toBe(
      false,
    );
    expect(
      applyDecision(state, grid, current, {
        event: "chore_reminder",
        line: "a".repeat(91),
      }),
    ).toBe(false);
    const washed = openDecision(state, grid);
    state.view.items.push("washed");
    expect(
      applyDecision(state, grid, washed, { event: "chore_reminder" }),
    ).toBe(false);
    state.view.items.pop();
    const expired = openDecision(state, grid);
    positionAt(16.6);
    expect(
      applyDecision(state, grid, expired, { event: "chore_reminder" }),
    ).toBe(false);
    expect(state.director.applied).toHaveLength(0);
    const valid = openDecision(state, grid);
    expect(
      applyDecision(state, grid, valid, {
        event: "chore_reminder",
        line: "A clean lunchbox is a good alibi.",
      }),
    ).toBe(true);
    expect(state.view.alerts.at(-1)?.text).toMatch(/good alibi/);
    expect(applyDecision(state, grid, valid, { event: "chore_reminder" })).toBe(
      false,
    );
  });

  it("does not apply a director event on the authoritative exit or timeout frame", () => {
    const sim = createSim(weekend, grid);
    sim.step(frame(14.99));
    const won = sim.step(frame(0.01, gate, use("gate")));
    expect(won.ending).toBe("The Ghost");
    expect(won.alerts.every(({ text }) => !text.includes("reminds"))).toBe(
      true,
    );
    expect(sim.step(frame(80))).toBe(won);
    const { state, positionAt, pressure } = setup({
      ...weekend,
      difficulty: "hard",
    });
    positionAt(135);
    state.view.left = 0;
    pressure(70);
    processDirector(state, grid);
    resolve(state, false);
    expect(state.view.ending).toBe("Too Late");
    expect(state.director.applied).toHaveLength(0);
  });

  it("bounds diagnostics when nothing applies and resets on replay or disposal", () => {
    const { state, advance } = setup({ ...weekend, level: "home" });
    state.view.items.push("washed");
    advance(60);
    expect(state.director.applied).toHaveLength(0);
    expect(state.director.sequence).toBeGreaterThan(12);
    expect(state.director.decisions).toHaveLength(12);
    expect(state.director.samples.length).toBeLessThanOrEqual(80);
    const sim = publicHire({ ...weekend, demo: true });
    sim.step(frame(1));
    sim.dispose();
    expect(sim.step(frame(3)).actors.some(({ id }) => id === "chithi")).toBe(
      false,
    );
    expect(setup().state.director.applied).toHaveLength(0);
  });
});

describe("chore reminder and cricket", () => {
  it("requires a pending chore after twelve idle seconds and highlights it for five seconds", () => {
    const { state, positionAt, advance } = setup();
    positionAt(15);
    state.director.idleSince = 3.001;
    expect(legalEvents(state, grid)).not.toContain("chore_reminder");
    state.director.idleSince = 3;
    expect(legalEvents(state, grid)).toContain("chore_reminder");
    processDirector(state, grid);
    expect(directorObjective(state)).toMatch(/Pick up the lunchbox/);
    interact(state, "lunchbox", frame(0, { x: 5, y: 3 }), grid);
    expect(directorObjective(state)).toMatch(/Wash the lunchbox/);
    advance(4.999);
    expect(directorObjective(state)).toMatch(/reminder/);
    advance(0.001);
    expect(directorObjective(state)).toBe("Wash at the sink or sneak out");
    expect(state.view).toMatchObject({ cash: 70, trust: 40, suspicion: 0 });
    advance(30);
    expect(
      state.director.applied.filter(({ id }) => id === "chore_reminder"),
    ).toHaveLength(1);
    expect(state.view.items).not.toContain("washed");
  });

  it("pauses event schedules while the permission dialogue remains open", () => {
    const sim = createSim(weekend, grid);
    sim.step(frame(14));
    sim.step(frame(0, { x: 5, y: 3 }, use("lunchbox")));
    sim.step(frame(0, { x: 21, y: 2 }, use("sink")));
    const dialogue = sim.step(frame(0, { x: 19, y: 5 }, use("amma")));
    expect(dialogue.phase).toBe("choice");
    expect(sim.step(frame(30))).toEqual(dialogue);
    expect(sim.step(frame(30, spawn, answer("promise"))).left).toBe(166);
    expect(
      sim.step(frame(1)).alerts.some(({ text }) => text.includes("reminds")),
    ).toBe(false);
  });

  it("uses high pressure or difficult recovery, with Appa present and available", () => {
    const { state, positionAt, pressure } = setup();
    positionAt(15);
    const appa = pressure(60);
    expect(legalEvents(state, grid)).not.toContain("cricket");
    pressure(60.01);
    expect(legalEvents(state, grid)).toContain("cricket");
    pressure(40);
    state.director.samples.push({ at: 8, gait: "run", pressure: 28 });
    expect(legalEvents(state, grid)).toContain("cricket");
    appa.mode = "question";
    expect(legalEvents(state, grid)).not.toContain("cricket");
    const home = setup({ ...weekend, level: "home" });
    home.positionAt(15);
    home.state.view.suspicion = 90;
    expect(legalEvents(home.state, grid)).not.toContain("cricket");
  });

  it("holds attention for eight gameplay seconds without changing or extending the paid diversion", () => {
    const { state, positionAt, pressure, hire, advance } = setup();
    positionAt(15);
    const appa = pressure(70);
    hire();
    const contract = state.siblingContract;
    processDirector(state, grid);
    expect(state.director.applied[0]?.id).toBe("cricket");
    expect(appa.actor.facingDeg).toBe(0);
    expect(state.director.cricketUntil).toBe(23);
    expect(state.siblingContract).toBe(contract);
    state.view.phase = "choice";
    advance(50);
    expect(state.elapsed).toBe(15);
    expect(cricketActive(state)).toBe(true);
    state.view.phase = "playing";
    advance(7.999);
    expect(cricketActive(state)).toBe(true);
    advance(0.001);
    expect(cricketActive(state)).toBe(false);
    expect(appa.actor.facingDeg).toBeCloseTo(296.565);
    expect(state.siblingContract).toBe(contract);
    advance(2);
    expect(state.siblingContract.status).toBe("expired");
    expect(appa.actor.facingDeg).toBe(0);
  });

  it("preserves Appa's evidence and suspicion when a legitimate sighting interrupts cricket", () => {
    const { state, positionAt, pressure, advance } = setup();
    positionAt(15);
    const appa = pressure(63);
    processDirector(state, grid);
    advance(0.1, { x: 12, y: 10 }, "run");
    expect(appa.actor).toMatchObject({ state: "investigate", suspicion: 63.8 });
    expect(appa.observation).toMatchObject({
      source: "sight",
      pos: { x: 12, y: 10 },
    });
    expect(cricketActive(state)).toBe(true);
  });

  it("uses context and event history when choosing between overlapping events", () => {
    const { state, positionAt, pressure, hire } = setup();
    positionAt(15);
    hire();
    expect(localSelection(state, openDecision(state, grid))).toBe(
      "relative_visit",
    );
    pressure(75);
    expect(localSelection(state, openDecision(state, grid))).toBe("cricket");
    const first = openDecision(state, grid);
    expect(applyDecision(state, grid, first, { event: "cricket" })).toBe(true);
    positionAt(40);
    pressure(61);
    state.view.items.push("lunchbox");
    const second = openDecision(state, grid);
    expect(second.allowed).toContain("cricket");
    expect(localSelection(state, second)).toBe("chore_reminder");
    state.director.applied.length = 0;
    expect(localSelection(state, openDecision(state, grid))).toBe("cricket");
  });
});

describe("visits and the demo", () => {
  it("does not bypass cooldown for a late demo contract", () => {
    const game = setup({ ...weekend, demo: true });
    game.advance(15);
    expect(game.state.director.applied[0]?.id).toBe("chore_reminder");
    game.hire();
    game.advance(2.5);
    expect(game.state.view.actors.some(({ id }) => id === "chithi")).toBe(
      false,
    );
    game.advance(7.5);
    expect(game.state.siblingContract.status).toBe("expired");
    expect(game.state.director.applied).toHaveLength(1);
  });

  it("holds the exact demo deadline across dialogue and waits out the remaining delay", () => {
    const sim = publicHire({ ...weekend, demo: true });
    sim.step(frame(1, sibling));
    sim.step(frame(0, { x: 5, y: 3 }, use("lunchbox")));
    sim.step(frame(0, { x: 21, y: 2 }, use("sink")));
    const dialogue = sim.step(frame(0, { x: 19, y: 5 }, use("amma")));
    expect(dialogue.phase).toBe("choice");
    expect(sim.step(frame(10))).toEqual(dialogue);
    sim.step(frame(0, spawn, answer("promise")));
    expect(
      sim.step(frame(0.999)).actors.some(({ id }) => id === "chithi"),
    ).toBe(false);
    expect(
      sim.step(frame(0.001)).actors.some(({ id }) => id === "chithi"),
    ).toBe(true);
  });

  it("requires a live contract, enough runway, a legal entry and the Weekend roster", () => {
    const { state, positionAt, hire } = setup();
    positionAt(15);
    expect(legalEvents(state, grid)).not.toContain("relative_visit");
    hire();
    expect(legalEvents(state, grid)).toContain("relative_visit");
    expect(legalEvents(state, { ...grid, stepOK: () => false })).not.toContain(
      "relative_visit",
    );
    positionAt(23.1);
    expect(legalEvents(state, grid)).not.toContain("relative_visit");
    const late = setup();
    late.positionAt(169);
    late.hire();
    expect(legalEvents(late.state, grid)).not.toContain("relative_visit");
    const invasion = setup({ ...weekend, level: "invasion" });
    invasion.positionAt(15);
    invasion.hire();
    expect(legalEvents(invasion.state, grid)).not.toContain("relative_visit");
    const home = setup({ ...weekend, level: "home" });
    home.positionAt(15);
    expect(legalEvents(home.state, grid)).not.toContain("relative_visit");
  });

  it("uses an ordinary adaptive visit for a live contract at a legal window", () => {
    const game = setup();
    game.positionAt(15);
    game.hire();
    processDirector(game.state, grid);
    expect(game.state.director.applied[0]?.id).toBe("relative_visit");
    expect(
      game.state.view.actors.filter(({ id }) => id === "chithi"),
    ).toHaveLength(1);
    expect(game.state.view.alerts.some(({ cue }) => cue === "betrayal")).toBe(
      false,
    );
    game.advance(2.5);
    expect(game.state.siblingContract.status).toBe("betrayed");
    expect(game.state.director.applied).toHaveLength(1);
  });

  it("does not force an early visit in ordinary mode and reproduces the demo on P1's grid", () => {
    const ordinary = publicHire(weekend, apartment).step(frame(3, sibling));
    expect(ordinary.actors.some(({ id }) => id === "chithi")).toBe(false);
    const replay = () => {
      const demo = publicHire({ ...weekend, demo: true }, apartment);
      const early = demo.step(frame(1.999, sibling));
      expect(early.actors.some(({ id }) => id === "chithi")).toBe(false);
      const arrived = demo.step(frame(0.001, sibling));
      expect(arrived.actors.filter(({ id }) => id === "chithi")).toHaveLength(
        1,
      );
      expect(arrived.alerts.some(({ cue }) => cue === "betrayal")).toBe(false);
      const betrayed = demo.step(frame(0.5, sibling));
      expect(betrayed).toMatchObject({ cash: 40, suspicion: 0, peak: 0 });
      expect(betrayed.alerts.filter(({ cue }) => cue === "betrayal")).toEqual([
        expect.objectContaining({ text: expect.stringMatching(/₹100/) }),
      ]);
      return betrayed;
    };
    expect(replay()).toEqual(replay());
  });

  it("never fabricates a buyout through an obstructed encounter and rejects an expired ticket", () => {
    const obstructed = {
      ...grid,
      blocked: (from: Point, _to: Point, kind: "sight" | "sound") =>
        kind === "sight" && from.x === 12 && from.y === 6,
    };
    const game = setup({ ...weekend, demo: true }, obstructed);
    const ticket = game.hire();
    game.advance(2);
    expect(game.state.director.applied[0]?.id).toBe("relative_visit");
    expect(game.state.director.encounter).toBeUndefined();
    game.advance(8);
    expect(game.state.siblingContract.status).toBe("expired");
    expect(applyBuyout(game.state, grid, ticket)).toBe(false);
    expect(game.state.view.alerts.some(({ cue }) => cue === "betrayal")).toBe(
      false,
    );
    expect(game.state.view.cash).toBe(40);
  });

  it("supports a direct Invasion encounter without a duplicate or budget charge", () => {
    const game = setup({ ...weekend, level: "invasion" });
    game.hire();
    game.advance(2.5);
    expect(game.state.siblingContract.status).toBe("betrayed");
    expect(
      game.state.view.actors.filter(({ id }) => id === "chithi"),
    ).toHaveLength(1);
    expect(game.state.director.applied).toEqual([]);
    expect(game.state.view.cash).toBe(40);
  });

  it("preserves both exit outcomes after a legitimate visit and buyout", () => {
    for (const permission of [false, true]) {
      const sim = publicHire({ ...weekend, demo: true });
      const betrayed = sim.step(frame(2.5));
      expect(betrayed.alerts.some(({ cue }) => cue === "betrayal")).toBe(true);
      if (permission) {
        sim.step(frame(0, { x: 5, y: 3 }, use("lunchbox")));
        sim.step(frame(0, { x: 21, y: 2 }, use("sink")));
        sim.step(frame(0, { x: 19, y: 5 }, use("amma")));
        sim.step(frame(0, spawn, answer("promise")));
      }
      expect(sim.step(frame(0, gate, use("gate")))).toMatchObject({
        ending: permission ? "The Responsible Child" : "The Ghost",
        cash: 40,
      });
    }
  });
});
