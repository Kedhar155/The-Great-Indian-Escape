/**
 * Multi-floor Household AI, Observation Memory & Delayed Report Queue (P2 v2).
 *
 * - States: routine -> notice -> investigate -> question -> search -> resume (+ distracted).
 * - Zero cross-floor line of sight; muffled cross-floor sound only near linked openings.
 * - Per-NPC memories (witness, fact, time, place, expiresAt, shared); memories outlast local recovery.
 * - 2-second delayed reports naming last known location; no double counting per incident.
 * - Pursuit walks physically across floor tiles and stairs.
 */

import type { Area, House, Place } from "../../shared/v2";

export type NpcState =
  | "routine"
  | "notice"
  | "investigate"
  | "question"
  | "search"
  | "resume"
  | "distracted";

export interface MemoryFact {
  readonly incidentId: string;
  readonly witness: string;
  readonly fact: string;
  readonly time: number;
  readonly place: Place;
  readonly expiresAt: number;
  shared: boolean;
}

export interface PendingReport {
  readonly incidentId: string;
  readonly reporter: string;
  readonly fact: string;
  readonly place: Place;
  readonly deliverAt: number;
  readonly alertDelta: number;
}

export interface V2Npc {
  id: string;
  area: Area;
  pos: { x: number; y: number };
  facingDeg: number;
  state: NpcState;
  suspicion: number;
  home: Place;
  patrol: Place[];
  patrolIndex: number;
  patrolWait: number;
  goal: Place | null;
  stateUntil: number;
  quietSeconds: number;
  sawPlayerHideAt: Place | null;
  memories: MemoryFact[];
}

export const REPORT_DELAY_SECONDS = 2.0;
export const QUESTION_WINDOW_SECONDS = 8.0;
export const WATER_EXCUSE_MEMORY_SECONDS = 45.0;
export const QUIET_RECOVERY_DELAY = 4.0;
export const LOCAL_RECOVERY_RATE = 3.0;

export function dist2(
  a: { x: number; y: number },
  b: { x: number; y: number },
): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function facingAngle(
  from: { x: number; y: number },
  to: { x: number; y: number },
): number {
  const deg = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

export function inVisionCone(
  npc: V2Npc,
  target: Place,
  house: House,
  visionTiles: number,
): boolean {
  // Strictly NO cross-floor line of sight
  if (npc.area !== target.area) return false;
  const floor = house.floors[npc.area];
  if (!floor) return false;
  const d = dist2(npc.pos, target);
  if (d > visionTiles) return false;
  if (d > 0.35) {
    const ang = facingAngle(npc.pos, target);
    let diff = Math.abs(ang - npc.facingDeg);
    if (diff > 180) diff = 360 - diff;
    if (diff > 45) return false;
  }
  return !floor.blocked(npc.pos, target, "sight");
}

/**
 * Evaluates whether an NPC hears a sound emitted at `origin` with `radius`.
 * Same-floor sound uses wall attenuation (0.5x if blocked).
 * Cross-floor sound is muffled and audible ONLY near a linked opening!
 */
export function hearsSound(
  npc: V2Npc,
  origin: Place,
  radius: number,
  house: House,
): boolean {
  if (radius <= 0) return false;
  if (npc.area === origin.area) {
    const floor = house.floors[npc.area];
    if (!floor) return false;
    const d = dist2(npc.pos, origin);
    const eff = floor.blocked(npc.pos, origin, "sound") ? radius * 0.5 : radius;
    return d <= eff;
  }
  // Cross-floor muffled check: only via a link connecting the two areas
  for (const link of house.links) {
    if (link.from.area === origin.area && link.to.area === npc.area) {
      const toStairs = dist2(origin, link.from);
      const fromStairs = dist2(npc.pos, link.to);
      if (toStairs + fromStairs <= radius * 0.5) return true;
    }
  }
  return false;
}

export function addMemory(
  npc: V2Npc,
  incidentId: string,
  fact: string,
  now: number,
  place: Place,
  durationSec: number,
): MemoryFact {
  const existing = npc.memories.find((m) => m.incidentId === incidentId);
  if (existing) return existing;
  const rec: MemoryFact = {
    incidentId,
    witness: npc.id,
    fact,
    time: now,
    place: { ...place },
    expiresAt: now + durationSec,
    shared: false,
  };
  npc.memories.push(rec);
  return rec;
}

export function pruneMemories(npc: V2Npc, now: number): void {
  npc.memories = npc.memories.filter((m) => m.expiresAt > now);
}

/**
 * Physically moves an NPC toward a multi-floor Place using local grid steps
 * and directed stair links — never teleports across floors.
 */
export function stepNpcMovement(
  npc: V2Npc,
  target: Place,
  house: House,
  speedTilesPerSec: number,
  dt: number,
): boolean {
  const route = routes.get(npc);
  const destination = tile(target);
  let path = route?.goal === destination ? route.path : undefined;
  if (!path) {
    path = plan(house, { ...npc.pos, area: npc.area }, target);
    routes.set(npc, { goal: destination, path });
  }
  const next = path[0] ?? target;
  if (next.area !== npc.area) {
    npc.area = next.area;
    npc.pos = { x: next.x, y: next.y };
    path.shift();
    return false;
  }
  const d = dist2(npc.pos, next);
  if (d < 0.001) {
    path.shift();
    return (
      !path.length && dist2(npc.pos, target) < 0.35 && npc.area === target.area
    );
  }
  const scale = Math.min(1, (speedTilesPerSec * dt) / d);
  const point = {
    x: npc.pos.x + (next.x - npc.pos.x) * scale,
    y: npc.pos.y + (next.y - npc.pos.y) * scale,
  };
  if (!house.floors[npc.area]!.stepOK(npc.pos, point)) return false;
  npc.facingDeg = facingAngle(npc.pos, next);
  npc.pos = point;
  if (scale === 1) path.shift();
  return (
    !path.length && npc.area === target.area && dist2(point, target) < 0.35
  );
}

// Cache static cardinal edges per house. Replan only when the goal changes tile.
const routes = new WeakMap<V2Npc, { goal: string; path: Place[] }>();
const graphs = new WeakMap<House, Map<string, Place[]>>();
const tile = (p: Place) =>
  p.area + ":" + Math.round(p.x) + "," + Math.round(p.y);
function plan(h: House, start: Place, end: Place) {
  const graph = graphs.get(h) ?? new Map<string, Place[]>();
  graphs.set(h, graph);
  const origin = {
    area: start.area,
    x: Math.round(start.x),
    y: Math.round(start.y),
  };
  const queue = [origin],
    parents = new Map<string, Place | null>([[tile(origin), null]]);
  const goal = tile(end);
  for (const p of queue) {
    const id = tile(p);
    if (id === goal) {
      const path: Place[] = [];
      for (let n: Place | null = p; n; n = parents.get(tile(n))!) path.push(n);
      if (dist2(start, origin) < 0.001) path.pop();
      return path.reverse();
    }
    let edges = graph.get(id);
    if (!edges) {
      edges = [];
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const next = { area: p.area, x: p.x + dx, y: p.y + dy };
        if (h.floors[p.area]!.stepOK(p, next)) edges.push(next);
      }
      for (const link of h.links)
        if (!link.requires && tile(link.from) === id) edges.push(link.to);
      graph.set(id, edges);
    }
    for (const next of edges)
      if (!parents.has(tile(next))) {
        parents.set(tile(next), p);
        queue.push(next);
      }
  }
  return [origin];
}
