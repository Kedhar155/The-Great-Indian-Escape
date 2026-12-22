import { balance } from "../shared/config";
import type { Frame, Grid, Point } from "../shared/types";
import { contractExpiry, expireSiblingContract } from "./contract";
import {
  directorBoundary,
  observeDirector,
  processDirector,
  setDirectorGait,
  syncEncounter,
} from "./director";
import { hearSound, updateFamily } from "./family";
import { distance, timeTolerance, type SoundSource } from "./perception";
import type { SimState } from "./state";

type PhysicalCue = { offset: number; source: SoundSource; pos: Point };

function firstContact(start: Point, end: Point, centre: Point, radius: number) {
  if (distance(start, centre) <= radius + timeTolerance) return 0;
  const length = distance(start, end);
  if (!length) return undefined;
  const x = (end.x - start.x) / length;
  const y = (end.y - start.y) / length;
  const dx = centre.x - start.x;
  const dy = centre.y - start.y;
  const projection = dx * x + dy * y;
  const perpendicular = dx * y - dy * x;
  if (Math.abs(perpendicular) > radius + timeTolerance) return undefined;
  const near =
    projection - Math.sqrt(Math.max(0, radius ** 2 - perpendicular ** 2));
  return near >= 0 && near <= length + timeTolerance
    ? Math.min(1, near / length)
    : undefined;
}

export function physicalFrame(
  state: SimState,
  frame: Frame,
  grid: Grid,
  dt: number,
) {
  const start = state.lastPlayer;
  const length = distance(start, frame.player);
  // P1 owns movement. An idle, zero-time, or faster-than-gait reposition is
  // a discontinuous sample and provides no traversed path for footfalls.
  const moving =
    frame.gait !== "idle" &&
    dt > 0 &&
    length > 0 &&
    length <= balance.speed[frame.gait] * frame.dt + timeTolerance;
  const at = (offset: number): Point => {
    if (!moving) return frame.player;
    const fraction = Math.min(1, offset / frame.dt);
    return {
      x: start.x + (frame.player.x - start.x) * fraction,
      y: start.y + (frame.player.y - start.y) * fraction,
    };
  };

  const cues: PhysicalCue[] = [];
  if (moving) {
    const travelled = length * (dt / frame.dt);
    let next = 1 - state.stepDistance;
    for (; next <= travelled + timeTolerance; next++) {
      const offset = Math.min(dt, (next / length) * frame.dt);
      cues.push({ offset, source: "footstep", pos: at(offset) });
    }
    state.stepDistance = Math.max(0, travelled + 1 - next);
  }

  const tumbler = grid.objects.tumbler;
  if (dt > 0 && tumbler && !state.tumblerFallen) {
    const contact = firstContact(
      at(0),
      at(dt),
      tumbler,
      balance.clatterDistance,
    );
    if (contact !== undefined)
      cues.push({
        offset: contact * dt,
        source: "clatter",
        pos: { ...tumbler },
      });
  }
  cues.sort((a, b) => a.offset - b.offset);
  return { at, cues };
}

export function emitPhysicalCue(
  state: SimState,
  grid: Grid,
  gait: Frame["gait"],
  cue: PhysicalCue,
) {
  if (cue.source === "clatter") {
    state.tumblerFallen = true;
    hearSound(state, grid, "clatter", cue.pos, balance.noise.clatter);
  } else if (gait !== "idle") {
    const slippers = state.view.items.includes("slippers")
      ? balance.attenuation
      : 1;
    const masked =
      state.elapsed + timeTolerance < state.mixerUntil &&
      grid.roomAt(cue.pos) === "Kitchen";
    const mixer = masked ? balance.attenuation : 1;
    hearSound(
      state,
      grid,
      "footstep",
      cue.pos,
      balance.noise[gait] * slippers * mixer,
    );
  }
}

// Standalone physics fixtures can leave scheduling off and inject decisions.
export function advanceWorld(
  state: SimState,
  frame: Frame,
  grid: Grid,
  director: "live" | "defer" | "off" = "off",
) {
  if (state.view.phase !== "playing") return;
  const dt = Math.min(frame.dt, state.view.left);
  const start = state.elapsed;
  const end = start + dt;
  const { at, cues } = physicalFrame(state, frame, grid, dt);
  if (director !== "off" && dt > 0) {
    setDirectorGait(state, frame.gait);
    syncEncounter(state, grid);
  }
  let nextCue = 0;
  while (state.view.suspicion < 100) {
    const thinkAt = (state.householdTick + 1) * balance.think;
    const cueAt =
      nextCue < cues.length ? start + cues[nextCue].offset : Infinity;
    const expiry = contractExpiry(state);
    const eventAt =
      director === "live" && dt > 0 ? directorBoundary(state, grid) : Infinity;
    const next = Math.min(thinkAt, cueAt, expiry, eventAt);
    if (next > end + timeTolerance) break;

    state.elapsed = Math.min(end, Math.max(state.elapsed, next));
    // Same-instant order: contract expiry, sound, household thinking, director.
    if (expiry <= next + timeTolerance) {
      expireSiblingContract(state);
    } else if (cueAt <= next + timeTolerance) {
      emitPhysicalCue(state, grid, frame.gait, cues[nextCue++]);
    } else if (thinkAt <= next + timeTolerance) {
      updateFamily(
        state,
        { ...frame, player: at(state.elapsed - start) },
        grid,
      );
      if (director !== "off") observeDirector(state, grid, frame.gait);
    } else {
      processDirector(state, grid);
    }
  }
  if (state.view.suspicion < 100) state.elapsed = end;
  state.view.left = Math.max(
    0,
    balance.seconds[state.settings.difficulty] - state.elapsed,
  );
  if (state.view.left < timeTolerance) state.view.left = 0;
  state.lastPlayer = { ...at(state.elapsed - start) };
}
