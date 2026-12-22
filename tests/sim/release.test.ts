import { describe, expect, it } from "vitest";
import { balance, weekend } from "../../src/shared/config";
import type {
  LegacyConfig as Config,
  Frame,
  Grid,
  Point,
  View,
} from "../../src/shared/types";
import { createSim } from "../../src/sim";
import { legalEvents, createRandom } from "../../src/sim/director";
import { hears, sees, type SoundEvent } from "../../src/sim/perception";
import { createState } from "../../src/sim/state";
import { grid as apartment, move } from "../../src/world/grid";

const gate = { x: 22, y: 13 };
const sink = { x: 21, y: 2 };
const lunchbox = { x: 5, y: 3 };
const sibling = { x: 11, y: 4 };
const amma = { x: 19, y: 4 };
const appa = { x: 10, y: 10 };
const spawn = { x: 3, y: 3 };
const tumbler = { x: 6, y: 9 };
const grid: Grid = {
  spawn,
  objects: { gate, sink, lunchbox, tumbler },
  stepOK: () => true,
  blocked: () => false,
  roomAt: () => "Bedroom",
};
const frame = (
  player = spawn,
  dt = 0,
  gait: Frame["gait"] = "idle",
  actions: Frame["actions"] = [],
): Frame => ({ dt, player, gait, actions });
const use = (
  target: "gate" | "sink" | "lunchbox" | "sibling" | "amma",
): Frame["actions"] => [{ type: "interact", target }];
const answer = (id: string): Frame["actions"] => [{ type: "choice", id }];
const levels: Config["level"][] = ["home", "weekend", "invasion"];
const difficulties: Config["difficulty"][] = ["easy", "medium", "hard"];
const combinations = levels.flatMap((level) =>
  difficulties.map((difficulty) => ({ level, difficulty })),
);
const roster = {
  home: ["amma"],
  weekend: ["amma", "appa", "sibling"],
  invasion: ["amma", "appa", "sibling", "chithi"],
};
const publishedBalance = {
  easy: { time: 240, vision: 4, gain: 0.7 },
  medium: { time: 180, vision: 5, gain: 1 },
  hard: { time: 135, vision: 6, gain: 1.3 },
};

describe("scenario and difficulty release matrix", () => {
  it.each(combinations)(
    "validates $level / $difficulty roster, tuning, events and both wins",
    (settings) => {
      const config = { ...weekend, ...settings };
      const expected = publishedBalance[settings.difficulty];
      const sim = createSim(config, grid);
      const initial = sim.step(frame());
      expect(initial).toMatchObject({
        runId: config.runId,
        left: expected.time,
        cash: 70,
        trust: 40,
        suspicion: 0,
        peak: 0,
        permission: false,
        ending: null,
        items: ["college_id", "biscuits"],
      });
      expect(initial.actors.map(({ id }) => id)).toEqual(
        roster[settings.level],
      );
      expect(new Set(initial.actors.map(({ id }) => id)).size).toBe(
        initial.actors.length,
      );
      expect(
        initial.actors.every(({ pos }) => apartment.stepOK(pos, pos)),
      ).toBe(true);
      const observer = initial.actors[0];
      const diagonal = (length: number) => ({
        x: observer.pos.x - length / Math.SQRT2,
        y: observer.pos.y + length / Math.SQRT2,
      });
      expect(
        sees(
          observer,
          diagonal(expected.vision),
          grid,
          balance.vision[settings.difficulty],
        ),
      ).toBe(true);
      expect(
        sees(
          observer,
          diagonal(expected.vision + 0.001),
          grid,
          balance.vision[settings.difficulty],
        ),
      ).toBe(false);
      const running = sim.step(
        frame(diagonal(expected.vision - 0.01), 0.1, "run"),
      );
      expect(running.left).toBeCloseTo(expected.time - 0.1);
      expect(running.actors[0].suspicion).toBeCloseTo(0.8 * expected.gain);
      expect(sim.step(frame(gate, 0, "idle", use("gate"))).ending).toBe(
        "The Great Escape",
      );
      expect(
        createSim(config, grid).step(frame(gate, 0, "idle", use("gate")))
          .ending,
      ).toBe("The Ghost");

      const negotiation = createSim(config, grid);
      negotiation.step(frame(lunchbox, 0, "idle", use("lunchbox")));
      negotiation.step(frame(sink, 0, "idle", use("sink")));
      expect(negotiation.step(frame(amma, 0, "idle", use("amma"))).phase).toBe(
        "choice",
      );
      expect(
        negotiation.step(frame(amma, 0, "idle", answer("promise"))).permission,
      ).toBe(true);
      expect(
        negotiation.step(frame(gate, 0, "idle", use("gate"))),
      ).toMatchObject({
        ending: "The Responsible Child",
        cash: 70,
        trust: 60,
        left: expected.time,
      });

      const state = createState(config, spawn);
      expect(legalEvents(state, grid)).toEqual(["none"]);
      state.elapsed = 15;
      state.view.suspicion = 61;
      expect(legalEvents(state, grid)).toEqual(
        settings.level === "home"
          ? ["none", "chore_reminder"]
          : ["none", "cricket", "chore_reminder"],
      );
    },
  );
});

describe("terminal records and sensory boundaries", () => {
  it("keeps the caught result authoritative over timeout and exit", () => {
    const watchedGate = { x: 13, y: 10 };
    const sim = createSim(weekend, { ...grid, objects: { gate: watchedGate } });
    sim.step(frame(spawn, 180 - balance.tick));
    for (let i = 0; i < 4; i++)
      sim.step(frame(watchedGate, 0, "idle", use("gate")));
    const result = sim.step(
      frame(watchedGate, balance.tick, "idle", use("gate")),
    );
    expect(result).toMatchObject({
      phase: "result",
      ending: "The Prisoner",
      peak: 100,
      suspicion: 100,
      cash: 70,
      left: 0,
      tip: expect.stringMatching(/Appa's suspicion reached 100/),
    });
    expect(sim.step(frame(gate, 10, "idle", use("gate")))).toBe(result);
  });

  it("keeps an otherwise valid exit behind timeout and freezes a recorded win", () => {
    const late = createSim(weekend, grid);
    expect(late.step(frame(gate, 180, "idle", use("gate")))).toMatchObject({
      ending: "Too Late",
      left: 0,
      peak: 0,
      cash: 70,
      tip: expect.stringMatching(/5:45 PM/),
    });
    const early = createSim(weekend, grid);
    const won = early.step(frame(gate, 5, "idle", use("gate")));
    expect(won).toMatchObject({
      ending: "The Ghost",
      left: 175,
      peak: 0,
      cash: 70,
      tip: expect.stringMatching(/nobody was watching/),
    });
    expect(early.step(frame(tumbler, 200, "run", use("gate")))).toBe(won);
  });

  it("includes the exact diagonal hearing limit, also through a wall", () => {
    const observer = {
      id: "amma",
      pos: amma,
      suspicion: 0,
      facingDeg: 135,
      state: "routine",
    };
    const event: SoundEvent = {
      id: 1,
      at: 0,
      source: "clatter",
      radius: 8,
      pos: { x: amma.x - 4 / Math.SQRT2, y: amma.y + 4 / Math.SQRT2 },
    };
    const walled = { ...grid, blocked: () => true };
    expect(hears(observer, event, walled)).toBe(true);
    expect(
      hears(
        observer,
        { ...event, pos: { ...event.pos, x: event.pos.x - 0.001 } },
        walled,
      ),
    ).toBe(false);
    expect(hears(observer, { ...event, radius: 4 }, grid)).toBe(true);
  });

  it("emits exactly one footstep per tile with actual fractional, diagonal and gait-changing P1 movement", () => {
    const sim = createSim(weekend, apartment);
    let player = apartment.spawn;
    let travelled = 0;
    const steps = new Map<number, number>();
    const walk = (direction: Point, gait: Frame["gait"], frames: number) => {
      for (let tick = 0; tick < frames; tick++) {
        const next = move(player, direction, gait);
        travelled += Math.hypot(next.x - player.x, next.y - player.y);
        const sample = sim.step(
          frame(next, balance.tick, next === player ? "idle" : gait),
        );
        player = next;
        for (const alert of sample.alerts)
          if (alert.cue === "step" && alert.radius)
            steps.set(alert.id, alert.radius);
      }
    };
    walk({ x: 1, y: 1 }, "walk", 18);
    walk({ x: 1, y: -1 }, "run", 14);
    walk({ x: 0, y: -1 }, "crouch", 160);
    const stoppedAt = travelled;
    walk({ x: 0, y: -1 }, "crouch", 30);
    expect(travelled).toBe(stoppedAt);
    expect(steps.size).toBe(Math.floor(travelled + 1e-9));
    expect([...steps.values()]).toEqual(expect.arrayContaining([4, 0.5]));
    expect(sim.step(frame(player)).suspicion).toBe(0);
  });
});

describe("bounded and isolated run lifecycle", () => {
  it("replays 120 interleaved create/step/dispose cycles with independent snapshots and bounded invariants", () => {
    for (let cycle = 0; cycle < 120; cycle++) {
      const config: Config = {
        ...weekend,
        ...combinations[cycle % combinations.length],
        runId: `release-${cycle}`,
        seed: cycle * 97,
        demo: cycle % 2 === 0,
      };
      const first = createSim(config, grid);
      const second = createSim(config, grid);
      const random = createRandom(config.seed);
      const inputs = [
        frame(sibling, 0, "idle", use("sibling")),
        frame(sibling, 0, "idle", [...answer("hire"), ...answer("hire")]),
        frame(spawn, 3),
        frame(lunchbox, 0, "idle", use("lunchbox")),
        frame(sink, 0, "idle", use("sink")),
        frame(amma, 0, "idle", use("amma")),
        frame(amma, 0, "idle", answer("previous dialogue")),
        frame(amma, 0, "idle", answer("promise")),
        frame({ x: -Infinity, y: 3 }, 1),
        frame(spawn, NaN),
      ];
      const options = [
        frame(spawn, balance.tick, "walk"),
        frame(tumbler, 0.1, "run"),
        frame(spawn, 0.5),
        frame(spawn, 1),
        frame(sibling, 0, "idle", use("sibling")),
        frame(sibling, 0, "idle", answer("hire")),
        frame(sink, 0, "idle", use("sink")),
        frame(gate, 0, "idle", use("gate")),
        frame(spawn, 0, "idle", answer("cancel")),
      ];
      for (let sample = 0; sample < 48; sample++)
        inputs.push(options[Math.floor(random() * options.length)]);
      inputs.push(
        frame(spawn, 0, "idle", answer("cancel")),
        frame(spawn, balance.seconds[config.difficulty]),
      );
      let last = first.step(frame());
      const initial = last;
      second.step(frame());
      const alerts = new Map<number, View["alerts"][number]>();
      for (const input of inputs) {
        const now = first.step(input);
        expect(second.step(input)).toEqual(now);
        expect(now.cash).toBeGreaterThanOrEqual(0);
        expect(now.suspicion).toBeGreaterThanOrEqual(0);
        expect(now.suspicion).toBeLessThanOrEqual(100);
        expect(now.peak).toBeGreaterThanOrEqual(last.peak);
        expect(now.left).toBeGreaterThanOrEqual(0);
        expect(now.left).toBeLessThanOrEqual(last.left);
        expect(now.actors.length).toBeLessThanOrEqual(4);
        expect(now.alerts.length).toBeLessThanOrEqual(8);
        expect(new Set(now.actors.map(({ id }) => id)).size).toBe(
          now.actors.length,
        );
        for (const alert of now.alerts) alerts.set(alert.id, alert);
        if (last.phase === "result") expect(now).toBe(last);
        last = now;
      }
      const eventTexts = [...alerts.values()].map(({ text }) => text);
      expect(
        eventTexts.filter((line) => line.startsWith("₹30 paid")).length,
      ).toBeLessThanOrEqual(1);
      expect(
        eventTexts.filter((line) => line.startsWith("Chithi arrived")).length,
      ).toBeLessThanOrEqual(1);
      expect(
        eventTexts.filter((line) =>
          /^(Chithi arrived|Appa is watching the last ball|Amma reminds)/.test(
            line,
          ),
        ).length,
      ).toBeLessThanOrEqual(2);
      expect(initial).toMatchObject({
        left: publishedBalance[config.difficulty].time,
        cash: 70,
        peak: 0,
      });
      expect(Object.isFrozen(initial.actors[0].pos)).toBe(true);
      expect(last.phase).toBe("result");
      first.dispose();
      second.dispose();
      expect(first.step(frame(spawn, 80))).toBe(last);
    }
  });

  it("disposes during dialogue and an active reminder without progressing either", () => {
    const dialogueSim = createSim(weekend, grid);
    const dialogue = dialogueSim.step(
      frame(sibling, 0, "idle", use("sibling")),
    );
    expect(dialogue.phase).toBe("choice");
    dialogueSim.dispose();
    expect(dialogueSim.step(frame(sibling, 0, "idle", answer("hire")))).toBe(
      dialogue,
    );

    const reminderSim = createSim(weekend, grid);
    const reminder = reminderSim.step(frame(spawn, 15));
    expect(reminder.objective).toMatch(/Amma's reminder/);
    reminderSim.dispose();
    expect(reminderSim.step(frame(spawn, 20))).toBe(reminder);
  });

  it("disposes during cricket and resets temporary events and actor intelligence on a new run", () => {
    const config = { ...weekend, level: "invasion" as const };
    const staticGrid = { ...grid, stepOK: () => false };
    const sim = createSim(config, staticGrid);
    sim.step(frame(spawn, 8));
    sim.step(frame({ x: 12, y: 4 }));
    const cricket = sim.step(frame({ x: 12, y: 4 }, 7, "run"));
    expect(
      cricket.alerts.some(({ text }) =>
        text.includes("watching the last ball"),
      ),
    ).toBe(true);
    expect(cricket.actors.find(({ id }) => id === "appa")?.state).toBe(
      "distracted",
    );
    sim.dispose();
    expect(sim.step(frame(spawn, 20))).toBe(cricket);
    const restarted = createSim({ ...config, runId: "retry" }, staticGrid).step(
      frame(),
    );
    expect(restarted).toMatchObject({
      runId: "retry",
      left: 180,
      cash: 70,
      peak: 0,
      alerts: [],
    });
    expect(restarted.actors.find(({ id }) => id === "appa")?.state).toBe(
      "routine",
    );
  });

  it("keeps a reminder and an unrelated run independent while both instances remain live", () => {
    const first = createSim({ ...weekend, runId: "first" }, grid);
    const second = createSim({ ...weekend, runId: "second" }, grid);
    expect(first.step(frame(spawn, 15)).objective).toMatch(/reminder/);
    const quote = second.step(frame(sibling, 0, "idle", use("sibling")));
    expect(quote).toMatchObject({
      runId: "second",
      cash: 70,
      left: 180,
      phase: "choice",
    });
    expect(second.step(frame(sibling, 0, "idle", answer("hire"))).cash).toBe(
      40,
    );
    expect(first.step(frame(spawn, 1))).toMatchObject({
      runId: "first",
      cash: 70,
      left: 164,
      phase: "playing",
    });
  });
});
