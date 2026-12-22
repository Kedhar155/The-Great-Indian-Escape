import { cricketActive, focusCricket } from "./director";
import { interruptSiblingContract } from "./contract";
import { balance } from "../shared/config";
import type { Frame, Grid, Point } from "../shared/types";
import {
  actorName,
  ammaRoutine,
  face,
  householdTuning,
  moveTowardGoal,
  observe,
  ticks,
  transition,
  type Intelligence,
} from "./intelligence";
import {
  hears,
  sees,
  timeTolerance,
  type SoundEvent,
  type SoundSource,
} from "./perception";
import { alert, type SimState } from "./state";

function observers(state: SimState) {
  return state.family.filter(({ actor }) => actor.id !== "sibling");
}

function visible(
  state: SimState,
  npc: Intelligence,
  player: Point,
  grid: Grid,
) {
  return sees(
    npc.actor,
    player,
    grid,
    balance.vision[state.settings.difficulty],
  );
}

export function witnesses(state: SimState, player: Point, grid: Grid) {
  return observers(state).filter((npc) => visible(state, npc, player, grid));
}

export function refreshSuspicion(state: SimState) {
  const { view } = state;
  view.suspicion = Math.max(
    0,
    ...observers(state).map(({ actor }) => actor.suspicion),
  );
  view.peak = Math.max(view.peak, view.suspicion);
}

function addSuspicion(
  state: SimState,
  npc: Intelligence,
  gain: number,
  at: number,
) {
  const next =
    npc.actor.suspicion + gain * balance.gain[state.settings.difficulty];
  npc.actor.suspicion = next >= 100 - timeTolerance ? 100 : next;
  npc.lastGainAt = at;
}

export function witnessExit(state: SimState, npc: Intelligence, player: Point) {
  addSuspicion(state, npc, balance.suspicion.gate, state.elapsed);
  npc.lastSeen = { pos: { ...player }, at: state.elapsed };
  observe(npc, "exit", player, state.elapsed);
  face(npc.actor, player);
}

export function hearSound(
  state: SimState,
  grid: Grid,
  source: SoundSource,
  pos: Point,
  radius: number,
) {
  if (source === "clatter") state.director.lastClatterAt = state.elapsed;
  const sound: SoundEvent = {
    id: ++state.soundId,
    at: Math.max(state.elapsed, state.householdTick * balance.think),
    source,
    pos: { ...pos },
    radius,
  };
  if (source === "footstep")
    alert(state, "step", "", { pos: sound.pos, radius });
  const heard = deliverSound(state, grid, sound);
  if (source === "clatter") {
    refreshSuspicion(state);
    alert(
      state,
      "clatter",
      heard.length
        ? `Tumbler clatter! ${heard.join(" and ")} heard it.`
        : "Tumbler clatter! Nobody was close enough to hear.",
      { pos: sound.pos, radius },
    );
  }
}

export function deliverSound(state: SimState, grid: Grid, sound: SoundEvent) {
  const names: string[] = [];
  for (const npc of observers(state)) {
    if (sound.id <= npc.lastSoundId) continue;
    // The simulation publishes sounds synchronously in increasing ID order.
    npc.lastSoundId = sound.id;
    if (!hears(npc.actor, sound, grid)) continue;
    names.push(actorName(npc.actor.id));
    if (sound.source === "clatter") {
      if (npc.actor.id === "appa") interruptSiblingContract(state);
      addSuspicion(state, npc, balance.suspicion.clatter, sound.at);
    }
    if (
      sound.source === "footstep" &&
      npc.distraction &&
      !(npc.actor.id === "appa" && cricketActive(state)) &&
      state.householdTick < npc.distraction.until
    )
      continue;
    const previous = npc.mode;
    observe(npc, sound.source, sound.pos, sound.at);
    if (sound.source === "footstep" && previous !== npc.mode)
      alert(state, "deal", `${actorName(npc.actor.id)} heard footsteps.`);
  }
  return names;
}

function appaRoutine(state: SimState, npc: Intelligence) {
  const age = state.householdTick - npc.routineSince;
  const warningStart = ticks(householdTuning.appaTV);
  const hallStart = warningStart + ticks(householdTuning.appaWarning);
  const returnWarning = hallStart + ticks(householdTuning.appaHall);
  const tvAgain = returnWarning + ticks(householdTuning.appaWarning);
  if (age === warningStart)
    alert(
      state,
      "deal",
      "Appa is about to look away from the TV and check the hall.",
    );
  if (age === returnWarning)
    alert(state, "deal", "Appa is about to turn back to the TV.");
  if (age === hallStart) npc.actor.facingDeg = 90;
  if (age >= tvAgain) {
    npc.actor.facingDeg = npc.homeFacing;
    npc.routineSince = state.householdTick;
  }
}

function advanceActor(state: SimState, npc: Intelligence, grid: Grid) {
  const tick = state.householdTick;
  if (npc.mode === "investigate" || npc.mode === "question") {
    if (tick * balance.think + timeTolerance < npc.investigateUntil) {
      if (
        npc.mode === "investigate" &&
        moveTowardGoal(npc, grid) &&
        npc.observation
      )
        face(npc.actor, npc.observation.pos);
      return;
    }
    transition(npc, "return", npc.home);
  }
  if (npc.actor.id === "appa" && cricketActive(state)) {
    focusCricket(npc);
    return;
  }
  if (npc.distraction && tick < npc.distraction.until) {
    transition(npc, "distracted", npc.distraction.goal);
    if (npc.distraction.lookAt) face(npc.actor, npc.distraction.lookAt);
    else moveTowardGoal(npc, grid);
    return;
  }
  if (npc.mode === "distracted") transition(npc, "return", npc.home);
  npc.distraction = undefined;

  if (npc.mode === "return") {
    if (!moveTowardGoal(npc, grid)) return;
    transition(npc, "routine", npc.home);
    npc.routineSince = tick;
    npc.routineWaypoint = 0;
    npc.waypointSince = undefined;
    npc.actor.facingDeg = npc.homeFacing;
  }
  if (npc.actor.id === "amma") ammaRoutine(npc, grid, tick);
  if (npc.actor.id === "appa") appaRoutine(state, npc);
}

export function updateFamily(state: SimState, frame: Frame, grid: Grid) {
  const now = ++state.householdTick * balance.think;
  const unusualMovement = frame.gait === "run" || frame.gait === "crouch";
  const inEntry =
    !state.view.permission && grid.roomAt(frame.player) === "Entry";
  const cause = inEntry ? "entry" : unusualMovement ? "movement" : undefined;
  const seen = new Set(witnesses(state, frame.player, grid));

  for (const npc of seen) {
    npc.lastSeen = { pos: { ...frame.player }, at: now };
    if (!cause) continue;
    if (npc.continuousCause !== cause) {
      const reason = inEntry
        ? "lingering in the entry"
        : frame.gait === "run"
          ? "running"
          : "crouching";
      alert(state, "spotted", `${actorName(npc.actor.id)} saw you ${reason}.`);
    }
    observe(
      npc,
      "sight",
      frame.player,
      now,
      npc.actor.id === "appa" && cricketActive(state),
    );
  }

  for (const npc of state.family) advanceActor(state, npc, grid);
  for (const npc of observers(state)) {
    npc.continuousCause = seen.has(npc) ? cause : undefined;
    if (npc.continuousCause) {
      addSuspicion(
        state,
        npc,
        balance.suspicion[npc.continuousCause] * balance.think,
        now,
      );
      continue;
    }
    const decayTime =
      now -
      Math.max(now - balance.think, npc.lastGainAt + balance.suspicion.quiet);
    if (decayTime > timeTolerance)
      npc.actor.suspicion = Math.max(
        0,
        npc.actor.suspicion - decayTime * balance.suspicion.decay,
      );
  }
  refreshSuspicion(state);
}
