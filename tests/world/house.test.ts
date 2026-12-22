import { it, expect } from "vitest";
import { createHouse, floor, rootGrid } from "../../src/world/house";
import {
  nearestTarget,
  weekendSlots,
  siteIds,
  linkIds,
  actorSites,
  travelSites,
  isCampaignView,
  type Place,
  type Area,
} from "../../src/shared/v2";
import { tinyHouse, makeW42 } from "../../src/shared/fixtures";
import { p } from "../../src/world/grid";
const h = createHouse();
it("keeps snapshots independent", () => {
  const { config, ...views } = makeW42(h);
  expect(config.seed).toBe(42);
  expect(Object.values(views).every(isCampaignView)).toBe(true);
  expect(views.entry.run.tasks[0].done).toBe(false);
  expect(rootGrid(h).house).toBe(h);
  expect(Object.values(h.floors).some((g) => g.house)).toBe(false);
});
it("uses local sight, distance then stable ID", () => {
  const tiny = tinyHouse(),
    a = tiny.start;
  const s = tiny.sites[0];
  expect(nearestTarget(tiny, a, [tiny.sites[1]])).toBeUndefined();
  expect(nearestTarget(tiny, a, [s, { ...s, id: "a" }])?.id).toBe("a");
  expect(
    nearestTarget(tiny, a, [{ ...s, at: { ...a, x: 2.51 } }]),
  ).toBeUndefined();
  expect(
    nearestTarget(h, { area: "first", x: 8, y: 2 }, [
      { ...s, at: { area: "first", x: 9, y: 2 } },
    ]),
  ).toBeUndefined();
  const g = h.floors.first!;
  expect(g.blocked(p(7, 5), p(8, 6), "sight")).toBe(true);
  expect(g.blocked(p(8, 5), p(8, 6), "sight")).toBe(false);
  expect(g.stepOK(p(8, 3), p(9, 2))).toBe(false);
  expect(g.blocked(p(8, 2), p(9, 2), "sound")).toBe(true);
  expect(g.blocked(p(8, 3), p(9, 3), "sound")).toBe(false);
  expect(h.floors.terrace!.blocked(p(15, 4), p(19, 4), "sight")).toBe(true);
});
for (const venue of [false, true])
  it("floods every tile and candidate before unlock, venue=" + venue, () => {
    const house = createHouse(venue);
    const key = (a: Place) => [a.area, a.x, a.y].join();
    const queue = [house.start],
      seen = new Set(queue.map(key));
    for (const a of queue) {
      const g = house.floors[a.area]!;
      for (const b of [
        { ...a, x: a.x + 1 },
        { ...a, x: a.x - 1 },
        { ...a, y: a.y + 1 },
        { ...a, y: a.y - 1 },
        ...house.links
          .filter((l) => key(l.from) === key(a) && !l.requires)
          .map((l) => l.to),
      ]) {
        if (!seen.has(key(b)) && (a.area !== b.area || g.stepOK(a, b))) {
          seen.add(key(b));
          queue.push(b);
        }
      }
    }
    const missing: string[] = [];
    for (const area of Object.keys(house.floors) as Area[]) {
      const { rooms, grid } = floor(area);
      for (const [name, x, y, X, Y] of rooms)
        for (let i = x; i <= X; i++)
          for (let j = y; j <= Y; j++) {
            const a = { area, x: i, y: j };
            if (grid.stepOK(a, a) && !seen.has(key(a)))
              missing.push(name + key(a));
          }
    }
    expect(missing.slice(0, 10)).toEqual([]);
    for (const s of house.sites) {
      if (["spawn", "patrol"].includes(s.kind))
        expect(seen.has(key(s.at)), s.id).toBe(true);
      else
        expect(
          queue.some((a) => nearestTarget(house, a, [s])),
          s.id,
        ).toBe(true);
    }
  });
for (const l of h.links)
  it(l.id + " has clear staging and return", () => {
    const reverse = h.links.find((r) => r.from === l.to && r.to === l.from)!;
    expect(reverse).toBeDefined();
    if (l.requires) {
      expect(l.requires).toBe("key");
      expect(reverse.requires).toBeUndefined();
    }
    const g = h.floors[l.from.area]!;
    expect(g.stepOK(l.from, l.from)).toBe(true);
    expect(nearestTarget(h, l.from, travelSites(h))?.id).toBe(l.id);
    expect(
      nearestTarget(
        h,
        l.to,
        travelSites(h).filter((s) => s.id === l.id),
      ),
    ).toBeUndefined();
    expect(
      [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ].filter(([i, j]) => g.stepOK(l.from, p(l.from.x + i, l.from.y + j)))
        .length,
    ).toBeGreaterThanOrEqual(2);
  });

it("matches the complete catalogue and 24 unique spaces", () => {
  const areas = Object.keys(h.floors) as Area[];
  expect(
    new Set(areas.flatMap((a) => floor(a).rooms.map((r) => r[0]))).size,
  ).toBe(24);
  expect(h.links.map((l) => l.id)).toEqual(linkIds);
  const ids = [...h.sites, ...createHouse(true).sites]
    .filter((s) => !["spawn", "patrol"].includes(s.kind))
    .map((s) => s.id);
  expect(ids.sort()).toEqual([...siteIds].sort());
});
for (const slots of weekendSlots)
  it("can select every Weekend site with " + slots[0], () => {
    const sites = h.sites.filter((s) => slots.includes(s.id));
    expect(sites.length).toBe(slots.length);
    const list = [
      ...sites,
      ...travelSites(h),
      ...actorSites(makeW42(h).entry.actors),
    ];
    for (const s of list) {
      const g = h.floors[s.at.area]!;
      let ok = false;
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++) {
          const a = { ...s.at, x: s.at.x + dx, y: s.at.y + dy };
          if (g.stepOK(a, a) && nearestTarget(h, a, list)?.id === s.id)
            ok = true;
        }
      expect(ok, s.id).toBe(true);
    }
  });
it("rejects legacy and inconsistent campaign snapshots", () => {
  const { entry, caught } = makeW42();
  expect(isCampaignView({ ...entry, run: undefined })).toBe(false);
  entry.run.area = "ground";
  expect(isCampaignView(entry)).toBe(false);
  delete caught.run.outcome;
  expect(isCampaignView(caught)).toBe(false);
});
