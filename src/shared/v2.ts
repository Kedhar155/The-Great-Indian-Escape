import type { Point, Grid, View, Actor, LegacyConfig } from "./types";
export type Area = "first" | "ground" | "terrace" | "compound" | "venue";
export type Place = Point & { area: Area };
export type Link = { id: string; from: Place; to: Place; requires?: string };
export type Site = { id: string; kind: string; at: Place; label: string };
export type House = {
  floors: Partial<Record<Area, Grid>>;
  links: Link[];
  sites: Site[];
  start: Place;
};
export type Task = {
  id: string;
  label: string;
  done: boolean;
  optional: boolean;
};
export type Outcome = {
  won: boolean;
  cause: string;
  observer?: string;
  route?: string;
  elapsed: number;
  lies: number;
  bribes: number;
  distance?: number;
};
export type RunInfo = {
  speaker?: string;
  sight?: number;
  seed?: number;
  area: Area;
  player: Place;
  household: number;
  tasks: Task[];
  sites: Site[];
  hidden: boolean;
  answerSeconds?: number;
  outcome?: Outcome;
};
export type CampaignView = View & {
  run: RunInfo;
  actors: (Actor & { area: Area })[];
};
export function isCampaignView(v: View): v is CampaignView {
  const r = v.run;
  return (
    !!r &&
    !!r.area &&
    r.player?.area === r.area &&
    Number.isFinite(r.player.x) &&
    Number.isFinite(r.player.y) &&
    Number.isFinite(r.household) &&
    typeof r.hidden === "boolean" &&
    Array.isArray(r.tasks) &&
    Array.isArray(r.sites) &&
    v.actors.every((a) => !!a.area) &&
    (v.phase !== "result" || !!r.outcome)
  );
}
export const chapters = [
  "home",
  "weekend",
  "invasion",
  "results",
  "function",
  "midnight",
  "wedding",
] as const;
export const difficulties = {
  easy: { name: "Easy", seconds: 360, vision: 4, gain: 0.7 },
  medium: { name: "Normal", seconds: 300, vision: 5, gain: 1 },
  hard: { name: "Hard", seconds: 245, vision: 6, gain: 1.3 },
  parents: { name: "Indian Parents", seconds: 210, vision: 6, gain: 1.5 },
} as const;
export const siteIds = [
  "wallet.laundry",
  "wallet.study",
  "key.study",
  "phone.parents",
  "shoes.hall",
  "lunchbox.bedroom",
  "sink.kitchen",
  "mixer.kitchen",
  "hide.wardrobe",
  "biscuits.kitchen",
  "gate.main",
  "gate.side",
  "slippers.bedroom",
  "clothes.bedroom",
  "decoy.study",
  "id.bedroom",
  "marksheet.study",
  "gift.guest",
  "keys.hall",
  "invitation.stage",
  "car.venue",
  "water.kitchen",
  "delivery.veranda",
] as const;
export const weekendSlots = ["wallet.laundry", "wallet.study"].map((wallet) => [
  wallet,
  "key.study",
  "phone.parents",
  "shoes.hall",
  "lunchbox.bedroom",
  "sink.kitchen",
  "mixer.kitchen",
  "hide.wardrobe",
  "biscuits.kitchen",
  "gate.main",
  "gate.side",
  "slippers.bedroom",
  "water.kitchen",
  "clothes.bedroom",
  "delivery.veranda",
]);
export const linkIds = [
  "stairs.main.down",
  "stairs.main.up",
  "stairs.service.down",
  "stairs.service.up",
  "stairs.roof.up",
  "stairs.roof.down",
  "stairs.external.down",
  "stairs.external.up",
  "door.front.out",
  "door.front.in",
  "door.back.out",
  "door.back.in",
  "garage.out",
  "garage.in",
] as const;
export function nearestTarget(
  h: House,
  p: Place,
  active: Site[],
): Site | undefined {
  const g = h.floors[p.area];
  if (!g) return;
  let best: Site | undefined,
    min = 1.5;
  for (const s of active) {
    if (s.at.area !== p.area) continue;
    const d = Math.hypot(s.at.x - p.x, s.at.y - p.y);
    if (
      (d < min || (d === min && (!best || s.id < best.id))) &&
      !g.blocked(p, s.at, "sight")
    ) {
      min = d;
      best = s;
    }
  }
  return best;
}
export function travelSites(h: House): Site[] {
  return h.links.map(({ id, from, to, requires }) => ({
    id,
    at: from,
    kind: "travel",
    label:
      h.floors[to.area]!.roomAt(to) +
      " · " +
      to.area +
      (requires ? " · Spare key" : ""),
  }));
}
export function actorSites(actors: Actor[]): Site[] {
  return actors.flatMap((a) =>
    a.area && !a.id.startsWith("guest")
      ? [
          {
            id: a.id,
            at: { ...a.pos, area: a.area },
            kind: "actor",
            label: a.id,
          },
        ]
      : [],
  );
}
export function candidates(h: House, v: CampaignView) {
  if (v.run.hidden) return v.run.sites.filter((s) => s.kind === "hide");
  return [...v.run.sites, ...travelSites(h), ...actorSites(v.actors)];
}
export type Level = (typeof chapters)[number];
export type Difficulty = keyof typeof difficulties;
export type Config = {
  runId: string;
  seed: number;
  demo: boolean;
  level: Level;
  difficulty: Difficulty;
};
export function isLegacy(c: Config): c is LegacyConfig {
  return (
    c.difficulty !== "parents" &&
    ["home", "weekend", "invasion"].includes(c.level)
  );
}

export const alertThresholds = {
  routine: 0,
  investigate: 21,
  question: 41,
  search: 61,
  lockdown: 81,
  busted: 100,
} as const;
