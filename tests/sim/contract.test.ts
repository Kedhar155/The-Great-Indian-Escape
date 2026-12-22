import { describe, expect, it } from "vitest";
import { balance, weekend } from "../../src/shared/config";
import type {
  LegacyConfig as Config,
  Frame,
  Grid,
  Point,
  Target,
  View,
} from "../../src/shared/types";
import {
  activeContract,
  applyBuyout,
  canBuyOut,
  canIntroduceChithi,
  introduceChithi,
} from "../../src/sim/contract";
import { createSim } from "../../src/sim";
import { samePoint, tileAt } from "../../src/sim/navigation";
import { advanceWorld } from "../../src/sim/physical";
import { choose, interact, resolve } from "../../src/sim/rules";
import { createState } from "../../src/sim/state";
import { grid as apartment } from "../../src/world/grid";

const siblingHome = { x: 11, y: 4 };
const appaHome = { x: 10, y: 10 };
const guestOpening = { x: 12, y: 6 };
const tumbler = { x: 6, y: 9 };
const gate = { x: 22, y: 13 };
const byAmma = { x: 19, y: 5 };
const grid: Grid = {
  spawn: { x: 3, y: 3 },
  objects: { lunchbox: { x: 5, y: 3 }, sink: { x: 21, y: 2 }, tumbler, gate },
  blocked: () => false,
  stepOK: () => true,
  roomAt: () => "Bedroom",
};
const frame = (
  player: Point,
  dt = 0,
  actions: Frame["actions"] = [],
  gait: Frame["gait"] = "idle",
): Frame => ({ player, dt, gait, actions });
const use = (target: Target): Frame["actions"] => [
  { type: "interact", target },
];
const choice = (id: string): Frame["actions"] => [{ type: "choice", id }];
const npc = (view: View, id: string) =>
  view.actors.find((actor) => actor.id === id)!;

function fixture(config: Config = weekend, map: Grid = grid) {
  const sim = createSim(config, map);
  const open = (dt = 0) => sim.step(frame(siblingHome, dt, use("sibling")));
  const select = (id: string, dt = 0) =>
    sim.step(frame(siblingHome, dt, choice(id)));
  return { sim, open, select };
}

function internal(config: Config = weekend, map: Grid = grid) {
  const state = createState(config, map.spawn);
  const wait = (dt: number) => advanceWorld(state, frame(map.spawn, dt), map);
  const open = () => interact(state, "sibling", frame(siblingHome), map);
  const hire = () => {
    open();
    choose(state, { type: "choice", id: "hire" });
    const ticket = activeContract(state);
    expect(ticket).toBeDefined();
    return ticket!;
  };
  return { state, wait, open, hire };
}

describe("sibling negotiation", () => {
  it("quotes ₹50 and offers ₹30 without charging or advancing the dialogue frame", () => {
    const { open } = fixture();
    const view = open(0.5);
    expect(view).toMatchObject({
      phase: "choice",
      cash: 70,
      left: 180,
      prompt: expect.stringMatching(/₹50/),
    });
    expect(view.choices).toEqual([
      { id: "hire", label: "Counter with ₹30" },
      { id: "decline", label: "Keep my money" },
      { id: "cancel", label: "Cancel" },
    ]);
  });

  it("declines, cancels and reopens without payment", () => {
    const { open, select } = fixture();
    open();
    expect(select("decline")).toMatchObject({
      cash: 70,
      phase: "playing",
      left: 180,
    });
    expect(open().phase).toBe("choice");
    expect(select("cancel")).toMatchObject({ cash: 70, phase: "playing" });
    expect(open().phase).toBe("choice");
  });

  it("rejects unoffered and stale choices, and hires exactly once at dt 0", () => {
    const { open, select, sim } = fixture();
    expect(select("hire").cash).toBe(70);
    open();
    expect(select("promise", 1)).toMatchObject({
      phase: "choice",
      cash: 70,
      left: 180,
    });
    const paid = sim.step(
      frame(siblingHome, 0, [...choice("hire"), ...choice("hire")]),
    );
    expect(paid).toMatchObject({
      cash: 40,
      phase: "playing",
      left: 180,
      choices: [],
    });
    expect(paid.alerts.at(-1)).toMatchObject({
      cue: "deal",
      text: expect.stringMatching(/10 seconds/),
    });
    expect(select("hire").cash).toBe(40);
    expect(open()).toMatchObject({
      phase: "playing",
      cash: 40,
      tip: expect.stringMatching(/One diversion/),
    });
  });

  it("keeps the offer open and explains insufficient funds without overdrawing", () => {
    const { state, open } = internal();
    state.view.cash = 29;
    open();
    choose(state, { type: "choice", id: "hire" });
    expect(state.view).toMatchObject({
      phase: "choice",
      cash: 29,
      tip: expect.stringMatching(/need ₹30/),
    });
    expect(state.siblingContract.status).toBe("available");
    choose(state, { type: "choice", id: "decline" });
    expect(state.view).toMatchObject({ phase: "playing", cash: 29 });
  });

  it("requires proximity and clear reach", () => {
    const { sim } = fixture();
    expect(sim.step(frame(grid.spawn, 0, use("sibling"))).tip).toMatch(
      /closer/,
    );
    const blocked = fixture(weekend, { ...grid, blocked: () => true });
    expect(blocked.open().tip).toMatch(/blocks/);
  });

  it("excludes sibling and guest visits from Home Alone-ish", () => {
    const { open, select } = fixture({ ...weekend, level: "home" });
    expect(open()).toMatchObject({
      phase: "playing",
      cash: 70,
      tip: expect.stringMatching(/unavailable/),
    });
    expect(select("hire").actors.map(({ id }) => id)).toEqual(["amma"]);
    const home = internal({ ...weekend, level: "home" });
    const otherRun = internal().hire();
    expect(activeContract(home.state)).toBeUndefined();
    expect(introduceChithi(home.state, grid, otherRun)).toBe(false);
    expect(applyBuyout(home.state, grid, otherRun)).toBe(false);
  });
});

describe("paid diversion", () => {
  it("records a ten-second purchase from a nonzero simulation timestamp", () => {
    const { state, wait, hire } = internal();
    wait(1.25);
    const ticket = hire();
    expect(ticket.purchasedAt).toBe(1.25);
    expect(state.siblingContract).toMatchObject({
      status: "active",
      ticket,
      price: 30,
      expiresAt: 11.25,
    });
    expect(npc(state.view, "appa")).toMatchObject({
      state: "distracted",
      pos: appaHome,
    });
    expect(npc(state.view, "appa").facingDeg).toBeCloseTo(296.565);
    wait(9.99);
    expect(activeContract(state)).toBe(ticket);
    wait(0.01);
    expect(state.siblingContract).toMatchObject({
      status: "expired",
      endedAt: 11.25,
    });
    expect(activeContract(state)).toBeUndefined();
    wait(2);
    expect(npc(state.view, "appa")).toMatchObject({
      state: "routine",
      facingDeg: 0,
    });
    expect(
      state.view.alerts.filter(({ text }) => text.includes("Diversion over")),
    ).toHaveLength(1);
    expect(state.view.cash).toBe(40);
  });

  it("routes the sibling around obstacles on legal segments and keeps Appa at the TV", () => {
    const blockedTile = { x: 12, y: 4 };
    const map: Grid = {
      ...grid,
      stepOK: (from, to) =>
        ![from, to].some((p) => samePoint(tileAt(p), blockedTile)),
    };
    const { open, select, sim } = fixture(weekend, map);
    open();
    select("hire");
    let previous = siblingHome;
    for (let tick = 0; tick < 30; tick++) {
      const view = sim.step(frame(grid.spawn, balance.think));
      const current = npc(view, "sibling").pos;
      expect(map.stepOK(previous, current)).toBe(true);
      expect(
        Math.hypot(current.x - previous.x, current.y - previous.y),
      ).toBeLessThanOrEqual(0.150001);
      expect(npc(view, "appa").pos).toEqual(appaHome);
      previous = current;
    }
    expect(previous).toEqual({ x: 12, y: 5 });
  });

  it("keeps the sibling's diversion route legal on P1's actual map", () => {
    const { open, select, sim } = fixture(weekend, apartment);
    open();
    select("hire");
    let previous = siblingHome;
    for (let tick = 0; tick < 25; tick++) {
      const next = npc(sim.step(frame(siblingHome, 0.1)), "sibling").pos;
      expect(apartment.stepOK(previous, next)).toBe(true);
      previous = next;
    }
    expect(previous).toEqual({ x: 12, y: 5 });
  });

  it("freezes the paid timer for an unrelated permission dialogue", () => {
    const { open, select, sim } = fixture();
    open();
    select("hire");
    sim.step(frame(grid.spawn, 1));
    sim.step(frame({ x: 5, y: 3 }, 0, use("lunchbox")));
    sim.step(frame({ x: 21, y: 2 }, 0, use("sink")));
    const dialogue = sim.step(frame(byAmma, 1, use("amma")));
    expect(dialogue.phase).toBe("choice");
    expect(sim.step(frame(byAmma, 30))).toEqual(dialogue);
    const resumed = sim.step(frame(byAmma, 5, choice("promise")));
    expect(resumed.left).toBe(179);
    expect(npc(resumed, "appa").state).toBe("distracted");
    expect(sim.step(frame(byAmma, 9)).alerts.at(-1)?.text).toMatch(
      /Diversion over/,
    );
  });

  it("interrupts only if Appa hears the clatter, with no second charge", () => {
    const { state, hire } = internal();
    hire();
    advanceWorld(state, frame(tumbler, 0.1), grid);
    expect(state.siblingContract).toMatchObject({
      status: "interrupted",
      reason: expect.stringMatching(/tumbler/),
    });
    expect(npc(state.view, "appa")).toMatchObject({
      state: "investigate",
      suspicion: 25,
    });
    expect(state.view.cash).toBe(40);

    const distantCup = { x: 2, y: 9 };
    const muffled = {
      ...grid,
      objects: { tumbler: distantCup },
      blocked: (_a: Point, _b: Point, kind: "sight" | "sound") =>
        kind === "sound",
    };
    const second = internal(weekend, muffled);
    const ticket = second.hire();
    advanceWorld(second.state, frame(distantCup, 0.1), muffled);
    expect(activeContract(second.state)).toBe(ticket);
    expect(npc(second.state.view, "appa").suspicion).toBe(0);
  });

  it("keeps Appa's actual perception and memory while he is distracted", () => {
    const { state, hire } = internal();
    hire();
    const seen = { x: 11, y: 8 };
    advanceWorld(state, frame(seen, 0.1, [], "run"), grid);
    const appa = state.family.find(({ actor }) => actor.id === "appa")!;
    expect(appa.actor).toMatchObject({
      state: "distracted",
      pos: appaHome,
      suspicion: 0.8,
    });
    expect(appa.observation).toMatchObject({ source: "sight", pos: seen });
    expect(
      state.family.find(({ actor }) => actor.id === "sibling")?.lastSeen,
    ).toBeUndefined();
  });

  it("freezes an active contract on result and restarts it on a new simulation", () => {
    const { open, select, sim } = fixture();
    const quote = open();
    const paid = select("hire");
    expect(Object.isFrozen(quote.choices)).toBe(true);
    expect(quote.cash).toBe(70);
    const won = sim.step(frame(gate, 0, use("gate")));
    expect(won.ending).toBe("The Ghost");
    expect(sim.step(frame(gate, 30))).toBe(won);
    expect(npc(paid, "sibling").pos).toEqual(siblingHome);
    sim.dispose();
    expect(sim.step(frame(tumbler, 30))).toBe(won);
    expect(fixture().open()).toMatchObject({ cash: 70, phase: "choice" });
  });

  it("disposes an active run without advancing its clock", () => {
    const { open, select, sim } = fixture();
    open();
    const paid = select("hire");
    sim.dispose();
    expect(sim.step(frame(grid.spawn, 60))).toBe(paid);
  });
});

describe("deterministic Chithi encounter", () => {
  it("introduces one Weekend visit during a contract, then buys it out only within clear reach", () => {
    const { state, wait, hire } = internal();
    const ticket = hire();
    expect(canIntroduceChithi(state, ticket)).toBe(true);
    expect(canBuyOut(state, grid, ticket)).toBe(false);
    expect(introduceChithi(state, grid, ticket)).toBe(true);
    expect(introduceChithi(state, grid, ticket)).toBe(false);
    expect(npc(state.view, "chithi").pos).toEqual(guestOpening);
    expect(applyBuyout(state, grid, ticket)).toBe(false);
    wait(2);
    expect(canBuyOut(state, { ...grid, blocked: () => true }, ticket)).toBe(
      false,
    );
    expect(applyBuyout(state, grid, ticket)).toBe(true);
    expect(applyBuyout(state, grid, ticket)).toBe(false);
    expect(state.siblingContract).toMatchObject({
      status: "betrayed",
      endedAt: 2,
    });
    expect(state.view).toMatchObject({ cash: 40, suspicion: 0, peak: 0 });
    expect(state.view.alerts.filter(({ cue }) => cue === "betrayal")).toEqual([
      expect.objectContaining({
        text: expect.stringMatching(/Chithi offered ₹100/),
      }),
    ]);
    expect(state.view.actors.filter(({ id }) => id === "chithi")).toHaveLength(
      1,
    );
    wait(0.2);
    expect(npc(state.view, "appa")).toMatchObject({
      state: "routine",
      facingDeg: 0,
    });
    expect(npc(state.view, "sibling").state).toBe("return");
  });

  it("uses the relative already present in Invasion and leaves recovery available", () => {
    const { state, wait, hire } = internal({ ...weekend, level: "invasion" });
    const ticket = hire();
    expect(introduceChithi(state, grid, ticket)).toBe(false);
    wait(2);
    expect(applyBuyout(state, grid, ticket)).toBe(true);
    expect(
      state.family.find(({ actor }) => actor.id === "chithi")?.observation,
    ).toBeUndefined();
    interact(state, "lunchbox", frame({ x: 5, y: 3 }), grid);
    interact(state, "sink", frame({ x: 21, y: 2 }), grid);
    interact(state, "amma", frame(byAmma), grid);
    choose(state, { type: "choice", id: "promise" });
    resolve(state, interact(state, "gate", frame(gate), grid));
    expect(state.view).toMatchObject({
      ending: "The Responsible Child",
      cash: 40,
      trust: 60,
      suspicion: 0,
    });
  });

  it("rejects foreign tickets, blocked entry, and timed-out and interrupted contracts", () => {
    const first = internal();
    const second = internal();
    const oldTicket = first.hire();
    expect(introduceChithi(second.state, grid, oldTicket)).toBe(false);
    const ticket = second.hire();
    expect(introduceChithi(second.state, grid, oldTicket)).toBe(false);
    expect(
      introduceChithi(second.state, { ...grid, stepOK: () => false }, ticket),
    ).toBe(false);
    expect(introduceChithi(second.state, grid, ticket)).toBe(true);
    second.wait(10);
    expect(applyBuyout(second.state, grid, ticket)).toBe(false);
    expect(second.state.siblingContract.status).toBe("expired");

    expect(introduceChithi(first.state, grid, oldTicket)).toBe(true);
    first.wait(2);
    expect(canBuyOut(first.state, grid, oldTicket)).toBe(true);
    advanceWorld(first.state, frame(tumbler, 0.1), grid);
    expect(first.state.siblingContract.status).toBe("interrupted");
    expect(applyBuyout(first.state, grid, oldTicket)).toBe(false);
  });

  it("resolves expiry before a clatter at the same instant and rejects the buyout", () => {
    const { state, wait, hire } = internal({ ...weekend, level: "invasion" });
    const ticket = hire();
    wait(9.9);
    expect(canBuyOut(state, grid, ticket)).toBe(true);
    advanceWorld(state, frame({ x: 5.25, y: 9 }), grid);
    advanceWorld(state, frame({ x: 5.4, y: 9 }, 0.1, [], "walk"), grid);
    expect(state.siblingContract).toMatchObject({
      status: "expired",
      endedAt: 10,
    });
    expect(applyBuyout(state, grid, ticket)).toBe(false);
    const alerts = state.view.alerts;
    const expiry = alerts.findIndex(({ text }) =>
      text.includes("Diversion over"),
    );
    const clatter = alerts.findIndex(({ cue }) => cue === "clatter");
    expect(expiry).toBeGreaterThanOrEqual(0);
    expect(clatter).toBeGreaterThan(expiry);
    expect(
      alerts.some(({ text }) => text.includes("Diversion interrupted")),
    ).toBe(false);
    expect(npc(state.view, "appa").suspicion).toBe(25);
  });

  it("does not auto-betray a live contract and replays a requested encounter deterministically", () => {
    const replay = () => {
      const { state, wait, hire } = internal({ ...weekend, level: "invasion" });
      const ticket = hire();
      wait(2);
      expect(state.siblingContract.status).toBe("active");
      expect(applyBuyout(state, grid, ticket)).toBe(true);
      wait(1);
      return state.view;
    };
    expect(replay()).toEqual(replay());
  });
});
