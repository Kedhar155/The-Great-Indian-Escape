import { describe, expect, it } from "vitest";
import { balance, weekend } from "../../src/shared/config";
import type {
  Actor,
  Config,
  Frame,
  Grid,
  Point,
  Target,
  View,
} from "../../src/shared/types";
import { createSim } from "../../src/sim";
import { deliverSound, updateFamily } from "../../src/sim/family";
import { hears, sees, type SoundEvent } from "../../src/sim/perception";
import { createState } from "../../src/sim/state";

const origin = { x: 3, y: 3 };
const appa = { x: 10, y: 10 };
const ahead = { x: 13, y: 10 };
const mixer = { x: 4, y: 3 };
const actor: Actor = {
  id: "appa",
  pos: appa,
  facingDeg: 0,
  state: "routine",
  suspicion: 0,
};
const fixture: Grid = {
  spawn: origin,
  objects: {
    mixer,
    slippers: { x: 3, y: 4 },
    lunchbox: { x: 5, y: 3 },
    sink: { x: 21, y: 2 },
  },
  stepOK: () => true,
  blocked: () => false,
  roomAt: () => "Hall",
};

function run(grid: Grid = fixture, config: Config = weekend) {
  const sim = createSim(config, grid);
  const step = (
    player = grid.spawn,
    dt: number = 0,
    gait: Frame["gait"] = "idle",
    actions: Frame["actions"] = [],
  ) => sim.step({ player, dt, gait, actions });
  const use = (target: Target, player: Point, dt = 0) =>
    step(player, dt, "idle", [{ type: "interact", target }]);
  return { sim, step, use };
}

function noises(view: View, cue = "step") {
  return view.alerts.filter((alert) => alert.cue === cue);
}

function permission(game: ReturnType<typeof run>) {
  game.use("lunchbox", { x: 5, y: 3 });
  game.use("sink", { x: 21, y: 2 });
  return game.use("amma", { x: 19, y: 5 });
}

describe("vision and observation", () => {
  it("uses a 90-degree cone, including its boundary and clockwise facing", () => {
    expect(sees(actor, ahead, fixture, 5)).toBe(true);
    expect(sees(actor, { x: 9, y: 10 }, fixture, 5)).toBe(false);
    expect(sees(actor, { x: 13, y: 13 }, fixture, 5)).toBe(true);
    expect(sees(actor, { x: 13, y: 7 }, fixture, 5)).toBe(true);
    expect(sees(actor, { x: 13, y: 13.01 }, fixture, 5)).toBe(false);
    expect(
      sees({ ...actor, facingDeg: 90 }, { x: 10, y: 13 }, fixture, 5),
    ).toBe(true);
  });

  it("wraps the cone around 0 and 360 degrees", () => {
    for (const facingDeg of [359, -1, 360, 719]) {
      expect(sees({ ...actor, facingDeg }, ahead, fixture, 5)).toBe(true);
      expect(sees({ ...actor, facingDeg }, { x: 7, y: 10 }, fixture, 5)).toBe(
        false,
      );
    }
  });

  it.each(["easy", "medium", "hard"] as const)(
    "includes the exact %s ray distance",
    (difficulty) => {
      const range = balance.vision[difficulty];
      expect(sees(actor, { x: 10 + range, y: 10 }, fixture, range)).toBe(true);
      expect(
        sees(actor, { x: 10 + range + 0.001, y: 10 }, fixture, range),
      ).toBe(false);
    },
  );

  it("checks sight independently and preserves ordinary sight memory when the player hides", () => {
    const state = createState(weekend, origin);
    const observers = state.family;
    const grid: Grid = {
      ...fixture,
      blocked: (from, _to, kind) => kind === "sight" && from.x === 19,
    };
    const player = { x: 13, y: 9 };
    updateFamily(state, { player, dt: 0.1, gait: "walk", actions: [] }, grid);
    expect(observers[0].lastSeen).toBeUndefined();
    expect(observers[1].lastSeen).toEqual({ pos: player, at: 0.1 });
    expect(observers[2].lastSeen).toBeUndefined();
    expect(state.view.suspicion).toBe(0);
    updateFamily(
      state,
      { player: { x: 2, y: 2 }, dt: 0.1, gait: "run", actions: [] },
      grid,
    );
    expect(observers[1].lastSeen).toEqual({ pos: player, at: 0.1 });
    expect(observers[1].observation).toBeUndefined();
  });
});

describe("footstep distance and mixing", () => {
  it.each([
    ["walk", 2, 0.5],
    ["run", 4, 0.25],
    ["crouch", 0.5, 1],
  ] as const)(
    "emits the %s radius at each tile crossing",
    (gait, radius, time) => {
      const game = run();
      const result = noises(game.step({ x: 6, y: 3 }, time * 3, gait));
      expect(
        result.map(({ pos, radius: emitted }) => [pos?.x, emitted]),
      ).toEqual([
        [4, radius],
        [5, radius],
        [6, radius],
      ]);
      expect(new Set(result.map(({ id }) => id)).size).toBe(3);
    },
  );

  it("preserves residual distance across frames and produces the same ring positions", () => {
    const fast = run();
    for (let i = 1; i <= 47; i++) {
      expect(
        noises(fast.step({ x: 3 + i * 0.05, y: 3 }, balance.tick, "walk")),
      ).toHaveLength(Math.floor(i / 20));
    }
    const slow = run();
    slow.step({ x: 3.35, y: 3 }, 0.2, "walk");
    const coarse = slow.step({ x: 5.35, y: 3 }, 1, "walk");
    const fine = fast.step({ x: 5.35, y: 3 }, 0, "idle");
    expect(noises(coarse).map(({ pos }) => pos)).toEqual(
      noises(fine).map(({ pos }) => pos),
    );
    expect(noises(fast.step({ x: 6, y: 3 }, 0.25, "walk"))).toHaveLength(3);
  });

  it("ignores stationary, idle, and discontinuous movement samples", () => {
    const game = run();
    expect(noises(game.step(origin, 1, "run"))).toHaveLength(0);
    expect(noises(game.step({ x: 9, y: 3 }, 3, "idle"))).toHaveLength(0);
    expect(
      noises(game.step({ x: 21, y: 3 }, balance.tick, "run")),
    ).toHaveLength(0);
    expect(noises(game.step({ x: 22, y: 3 }, 0.5, "walk"))).toHaveLength(1);
  });

  it("halves sound at kitchen origins only and stacks with equipped slippers", () => {
    const game = run({
      ...fixture,
      roomAt: ({ x }) => (x <= 5 ? "Kitchen" : "Hall"),
    });
    game.use("slippers", { x: 3, y: 4 });
    game.use("mixer", mixer);
    const rings = noises(game.step({ x: 7, y: 3 }, 1, "walk"));
    expect(rings.map(({ pos, radius }) => [pos?.x, radius])).toEqual([
      [5, 0.5],
      [6, 1],
      [7, 1],
    ]);
  });

  it("expires at eight playing seconds, rejects a refresh, and resets on a new run", () => {
    const grid = { ...fixture, roomAt: () => "Kitchen" };
    const game = run(grid);
    expect(game.use("mixer", origin).alerts.at(-1)?.text).toMatch(/8 seconds/);
    game.step(origin, 7);
    expect(game.use("mixer", origin).tip).toMatch(/already running/);
    const atBoundary = noises(game.step({ x: 5, y: 3 }, 1, "walk"));
    expect(atBoundary.map(({ radius }) => radius)).toEqual([1, 2]);
    expect(game.use("mixer", origin).alerts.at(-1)?.text).toMatch(/Mixer on/);
    expect(noises(run(grid).step(mixer, 1, "walk"))[0].radius).toBe(2);
  });

  it("validates mixer reach and preserves its countdown and footstep residual during dialogue", () => {
    const grid: Grid = { ...fixture, roomAt: () => "Kitchen" };
    const game = run(grid);
    expect(game.use("mixer", { x: 7, y: 3 }).tip).toMatch(/closer/);
    expect(
      run({ ...grid, blocked: () => true }).use("mixer", origin).tip,
    ).toMatch(/blocks/);
    game.use("mixer", origin);
    game.step({ x: 3.4, y: 3 }, 0.2, "walk");
    const opened = permission(game);
    expect(opened.phase).toBe("choice");
    const paused = game.step({ x: 12, y: 10 }, 20, "run");
    expect(paused).toEqual(opened);
    game.step({ x: 12, y: 10 }, 20, "run", [{ type: "choice", id: "cancel" }]);
    const resumed = game.step({ x: 19, y: 5.6 }, 0.2, "walk");
    expect(noises(resumed)).toHaveLength(1);
    expect(noises(resumed)[0]).toMatchObject({
      pos: { x: 19, y: 5.6 },
      radius: 1,
    });
  });
});

describe("hearing and tumbler", () => {
  const sound: SoundEvent = {
    id: 1,
    pos: { x: 14, y: 10 },
    radius: 8,
    source: "clatter",
    at: 0.25,
  };

  it("uses the emitted radius, with exact wall attenuation and inclusive boundaries", () => {
    expect(hears(actor, { ...sound, pos: { x: 18, y: 10 } }, fixture)).toBe(
      true,
    );
    expect(hears(actor, { ...sound, pos: { x: 18.01, y: 10 } }, fixture)).toBe(
      false,
    );
    const walls = {
      ...fixture,
      blocked: (_a: Point, _b: Point, kind: string) => kind === "sound",
    };
    expect(hears(actor, sound, walls)).toBe(true);
    expect(hears(actor, { ...sound, pos: { x: 14.01, y: 10 } }, walls)).toBe(
      false,
    );
  });

  it("deduplicates each event per observer and stores its origin and timestamp", () => {
    const state = createState(weekend, origin);
    const npc = state.family[1];
    expect(deliverSound(state, fixture, sound)).toEqual(["Amma", "Appa"]);
    expect(deliverSound(state, fixture, sound)).toEqual([]);
    expect(npc.actor.suspicion).toBe(25);
    expect(npc.observation).toEqual({
      pos: sound.pos,
      at: sound.at,
      source: "clatter",
    });
    expect(npc.goal).toEqual(sound.pos);
    const later = {
      ...sound,
      id: 2,
      radius: 4,
      source: "footstep" as const,
      at: 1,
    };
    expect(deliverSound(state, fixture, later)).toEqual(["Appa"]);
    expect(npc.actor.suspicion).toBe(25);
    expect(npc.observation?.at).toBe(1);
  });

  it.each(["easy", "medium", "hard"] as const)(
    "triggers once for multiple observers at %s gain",
    (difficulty) => {
      const tumbler = { x: 13, y: 8 };
      const game = run(
        { ...fixture, objects: { tumbler } },
        { ...weekend, level: "invasion", difficulty },
      );
      expect(
        noises(game.step({ x: 13, y: 7.399 }, balance.tick), "clatter"),
      ).toHaveLength(0);
      const view = game.step({ x: 13, y: 7.4 }, balance.tick);
      const gain = 25 * balance.gain[difficulty];
      expect(view.actors.map(({ suspicion }) => suspicion)).toEqual([
        gain,
        gain,
        0,
        gain,
      ]);
      expect(view.suspicion).toBe(gain);
      expect(view.peak).toBe(gain);
      expect(noises(view, "clatter")).toEqual([
        expect.objectContaining({
          radius: 8,
          pos: tumbler,
          text: expect.stringMatching(/Amma and Appa and Chithi heard/),
        }),
      ]);
      expect(noises(game.step(tumbler, 0.2), "clatter")).toHaveLength(1);
    },
  );

  it("detects a swept contact in a long valid frame and keeps the mixer out of the clatter path", () => {
    const tumbler = { x: 6, y: 3 };
    const grid: Grid = {
      ...fixture,
      objects: { mixer, tumbler },
      roomAt: () => "Kitchen",
    };
    const game = run(grid);
    game.use("mixer", origin);
    const view = game.step({ x: 8, y: 3 }, 2, "walk");
    expect(noises(view, "clatter")).toEqual([
      expect.objectContaining({ pos: tumbler, radius: 8 }),
    ]);
    expect(noises(view).every(({ radius }) => radius === 1)).toBe(true);
  });

  it("leaves the public clatter ring unattenuated when a wall blocks hearing", () => {
    const tumbler = { x: 14.01, y: 10 };
    const game = run({ ...fixture, objects: { tumbler }, blocked: () => true });
    const view = game.step(tumbler, balance.tick);
    expect(noises(view, "clatter")[0].radius).toBe(8);
    expect(view.suspicion).toBe(0);
  });
});

describe("suspicion and precedence", () => {
  it.each(["easy", "medium", "hard"] as const)(
    "applies the larger continuous rate at %s difficulty",
    (difficulty) => {
      const config = { ...weekend, difficulty };
      const hall = run(fixture, config).step(ahead, 0.1, "run");
      const entry = run({ ...fixture, roomAt: () => "Entry" }, config).step(
        ahead,
        0.1,
        "run",
      );
      expect(hall.suspicion).toBeCloseTo(0.8 * balance.gain[difficulty]);
      expect(entry.suspicion).toBeCloseTo(1.2 * balance.gain[difficulty]);
    },
  );

  it("waits four quiet seconds, decays at the same rate on hard, and preserves peak", () => {
    const game = run(fixture, { ...weekend, difficulty: "hard" });
    const peak = game.step(ahead, 2, "crouch").suspicion;
    expect(peak).toBeCloseTo(20.8);
    expect(game.step(origin, 4).suspicion).toBeCloseTo(peak);
    expect(game.step(origin, 1).suspicion).toBeCloseTo(peak - 3);
    expect(game.step(origin, 10)).toMatchObject({ suspicion: 0, peak });
  });

  it("keeps entry protection separate from movement-related suspicion", () => {
    const grid = { ...fixture, roomAt: () => "Entry" };
    const game = run(grid);
    expect(permission(game).phase).toBe("choice");
    game.step(origin, 0, "idle", [{ type: "choice", id: "promise" }]);
    expect(game.step(ahead, 0.1).suspicion).toBe(0);
    expect(game.step(ahead, 0.1, "run").suspicion).toBeCloseTo(0.8);
  });

  it("washes each observer's suspicion once and preserves household peak", () => {
    const tumbler = { x: 13, y: 8 };
    const game = run({ ...fixture, objects: { ...fixture.objects, tumbler } });
    expect(game.step(tumbler, 0.1).suspicion).toBe(25);
    const washed = permission(game);
    expect(washed.actors.map(({ suspicion }) => suspicion)).toEqual([
      10, 10, 0,
    ]);
    expect(washed).toMatchObject({ suspicion: 10, peak: 25, trust: 60 });
  });

  it("names a gate witness and clamps a terminal penalty over timeout", () => {
    const game = run(
      { ...fixture, objects: { gate: { x: 14, y: 10 } } },
      { ...weekend, difficulty: "hard" },
    );
    game.step(origin, 135 - balance.tick);
    const first = game.use("gate", ahead);
    expect(first.suspicion).toBe(26);
    expect(first.tip).toMatch(/Appa saw you/);
    game.use("gate", ahead);
    game.use("gate", ahead);
    const result = game.use("gate", ahead, balance.tick);
    expect(result).toMatchObject({
      left: 0,
      peak: 100,
      suspicion: 100,
      ending: "The Prisoner",
    });
    expect(game.step(origin, 8)).toBe(result);
  });

  it("ends on the exact continuous-gain tick at 100", () => {
    const game = run();
    game.step(ahead);
    expect(game.step(ahead, 12.4, "run").suspicion).toBeCloseTo(99.2);
    const result = game.step(ahead, 0.1, "run");
    expect(result).toMatchObject({
      suspicion: 100,
      peak: 100,
      ending: "The Prisoner",
    });
    expect(result.left).toBeCloseTo(167.5);
  });
});
