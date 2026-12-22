import { expect, it } from "vitest";
import {
  chapters,
  difficulties,
  isCampaignView,
  type Difficulty,
  type Place,
  type House,
} from "../../src/shared/v2";
import { weekend } from "../../src/shared/config";
import { tinyHouse } from "../../src/shared/fixtures";
import { createSim } from "../../src/sim";
import { createHouse, rootGrid } from "../../src/world/house";
import { missions } from "../../src/sim/v2/scenarios";
import { reachablePlaces, isSiteReachable } from "../../src/sim/v2/placement";
import { resolveHouseholdAlertBand } from "../../src/ui/v2";
const house = createHouse(),
  venue = createHouse(true);
for (const level of chapters) {
  const h = level === "wedding" ? venue : house;
  const reachable = reachablePlaces(h);
  for (const difficulty of Object.keys(difficulties) as Difficulty[]) {
    it(
      level +
        " " +
        difficulty +
        " starts with reachable mission and valid roster",
      () => {
        const sim = createSim({ ...weekend, level, difficulty }, rootGrid(h));
        const v = sim.step({
          area: h.start.area,
          player: h.start,
          dt: 0,
          actions: [],
          gait: "idle",
        });
        expect(isCampaignView(v)).toBe(true);
        expect(v.left).toBe(difficulties[difficulty].seconds);
        expect(v.actors.length).toBe(
          {
            home: 2,
            weekend: 5,
            invasion: 8,
            results: 6,
            function: 15,
            midnight: 6,
            wedding: 15,
          }[level],
        );
        expect(v.run!.player).toEqual(h.start);
        expect(v.run!.tasks[0].done).toBe(false);
        expect(v.run!.sites.some((s) => s.id === missions[level][0])).toBe(
          true,
        );
        for (const site of v.run!.sites)
          expect(isSiteReachable(h, reachable, site), site.id).toBe(true);
        sim.dispose();
      },
    );
  }
}
function setup(h: House) {
  const sim = createSim(weekend, rootGrid(h));
  return (
    player: Place,
    id = "",
    dt = 1 / 60,
    type: "travel" | "use" | "choice" = "use",
  ) =>
    sim.step({
      area: player.area,
      player,
      gait: "run",
      dt,
      actions: id ? [{ type, id }] : [],
    });
}
for (const l of house.links)
  it("travels " + l.id, () => {
    const h = {
      ...house,
      start: l.from,
      sites: house.sites.filter((s) => s.kind !== "spawn"),
    };
    if (l.requires)
      h.sites = [{ id: "key.study", label: "key", kind: "key", at: l.from }];
    const step = setup(h);
    if (l.requires) expect(step(l.from, "key.study").items).toContain("key");
    const v = step(l.from, l.id, 1 / 60, "travel");
    expect(v.run!.player).toEqual(l.to);
    expect(v.run!.area).toBe(l.to.area);
    expect(v.phase).toBe("playing");
  });
it("rejects speed hacks, stale actions and reaching through a wall", () => {
  const h = tinyHouse();
  h.floors.first!.blocked = () => true;
  const step = setup(h);
  expect(step({ ...h.start, x: 4 }).run!.player).toEqual(h.start);
  expect(step(h.start, "key.study").items).not.toContain("key");
  h.floors.first!.blocked = () => false;
  expect(step({ ...h.start, area: "ground" }, "key.study").items).not.toContain(
    "key",
  );
});
it("keeps alert bands exact", () => {
  expect(
    [0, 20, 21, 40, 41, 60, 61, 80, 81, 99, 100].map((n) =>
      resolveHouseholdAlertBand(n, null),
    ),
  ).toEqual([
    "routine",
    "routine",
    "investigate",
    "investigate",
    "question",
    "question",
    "search",
    "search",
    "lockdown",
    "lockdown",
    "busted",
  ]);
});
it("charges Arjun once and resolves deadline before simultaneous gate", () => {
  const h = tinyHouse();
  h.sites = [
    { id: "phone.parents", at: h.start, kind: "phone", label: "phone" },
    { id: "gate.main", at: { ...h.start, x: 2 }, kind: "gate", label: "gate" },
  ];
  const step = setup(h);
  expect(step(h.start, "phone.parents", 1).left).toBe(269);
  expect(step(h.start, "phone.parents", 1).left).toBe(268);
  const end = step(h.start, "gate.main", 268);
  expect(end.ending).toBe("Too Late");
  expect(step(h.start)).toBe(end);
});
it("follows an observed stair crossing only after walking to the landing", () => {
  const h = tinyHouse();
  h.start = { area: "first", x: 4, y: 4 };
  h.sites.push({
    id: "spawn.appa",
    at: { ...h.start, x: 1 },
    kind: "spawn",
    label: "Appa",
  });
  const step = setup(h);
  let v = step(h.start, "stairs.main.down", 1 / 60, "travel");
  expect(v.actors[0].area).toBe("first");
  for (let i = 0; i < 120; i++) v = step(v.run!.player);
  expect(v.actors[0].area).toBe("ground");
});
function encounter(ids: string[], level: "weekend" | "invasion" = "weekend") {
  const h = tinyHouse(),
    p = h.start;
  h.sites = ids.map((id, i) => ({
    id,
    label: id,
    kind: id.split(".")[0],
    at: { ...p, x: i + 1 },
  }));
  const sim = createSim({ ...weekend, level }, rootGrid(h));
  return (x: number, id = "", dt = 0.4) =>
    sim.step({
      area: p.area,
      player: { ...p, x },
      gait: id ? "walk" : "idle",
      dt,
      actions: id
        ? [
            {
              type: ["water", "hire", "help_paati"].includes(id)
                ? "choice"
                : "use",
              id,
            },
          ]
        : [],
    });
}
it("contradiction is witnessed once and filling water honours the excuse", () => {
  for (const honest of [true, false]) {
    const tick = encounter(["spawn.appa", "water.kitchen", "shoes.hall"]);
    expect(tick(1, "appa").phase).toBe("choice");
    tick(1, "water", 0);
    if (honest) tick(2, "water.kitchen");
    const v = tick(3, "shoes.hall", 0.7);
    expect(v.items).toContain("shoes");
    expect(
      v.alerts.filter((a) => a.text.includes("noticed your shoes")),
    ).toHaveLength(honest ? 0 : 1);
  }
});
it("single mixer, wash, and permission prerequisite", () => {
  const tick = encounter([
    "spawn.amma",
    "lunchbox.bedroom",
    "sink.kitchen",
    "mixer.kitchen",
  ]);
  expect(tick(1, "amma").prompt).toMatch(/wash/i);
  tick(2, "lunchbox.bedroom");
  tick(3, "sink.kitchen");
  expect(tick(3, "sink.kitchen").trust).toBe(60);
  tick(4, "mixer.kitchen");
  expect(
    tick(4, "mixer.kitchen").alerts.filter((a) =>
      a.text.includes("Mixer running"),
    ),
  ).toHaveLength(1);
});
it("pays once and warns before a relative buys out the distraction", () => {
  const tick = encounter(
    ["spawn.sibling", "spawn.appa", "spawn.chithi"],
    "invasion",
  );
  tick(1, "sibling");
  const deal = tick(1, "hire", 0);
  expect(deal.cash).toBe(40);
  expect(deal.alerts.some((a) => a.text.includes("5s"))).toBe(true);
  expect(tick(1, "sibling").phase).toBe("playing");
  const v = tick(1, "", 5);
  expect(v.alerts.filter((a) => a.cue === "betrayal")).toHaveLength(1);
  expect(v.cash).toBe(40);
});
it("delivers Chithi’s sighting after two seconds and never repeats an alert ID", () => {
  const tick = encounter(["spawn.chithi"], "invasion");
  expect(tick(1, "", 1).run!.household).toBe(0);
  expect(tick(1, "", 1).alerts.some((a) => a.cue === "report")).toBe(false);
  const v = tick(1, "", 1.1);
  expect(v.run!.household).toBeGreaterThan(20);
  expect(v.alerts.map((a) => a.id)).toEqual(
    [...new Set(v.alerts.map((a) => a.id))].sort((a, b) => a - b),
  );
});
it("Paati can be helped only once", () => {
  const tick = encounter(["spawn.paati"], "invasion");
  tick(1, "paati");
  expect(tick(1, "help_paati", 0).trust).toBe(55);
  expect(tick(1, "paati").phase).toBe("playing");
});
it("capture wins a tie with a gate and deadline", () => {
  const tick = encounter(["wallet.laundry", "gate.main", "spawn.amma"]);
  tick(1, "wallet.laundry");
  const v = tick(2, "gate.main", 300);
  expect(v.ending).toBe("The Prisoner");
});
