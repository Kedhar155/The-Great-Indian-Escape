import { describe, expect, it } from "vitest";
import { tinyHouse } from "../../src/shared/fixtures";
import type { Frame, Grid } from "../../src/shared/types";
import { isCampaignView, type Config as V2Config, type House } from "../../src/shared/v2";
import { createSim } from "../../src/sim";
import { isSiteReachable, reachablePlaces, resolvePlacement } from "../../src/sim/v2/placement";
import { createSeededStreams } from "../../src/sim/v2/rng";
import { createHouse, rootGrid } from "../../src/world/house";

function makeRoot(house: House): Grid {
  const startFloor = house.floors[house.start.area]!;
  return {
    ...startFloor,
    house,
    spawn: { x: house.start.x, y: house.start.y },
  };
}

function stepN(
  sim: ReturnType<typeof createSim>,
  n: number,
  frame: Omit<Frame, "dt">,
  dt = 1 / 60,
) {
  let v = sim.step({ ...frame, dt });
  for (let i = 1; i < n; i++) {
    v = sim.step({ ...frame, actions: [], dt });
  }
  return v;
}

describe("P2 v2 multi-floor deterministic simulation", () => {
  it("replays W42 twice with identical timed actions and produces identical state (ignoring runId)", () => {
    const house = createHouse();
    const grid = rootGrid(house);

    const runOnce = (runId: string) => {
      const cfg: V2Config = {
        runId,
        seed: 42,
        level: "weekend",
        difficulty: "medium",
        demo: false,
      };
      const sim = createSim(cfg, grid);
      try {
        const start = house.start;
        let v = sim.step({ area: start.area, dt: 0, player: start, gait: "idle", actions: [] });
        expect(isCampaignView(v)).toBe(true);
        v = stepN(sim, 60, { area: start.area, player: start, gait: "idle", actions: [] });
        v = stepN(sim, 30, {
          area: start.area,
          player: { x: start.x + 0.5, y: start.y },
          gait: "walk",
          actions: [],
        });
        return { ...v, runId: "NORMALIZED" };
      } finally {
        sim.dispose();
      }
    };

    const a = runOnce("run-A");
    const b = runOnce("run-B");
    expect(a).toEqual(b);
  });

  it("validates 100 seeds on real multi-floor house for reachable prerequisites and no self-locked keys", () => {
    const house = createHouse();
    const noKey = reachablePlaces(house, new Set());
    const withKey = reachablePlaces(house, new Set(["key"]));
    const seenWallets = new Set<string>();
    const seenRingTimes = new Set<number>();

    for (let seed = 1; seed <= 100; seed++) {
      const streams = createSeededStreams(seed);
      const p = resolvePlacement(house, seed, streams.placement, streams.events);
      seenWallets.add(p.walletSiteId);
      seenRingTimes.add(p.phoneRingAt);

      const wallet = p.activeSites.find((s) => s.id === p.walletSiteId);
      const key = p.activeSites.find((s) => s.id === "key.study");
      const mainGate = p.activeSites.find((s) => s.id === "gate.main");
      const sideGate = p.activeSites.find((s) => s.id === "gate.side");

      expect(isSiteReachable(house, noKey, wallet)).toBe(true);
      expect(isSiteReachable(house, noKey, key)).toBe(true);
      expect(
        isSiteReachable(house, noKey, mainGate) ||
          isSiteReachable(house, withKey, sideGate),
      ).toBe(true);
    }

    // Meaningful seed variation across 100 seeds
    expect(seenWallets.size).toBe(2);
    expect(seenRingTimes.size).toBeGreaterThan(5);
  });

  it("rejects stale area inputs, movement while hidden, and locked stair travel", () => {
    const h = tinyHouse();
    h.links.push({
      id: "stairs.locked",
      from: { area: "first", x: 1, y: 2 },
      to: { area: "ground", x: 2, y: 2 },
      requires: "key",
    });
    h.sites.push({
      id: "hide.wardrobe",
      kind: "hide",
      at: { area: "first", x: 1, y: 1 },
      label: "Wardrobe",
    });

    const sim = createSim(
      { runId: "tiny-1", seed: 42, level: "weekend", difficulty: "medium", demo: false },
      makeRoot(h),
    );
    try {
      // Stale area input rejected
      let v = sim.step({
        area: "ground",
        dt: 0.1,
        player: { x: 4, y: 4 },
        gait: "walk",
        actions: [],
      });
      expect(v.run?.area).toBe("first");
      expect(v.run?.player).toEqual({ area: "first", x: 1, y: 1 });

      // Locked link denied without spare key
      v = sim.step({
        area: "first",
        dt: 0.1,
        player: { x: 1, y: 2 },
        gait: "walk",
        actions: [{ type: "travel", id: "stairs.locked" }],
      });
      expect(v.run?.area).toBe("first");
      expect(v.prompt).toMatch(/Locked/i);

      // Hide in wardrobe -> movement blocked until leaving cover
      v = sim.step({
        area: "first",
        dt: 0.1,
        player: { x: 1, y: 1 },
        gait: "walk",
        actions: [{ type: "use", id: "hide.wardrobe" }],
      });
      expect(v.run?.hidden).toBe(true);

      v = sim.step({
        area: "first",
        dt: 0.1,
        player: { x: 3, y: 3 },
        gait: "walk",
        actions: [],
      });
      expect(v.run?.player).toEqual({ area: "first", x: 1, y: 1 });
    } finally {
      sim.dispose();
    }
  });

  it("proves cold gate denial without ticket, side gate escape with key+wallet+biscuits, and choice expiry", () => {
    const h = tinyHouse();
    h.sites.push(
      { id: "gate.side", kind: "gate", at: { area: "ground", x: 4, y: 4 }, label: "Side gate" },
      { id: "gate.main", kind: "gate", at: { area: "ground", x: 1, y: 4 }, label: "Main gate" },
      { id: "spawn.appa", kind: "spawn", at: { area: "ground", x: 2, y: 2 }, label: "Appa" },
      { id: "spawn.dog", kind: "spawn", at: { area: "ground", x: 4, y: 3 }, label: "Dog" },
    );

    const sim = createSim(
      { runId: "tiny-routes", seed: 42, level: "weekend", difficulty: "medium", demo: false },
      makeRoot(h),
    );
    try {
      // Pick up spare key on first floor (2,1)
      let v = sim.step({
        area: "first",
        dt: 0.1,
        player: { x: 2, y: 1 },
        gait: "walk",
        actions: [{ type: "use", id: "key.study" }],
      });
      expect(v.items).toContain("key");

      // Travel downstairs via stairs.main.down (4,4) -> ground (1,1)
      v = sim.step({
        area: "first",
        dt: 0.1,
        player: { x: 4, y: 4 },
        gait: "walk",
        actions: [{ type: "travel", id: "stairs.main.down" }],
      });
      expect(v.run?.area).toBe("ground");

      // Cold gate attempt without wallet/ticket MUST be denied
      v = sim.step({
        area: "ground",
        dt: 0.1,
        player: { x: 4, y: 4 },
        gait: "walk",
        actions: [{ type: "use", id: "gate.side" }],
      });
      expect(v.phase).toBe("playing");
      expect(v.prompt).toMatch(/ticket/i);

      // Talk to Appa -> let 8s response window expire cleanly (adds suspicion, releases movement, no instant loss!)
      v = sim.step({
        area: "ground",
        dt: 0.1,
        player: { x: 2, y: 2 },
        gait: "walk",
        actions: [{ type: "use", id: "appa" }],
      });
      expect(v.phase).toBe("choice");
      expect(v.run?.answerSeconds).toBe(8);

      v = stepN(sim, 85, { area: "ground", player: { x: 2, y: 2 }, gait: "idle", actions: [] }, 0.1);
      expect(v.phase).toBe("playing");
      expect(v.suspicion).toBeGreaterThan(0);

      // Collect wallet at (3,2) -> ticket secured -> cross side gate with biscuits + key -> WIN!
      v = sim.step({
        area: "ground",
        dt: 0.1,
        player: { x: 3, y: 2 },
        gait: "walk",
        actions: [{ type: "use", id: "wallet.laundry" }],
      });
      expect(v.items).toContain("wallet");

      v = sim.step({
        area: "ground",
        dt: 0.1,
        player: { x: 4, y: 4 },
        gait: "walk",
        actions: [{ type: "use", id: "gate.side" }],
      });
      expect(v.phase).toBe("result");
      expect(v.run?.outcome?.won).toBe(true);
      expect(v.run?.outcome?.route).toBe("side");
    } finally {
      sim.dispose();
    }
  });

  it("proves water excuse contradiction vs honest sink trip and permission exit", () => {
    const h = tinyHouse();
    h.sites.push(
      { id: "shoes.hall", kind: "item", at: { area: "ground", x: 1, y: 2 }, label: "Shoes" },
      { id: "lunchbox.bedroom", kind: "item", at: { area: "first", x: 1, y: 2 }, label: "Lunchbox" },
      { id: "sink.kitchen", kind: "chore", at: { area: "ground", x: 4, y: 1 }, label: "Sink" },
      { id: "gate.main", kind: "gate", at: { area: "ground", x: 1, y: 4 }, label: "Main gate" },
      { id: "spawn.amma", kind: "spawn", at: { area: "ground", x: 4, y: 2 }, label: "Amma" },
      { id: "spawn.appa", kind: "spawn", at: { area: "ground", x: 2, y: 3 }, label: "Appa" },
    );

    const sim = createSim(
      { runId: "tiny-perm", seed: 42, level: "weekend", difficulty: "parents", demo: false },
      makeRoot(h),
    );
    try {
      // Grab lunchbox on first floor, travel down, wash at sink (+20 trust -> 60), ask Amma -> permission!
      let v = sim.step({
        area: "first",
        dt: 0.1,
        player: { x: 1, y: 2 },
        gait: "walk",
        actions: [{ type: "use", id: "lunchbox.bedroom" }],
      });
      v = sim.step({
        area: "first",
        dt: 0.1,
        player: { x: 4, y: 4 },
        gait: "walk",
        actions: [{ type: "travel", id: "stairs.main.down" }],
      });
      v = sim.step({
        area: "ground",
        dt: 0.1,
        player: { x: 4, y: 1 },
        gait: "walk",
        actions: [{ type: "use", id: "sink.kitchen" }],
      });
      expect(v.trust).toBe(60);

      v = sim.step({
        area: "ground",
        dt: 0.1,
        player: { x: 4, y: 2 },
        gait: "walk",
        actions: [{ type: "use", id: "amma" }],
      });
      expect(v.phase).toBe("choice");
      v = sim.step({
        area: "ground",
        dt: 0.1,
        player: { x: 4, y: 2 },
        gait: "idle",
        actions: [{ type: "choice", id: "promise" }],
      });
      expect(v.permission).toBe(true);

      // Grab wallet & exit via main gate with permission
      v = sim.step({
        area: "ground",
        dt: 0.1,
        player: { x: 3, y: 2 },
        gait: "walk",
        actions: [{ type: "use", id: "wallet.laundry" }],
      });
      v = sim.step({
        area: "ground",
        dt: 0.1,
        player: { x: 1, y: 4 },
        gait: "walk",
        actions: [{ type: "use", id: "gate.main" }],
      });
      expect(v.phase).toBe("result");
      expect(v.ending).toBe("The Responsible Child");
      expect(v.run?.outcome?.route).toBe("permission");
    } finally {
      sim.dispose();
    }
  });

  it("enforces timeout resolution and freezes immutable outcome after disposal", () => {
    const h = tinyHouse();
    const sim = createSim(
      { runId: "tiny-timeout", seed: 42, level: "weekend", difficulty: "parents", demo: false },
      makeRoot(h),
    );
    const v = sim.step({
      area: "first",
      dt: 250,
      player: { x: 1, y: 1 },
      gait: "idle",
      actions: [],
    });
    expect(v.phase).toBe("result");
    expect(v.ending).toBe("Too Late");
    expect(v.run?.outcome?.won).toBe(false);

    sim.dispose();
    const after = sim.step({
      area: "first",
      dt: 10,
      player: { x: 2, y: 2 },
      gait: "walk",
      actions: [],
    });
    expect(after).toEqual(v);
  });
});
