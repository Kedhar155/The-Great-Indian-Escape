import { balance } from "../shared/config";
import type { Actor, Grid, Level, Point } from "../shared/types";
import { findRoute, samePoint, tileAt } from "./navigation";
import { distance } from "./perception";

// Prototype patrol tuning. Investigation duration is specified by the master.
export const householdTuning = {
  speed: 1.5,
  ammaDwell: 2.5,
  ammaAtSink: 4,
  appaTV: 7,
  appaWarning: 0.5,
  appaHall: 3,
  investigation: 3,
} as const;

export type HouseholdMode =
  "routine" | "investigate" | "question" | "distracted" | "return";
export type EvidenceSource = "sight" | "footstep" | "clatter" | "exit";
export type Evidence = { pos: Point; source: EvidenceSource; at: number };
type Distraction = {
  goal: Point;
  until: number;
  lookAt?: Point;
  source?: "sibling";
};
type Waypoint = { pos: Point; facingDeg: number; dwell: number };

export type Intelligence = {
  actor: Actor;
  mode: HouseholdMode;
  home: Point;
  homeFacing: number;
  goal: Point;
  routineWaypoint: number;
  routineSince: number;
  waypointSince?: number;
  observation?: Evidence;
  lastSeen?: { pos: Point; at: number };
  lastSoundId: number;
  lastGainAt: number;
  continuousCause?: "entry" | "movement";
  investigateUntil: number;
  route: Point[];
  routeGoal?: Point;
  distraction?: Distraction;
};

export const ticks = (seconds: number) => Math.round(seconds / balance.think);
const names = new Map([
  ["amma", "Amma"],
  ["appa", "Appa"],
  ["sibling", "Sibling"],
  ["chithi", "Chithi"],
]);
export const actorName = (id = "") => names.get(id) ?? "A relative";

export const guestOpening: Readonly<Point> = { x: 12, y: 6 };

function intelligence(actor: Actor): Intelligence {
  return {
    actor,
    mode: "routine",
    home: { ...actor.pos },
    homeFacing: actor.facingDeg,
    goal: { ...actor.pos },
    routineWaypoint: 0,
    routineSince: 0,
    investigateUntil: 0,
    lastSoundId: 0,
    lastGainAt: 0,
    route: [],
  };
}

export function visitingChithi(): Intelligence {
  return intelligence({
    id: "chithi",
    pos: { ...guestOpening },
    facingDeg: 270,
    state: "routine",
    suspicion: 0,
  });
}

export function household(actors: Actor[], level: Level): Intelligence[] {
  const roster = (
    level === "home" ? actors.filter(({ id }) => id === "amma") : actors
  ).map(intelligence);
  if (level === "invasion") roster.push(visitingChithi());
  return roster;
}

export function face(actor: Actor, point: Point) {
  if (samePoint(actor.pos, point)) return;
  actor.facingDeg =
    ((Math.atan2(point.y - actor.pos.y, point.x - actor.pos.x) * 180) /
      Math.PI +
      360) %
    360;
}

export function transition(
  npc: Intelligence,
  mode: HouseholdMode,
  goal: Point,
) {
  npc.mode = mode;
  npc.actor.state = mode;
  npc.goal = { ...goal };
}

export function observe(
  npc: Intelligence,
  source: EvidenceSource,
  pos: Point,
  at: number,
  cricket = false,
) {
  if (npc.mode === "question" && at < npc.investigateUntil && source !== "exit")
    return;
  const prior = npc.observation;
  if (
    prior &&
    Math.abs(prior.at - at) <= 1e-9 &&
    (prior.source === "exit" ||
      (prior.source === "clatter" && source !== "exit"))
  )
    return;
  npc.observation = { source, pos: { ...pos }, at };
  npc.investigateUntil = at + householdTuning.investigation;
  // Appa can see and remember a suspicious action while his attention is
  // directed by the contract. Only a clatter or exit attempt takes priority.
  if (
    source === "sight" &&
    !cricket &&
    npc.mode === "distracted" &&
    npc.distraction?.source === "sibling"
  )
    return;
  if (source === "clatter") npc.distraction = undefined;
  transition(npc, source === "exit" ? "question" : "investigate", pos);
}

export function moveTowardGoal(npc: Intelligence, grid: Grid): boolean {
  const { actor } = npc;
  const goal = tileAt(npc.goal);
  if (!npc.routeGoal || !samePoint(npc.routeGoal, goal)) {
    // Finish the current segment before changing directions at a tile centre.
    const centre = tileAt(actor.pos);
    const anchor = samePoint(centre, actor.pos)
      ? centre
      : (npc.route[0] ?? centre);
    const route = findRoute(grid, anchor, goal);
    npc.route = samePoint(actor.pos, anchor)
      ? (route ?? [])
      : [anchor, ...(route ?? [])];
    npc.routeGoal = goal;
  }
  const next = npc.route[0];
  if (!next) return true;

  const length = distance(actor.pos, next);
  const fraction = Math.min(
    1,
    (householdTuning.speed * balance.think) / length,
  );
  const pos =
    fraction === 1
      ? next
      : {
          x: actor.pos.x + (next.x - actor.pos.x) * fraction,
          y: actor.pos.y + (next.y - actor.pos.y) * fraction,
        };
  if (!grid.stepOK(actor.pos, next) || !grid.stepOK(actor.pos, pos)) {
    npc.route = [];
    // Static geometry is expected. Stop safely until a different goal is set.
    return true;
  }
  face(actor, next);
  actor.pos = pos;
  if (fraction === 1) npc.route.shift();
  return npc.route.length === 0;
}

export function ammaRoutine(npc: Intelligence, grid: Grid, tick: number) {
  const waypoints: Waypoint[] = [
    {
      pos: npc.home,
      facingDeg: npc.homeFacing,
      dwell: householdTuning.ammaDwell,
    },
    {
      pos: grid.objects.sink ?? { x: 21, y: 2 },
      facingDeg: 270,
      dwell: householdTuning.ammaAtSink,
    },
    { pos: { x: 18, y: 4 }, facingDeg: 180, dwell: householdTuning.ammaDwell },
  ];
  const waypoint = waypoints[npc.routineWaypoint];
  npc.goal = waypoint.pos;
  if (!moveTowardGoal(npc, grid)) return;
  npc.actor.facingDeg = waypoint.facingDeg;
  npc.waypointSince ??= tick;
  if (tick - npc.waypointSince >= ticks(waypoint.dwell)) {
    npc.routineWaypoint = (npc.routineWaypoint + 1) % waypoints.length;
    npc.waypointSince = undefined;
  }
}
