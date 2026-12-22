import { balance } from "../shared/config";
import type { Frame, Grid } from "../shared/types";
import {
  activeContract,
  applyBuyout,
  canBuyOut,
  canIntroduceChithi,
  contractExpiry,
  introduceChithi,
  type ContractTicket,
} from "./contract";
import { face, guestOpening, transition } from "./intelligence";
import { timeTolerance } from "./perception";
import { alert, type SimState } from "./state";

// Per-run PRNG for deterministic director tie-breaking.
export function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 0x100000000;
  };
}

export const directorTuning = {
  opening: 15,
  cooldown: 25,
  budget: 2,
  decisionInterval: 1,
  historySeconds: 8,
  diagnosticsLimit: 12,
  visitTimeLeft: 12,
  visitContractTime: 2,
  demoDelay: 2,
  encounterDwell: 0.5,
  directEncounterAge: 2,
  cricketPressure: 60,
  recoveryPressure: 40,
  recoveryRise: 12,
  cricketDuration: 8,
  tv: { x: 14, y: 10 },
  idleThreshold: 12,
  reminderDuration: 5,
  urgentTimeLeft: 45,
  repeatPenalty: 3,
  score: {
    visitBase: 7,
    visitPressureScale: 30,
    cricketBase: 4,
    cricketPressureScale: 20,
    cricketTrendScale: 10,
    cricketRisk: 2,
    reminderBase: 3,
    carryingBonus: 2,
    contextWeight: 1,
  },
  suggestionLifetime: 1.5,
  flavourLimit: 90,
} as const;

type EventId = "relative_visit" | "cricket" | "chore_reminder" | "none";
type AppliedEvent = Exclude<EventId, "none">;
type DecisionMode = "ordinary" | "demo";
type Sample = { at: number; gait: Frame["gait"]; pressure: number };
type Decision = Readonly<{
  id: number;
  at: number;
  mode: DecisionMode;
  allowed: readonly EventId[];
  contract?: ContractTicket;
}>;
type Applied = {
  id: AppliedEvent;
  at: number;
  reason: string;
  evidence: DecisionContext;
};
type DecisionContext = {
  remaining: number;
  pressure: number;
  trend: number;
  sprintShare: number;
  crouchShare: number;
  idleFor: number;
  recentClatter: boolean;
  recentGateAttempt: boolean;
  carryingLunchbox: boolean;
  chorePending: boolean;
  contractActive: boolean;
  relativeVisited: boolean;
};
type DecisionLog = {
  decision: Decision;
  event: EventId;
  result: "applied" | "none" | "rejected";
};

export function createDirectorState() {
  return {
    samples: [] as Sample[],
    applied: [] as Applied[],
    decisions: [] as DecisionLog[],
    sequence: 0,
    pending: undefined as Decision | undefined,
    nextOrdinaryAt: directorTuning.opening as number,
    nextDemoAt: 0,
    idleSince: 0 as number | undefined,
    lastClatterAt: -Infinity,
    lastGateAttemptAt: -Infinity,
    cricketUntil: 0,
    reminderUntil: 0,
    encounter: undefined as
      { ticket: ContractTicket; dueAt: number } | undefined,
  };
}

function remaining(state: SimState) {
  return balance.seconds[state.settings.difficulty] - state.elapsed;
}

function playing(state: SimState) {
  return (
    state.view.phase === "playing" &&
    state.view.suspicion < 100 &&
    remaining(state) > timeTolerance
  );
}

function context(state: SimState): DecisionContext {
  const { director, view, elapsed } = state;
  const samples = director.samples;
  const share = (gait: Frame["gait"]) =>
    samples.filter((sample) => sample.gait === gait).length /
    Math.max(1, samples.length);
  return {
    remaining: remaining(state),
    pressure: view.suspicion,
    trend: view.suspicion - (samples[0]?.pressure ?? view.suspicion),
    sprintShare: share("run"),
    crouchShare: share("crouch"),
    idleFor:
      director.idleSince === undefined ? 0 : elapsed - director.idleSince,
    recentClatter:
      elapsed - director.lastClatterAt <= directorTuning.historySeconds,
    recentGateAttempt:
      elapsed - director.lastGateAttemptAt <= directorTuning.historySeconds,
    carryingLunchbox: view.items.includes("lunchbox"),
    chorePending: !view.items.includes("washed"),
    contractActive: activeContract(state) !== undefined,
    relativeVisited: state.chithiVisited,
  };
}

function appa(state: SimState) {
  return state.family.find(({ actor }) => actor.id === "appa");
}

export function cricketActive(state: SimState) {
  return state.elapsed + timeTolerance < state.director.cricketUntil;
}

export function focusCricket(npc: NonNullable<ReturnType<typeof appa>>) {
  transition(npc, "distracted", npc.actor.pos);
  face(npc.actor, directorTuning.tv);
}

function cooldownEnd(state: SimState) {
  const last = state.director.applied.at(-1);
  return last ? last.at + directorTuning.cooldown : 0;
}

function hasBudget(state: SimState) {
  return state.director.applied.length < directorTuning.budget;
}

function eligibleVisit(state: SimState, grid: Grid) {
  const ticket = activeContract(state);
  return ticket &&
    canIntroduceChithi(state, ticket) &&
    grid.stepOK(guestOpening, guestOpening) &&
    remaining(state) + timeTolerance >= directorTuning.visitTimeLeft &&
    contractExpiry(state) - state.elapsed + timeTolerance >=
      directorTuning.visitContractTime
    ? ticket
    : undefined;
}

export function legalEvents(
  state: SimState,
  grid: Grid,
  mode: DecisionMode = "ordinary",
): EventId[] {
  const options: EventId[] = ["none"];
  if (
    !playing(state) ||
    !hasBudget(state) ||
    state.elapsed + timeTolerance < cooldownEnd(state)
  )
    return options;
  const visit = eligibleVisit(state, grid);
  if (mode === "demo") {
    if (
      state.settings.demo &&
      visit &&
      state.elapsed + timeTolerance >=
        visit.purchasedAt + directorTuning.demoDelay
    )
      options.push("relative_visit");
    return options;
  }
  if (state.elapsed + timeTolerance < directorTuning.opening) return options;
  // The authored demo holds its reserved visit until the two-second cue.
  if (state.settings.demo && visit) return options;
  if (visit) options.push("relative_visit");

  const evidence = context(state);
  const observer = appa(state);
  const difficultRecovery =
    evidence.pressure >= directorTuning.recoveryPressure &&
    evidence.trend >= directorTuning.recoveryRise;
  if (
    observer &&
    observer.mode !== "question" &&
    observer.mode !== "investigate" &&
    !cricketActive(state) &&
    (evidence.pressure > directorTuning.cricketPressure || difficultRecovery)
  )
    options.push("cricket");
  if (
    evidence.chorePending &&
    evidence.idleFor + timeTolerance >= directorTuning.idleThreshold &&
    !state.director.applied.some(({ id }) => id === "chore_reminder")
  )
    options.push("chore_reminder");
  return options;
}

export function openDecision(
  state: SimState,
  grid: Grid,
  mode: DecisionMode = "ordinary",
) {
  const decision: Decision = Object.freeze({
    id: ++state.director.sequence,
    at: state.elapsed,
    mode,
    allowed: Object.freeze(legalEvents(state, grid, mode)),
    contract: activeContract(state),
  });
  state.director.pending = decision;
  return decision;
}

export function localSelection(state: SimState, decision: Decision): EventId {
  if (decision.mode === "demo")
    return decision.allowed.includes("relative_visit")
      ? "relative_visit"
      : "none";
  const evidence = context(state);
  const risk = evidence.sprintShare + evidence.crouchShare;
  const weight = directorTuning.score;
  const urgent =
    evidence.remaining < directorTuning.urgentTimeLeft
      ? weight.contextWeight
      : 0;
  const scores: Record<EventId, number> = {
    none: 0,
    relative_visit:
      weight.visitBase -
      evidence.pressure / weight.visitPressureScale -
      risk -
      urgent,
    cricket:
      weight.cricketBase +
      evidence.pressure / weight.cricketPressureScale +
      Math.max(0, evidence.trend) / weight.cricketTrendScale +
      weight.cricketRisk * risk +
      weight.contextWeight *
        (Number(evidence.recentClatter) + Number(evidence.recentGateAttempt)) +
      urgent,
    chore_reminder:
      weight.reminderBase +
      weight.carryingBonus * Number(evidence.carryingLunchbox) +
      urgent,
  };
  for (const event of state.director.applied)
    scores[event.id] -= directorTuning.repeatPenalty;
  const best = Math.max(...decision.allowed.map((event) => scores[event]));
  const tied = decision.allowed.filter((event) => scores[event] === best);
  return tied.length === 1
    ? tied[0]
    : tied[Math.floor(state.random() * tied.length)];
}

function record(state: SimState, entry: DecisionLog) {
  const log = state.director.decisions;
  if (log.length === directorTuning.diagnosticsLimit) log.shift();
  log.push(entry);
}

export function applyDecision(
  state: SimState,
  grid: Grid,
  decision: Decision,
  suggestion: { event: EventId; line?: string },
): boolean {
  const { director } = state;
  if (director.pending !== decision) return false;
  director.pending = undefined;
  const { event, line } = suggestion;
  if (
    !playing(state) ||
    state.elapsed - decision.at > directorTuning.suggestionLifetime ||
    !decision.allowed.includes(event) ||
    !legalEvents(state, grid, decision.mode).includes(event) ||
    (decision.mode === "demo" && line !== undefined) ||
    (line !== undefined &&
      (typeof line !== "string" ||
        line.length > directorTuning.flavourLimit ||
        /[\u0000-\u001f\u007f]/.test(line)))
  ) {
    record(state, { decision, event, result: "rejected" });
    return false;
  }
  if (event === "none") {
    record(state, { decision, event, result: "none" });
    return true;
  }
  const evidence = context(state);
  let reason: string;
  if (event === "relative_visit") {
    if (
      !decision.contract ||
      !introduceChithi(state, grid, decision.contract)
    ) {
      record(state, { decision, event, result: "rejected" });
      return false;
    }
    reason = "Chithi arrived while your sibling was busy.";
  } else if (event === "cricket") {
    const observer = appa(state);
    if (!observer) return false;
    director.cricketUntil = state.elapsed + directorTuning.cricketDuration;
    focusCricket(observer);
    reason =
      "Appa is watching the last ball. You have a little breathing room.";
    alert(state, "deal", reason);
  } else {
    director.reminderUntil = state.elapsed + directorTuning.reminderDuration;
    reason = "Amma reminds you about your lunchbox.";
    alert(state, "deal", reason);
  }
  if (line?.trim()) alert(state, "deal", line.trim());
  director.applied.push({ id: event, at: state.elapsed, reason, evidence });
  record(state, { decision, event, result: "applied" });
  return true;
}

export function directorObjective(state: SimState) {
  if (
    state.view.phase === "playing" &&
    state.elapsed + timeTolerance < state.director.reminderUntil &&
    !state.view.items.includes("washed")
  )
    return state.view.items.includes("lunchbox")
      ? "Amma's reminder • Wash the lunchbox at the sink"
      : "Amma's reminder • Pick up the lunchbox in the bedroom";
  return state.view.objective;
}

export function setDirectorGait(state: SimState, gait: Frame["gait"]) {
  if (gait === "idle") state.director.idleSince ??= state.elapsed;
  else state.director.idleSince = undefined;
}

export function syncEncounter(state: SimState, grid: Grid) {
  const { director } = state;
  const ticket = activeContract(state);
  if (
    !ticket ||
    !canBuyOut(state, grid, ticket) ||
    (state.settings.level === "invasion" &&
      state.elapsed + timeTolerance <
        ticket.purchasedAt + directorTuning.directEncounterAge)
  ) {
    director.encounter = undefined;
  } else if (director.encounter?.ticket !== ticket) {
    director.encounter = {
      ticket,
      dueAt: state.elapsed + directorTuning.encounterDwell,
    };
  }
}

export function observeDirector(
  state: SimState,
  grid: Grid,
  gait: Frame["gait"],
) {
  const { samples } = state.director;
  const cutoff = state.elapsed - directorTuning.historySeconds;
  while (samples.length && samples[0].at <= cutoff + timeTolerance)
    samples.shift();
  samples.push({ at: state.elapsed, gait, pressure: state.view.suspicion });
  syncEncounter(state, grid);
}

function demoBoundary(state: SimState, grid: Grid) {
  if (
    !state.settings.demo ||
    !hasBudget(state) ||
    state.chithiVisited ||
    !playing(state)
  )
    return Infinity;
  const ticket = eligibleVisit(state, grid);
  return ticket
    ? Math.max(
        ticket.purchasedAt + directorTuning.demoDelay,
        cooldownEnd(state),
        state.director.nextDemoAt,
      )
    : Infinity;
}

export function directorBoundary(state: SimState, grid: Grid) {
  if (!playing(state)) return Infinity;
  const { director } = state;
  return Math.min(
    hasBudget(state)
      ? Math.max(director.nextOrdinaryAt, cooldownEnd(state))
      : Infinity,
    demoBoundary(state, grid),
    director.encounter?.dueAt ?? Infinity,
    director.cricketUntil || Infinity,
    director.reminderUntil || Infinity,
  );
}

export function processDirector(state: SimState, grid: Grid) {
  if (!playing(state)) return;
  const { director, elapsed } = state;
  const due = (at: number) => at <= elapsed + timeTolerance;
  if (director.cricketUntil && due(director.cricketUntil)) {
    director.cricketUntil = 0;
    const observer = appa(state);
    if (observer?.mode === "distracted" && !observer.distraction)
      transition(observer, "return", observer.home);
  }
  if (director.reminderUntil && due(director.reminderUntil))
    director.reminderUntil = 0;
  syncEncounter(state, grid);
  if (director.encounter && due(director.encounter.dueAt)) {
    applyBuyout(state, grid, director.encounter.ticket);
    director.encounter = undefined;
  }
  if (due(demoBoundary(state, grid))) {
    director.nextDemoAt = elapsed + directorTuning.decisionInterval;
    const decision = openDecision(state, grid, "demo");
    applyDecision(state, grid, decision, {
      event: localSelection(state, decision),
    });
    syncEncounter(state, grid);
  }
  if (
    hasBudget(state) &&
    due(Math.max(director.nextOrdinaryAt, cooldownEnd(state)))
  ) {
    director.nextOrdinaryAt = elapsed + directorTuning.decisionInterval;
    const decision = openDecision(state, grid);
    applyDecision(state, grid, decision, {
      event: localSelection(state, decision),
    });
    syncEncounter(state, grid);
  }
}
