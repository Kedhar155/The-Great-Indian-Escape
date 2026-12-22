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
import { findConnectingLink } from "./placement";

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

export function dist2(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function facingAngle(from: { x: number; y: number }, to: { x: number; y: number }): number {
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
  let localTarget = target;
  let crossingLink: { from: Place; to: Place } | undefined;

  if (npc.area !== target.area) {
    crossingLink = findConnectingLink(house, npc.area, target.area);
    if (!crossingLink) return false;
    localTarget = crossingLink.from;
  }

  const d = dist2(npc.pos, localTarget);
  if (d <= 0.35) {
    if (crossingLink) {
      // Commit stair travel physically upon reaching the link
      npc.area = crossingLink.to.area;
      npc.pos = { x: crossingLink.to.x, y: crossingLink.to.y };
      return false;
    }
    return true;
  }

  const floor = house.floors[npc.area];
  if (!floor) return false;

  const step = Math.min(d, speedTilesPerSec * dt);
  const dx = ((localTarget.x - npc.pos.x) / d) * step;
  const dy = ((localTarget.y - npc.pos.y) / d) * step;
  npc.facingDeg = facingAngle(npc.pos, localTarget);

  const candidates = [
    { x: npc.pos.x + dx, y: npc.pos.y + dy },
    { x: npc.pos.x + dx, y: npc.pos.y },
    { x: npc.pos.x, y: npc.pos.y + dy },
  ];
  for (const next of candidates) {
    if (floor.stepOK(npc.pos, next)) {
      npc.pos = next;
      return false;
    }
  }
  return false;
}
