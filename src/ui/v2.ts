import type { Actor, Command, View } from "../shared/types";
import {
  difficulties,
  alertThresholds,
  type Area,
  type RunInfo,
  type Config as V2Config,
  type Level as V2Level,
  type Difficulty as V2Difficulty,
} from "../shared/v2";
export type { Area, RunInfo, V2Level, V2Config, V2Difficulty };
export type { Site, Task, Place, Outcome } from "../shared/v2";
export type V2View = View;
export type V2Command = Command;
export type V2Actor = Actor;
export type V2Alert = View["alerts"][number];
export function isV2View(
  view: View | V2View | null | undefined,
): view is V2View & { run: RunInfo } {
  return Boolean(
    view && "run" in view && view.run && typeof view.run.area === "string",
  );
}

export const AREA_LABELS: Readonly<Record<Area, string>> = {
  first: "First Floor",
  ground: "Ground Floor",
  terrace: "Terrace",
  compound: "Compound",
  venue: "Wedding Venue",
};

export interface ChapterMeta {
  readonly id: V2Level;
  readonly order: number;
  readonly title: string;
  readonly situation: string;
  readonly destination: string;
  readonly objective: string;
  readonly arjunMessage: string;
  readonly playerReply: string;
  readonly playableInSlice: boolean;
  readonly implemented: boolean;
  readonly unlockRequirement: string;
}

export const CAMPAIGN_CHAPTERS: readonly ChapterMeta[] = [
  {
    id: "home",
    order: 1,
    title: "Home Alone-ish",
    situation: "Amma and your sibling are home. Side gate is open.",
    destination: "Outside the side gate",
    objective: "Reach Arjun with your college ID before 5:45 PM.",
    arjunMessage:
      "Bro I'm near the side gate. Grab your college ID and come fast!",
    playerReply: "Two minutes da. Almost there.",
    playableInSlice: false,
    implemented: true,
    unlockRequirement: "Available in complete campaign",
  },
  {
    id: "weekend",
    order: 2,
    title: "The Weekend",
    situation:
      "Full house and compound. Amma, Appa, sibling, watchman and dog.",
    destination: "Apartment gate → Street",
    objective: "Secure ticket or Arjun's help and cross the gate by 5:45 PM.",
    arjunMessage:
      "Bro we're all here. Grab your wallet or call me—15 mins left!",
    playerReply: "Two minutes da. Almost there.",
    playableInSlice: true,
    implemented: true,
    unlockRequirement: "Win Home Alone-ish to unlock",
  },
  {
    id: "invasion",
    order: 3,
    title: "The Relative Invasion",
    situation:
      "Chithi reports sightings, Paati needs help, guest room occupied.",
    destination: "Street before evening tea",
    objective: "Recover your phone and leave before tea is served.",
    arjunMessage:
      "Bro don't get trapped in Chithi's interrogation. Leave before tea!",
    playerReply: "Finding my phone, two minutes!",
    playableInSlice: false,
    implemented: true,
    unlockRequirement: "Win The Weekend to unlock",
  },
  {
    id: "results",
    order: 4,
    title: "The Results Have Been Published",
    situation: "Appa starts searching immediately. Study decoy buys time.",
    destination: "Tuition pickup point",
    objective: "Collect your marksheet and reach the tuition pickup.",
    arjunMessage:
      "Results link is live! Grab your marksheet and run to pickup!",
    playerReply: "Staging my desk right now.",
    playableInSlice: false,
    implemented: true,
    unlockRequirement: "Win The Relative Invasion to unlock",
  },
  {
    id: "function",
    order: 5,
    title: "The Family Function",
    situation: "15 relatives, shifting crowds, and surprise deliveries.",
    destination: "Waiting auto outside",
    objective: "Retrieve the gift bag and catch your ride.",
    arjunMessage:
      "Auto meter is running outside. Get the gift bag and slip out!",
    playerReply: "Dodging three uncles, almost there.",
    playableInSlice: false,
    implemented: true,
    unlockRequirement: "Win The Results Have Been Published to unlock",
  },
  {
    id: "midnight",
    order: 6,
    title: "The Midnight Escape",
    situation: "Darkness, creaky stairs, power cut, and loud phone alerts.",
    destination: "Quiet street past the gate",
    objective: "Retrieve keys and cross the gate without waking the household.",
    arjunMessage:
      "Late show starts in 15. Watch the creaky stairs and silence your phone.",
    playerReply: "Keys first. Silent mode on.",
    playableInSlice: false,
    implemented: true,
    unlockRequirement: "Win The Family Function to unlock",
  },
  {
    id: "wedding",
    order: 7,
    title: "The Great Indian Wedding",
    situation: "Dressing rooms, stage, catering lane, and crowded parking.",
    destination: "Departing car in parking",
    objective: "Collect the invitation and reach the departing car.",
    arjunMessage:
      "Car is pulling out of the mandapam parking! Grab the invite!",
    playerReply: "Cutting through the catering lane!",
    playableInSlice: false,
    implemented: true,
    unlockRequirement: "Win The Midnight Escape to unlock",
  },
];

export const CHAPTER_BY_ID: Readonly<Record<V2Level, ChapterMeta>> =
  Object.fromEntries(CAMPAIGN_CHAPTERS.map((c) => [c.id, c])) as Record<
    V2Level,
    ChapterMeta
  >;

export interface DifficultyMeta {
  readonly id: V2Difficulty;
  readonly label: string;
  readonly weekendSeconds: number;
  readonly sightTiles: number;
  readonly suspicionMultiplier: number;
  readonly effectSummary: string;
}

export const DIFFICULTY_OPTIONS: readonly DifficultyMeta[] = (
  Object.keys(difficulties) as V2Difficulty[]
).map((id) => {
  const { name, seconds, vision, gain } = difficulties[id];
  return {
    id,
    label: name,
    weekendSeconds: seconds,
    sightTiles: vision,
    suspicionMultiplier: gain,
    effectSummary: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} budget • ${vision}-tile sight • ${gain}× suspicion${id === "parents" ? " • sharper hearing" : ""}`,
  };
});
export const DIFFICULTY_BY_ID: Readonly<Record<V2Difficulty, DifficultyMeta>> =
  Object.fromEntries(DIFFICULTY_OPTIONS.map((d) => [d.id, d])) as Record<
    V2Difficulty,
    DifficultyMeta
  >;

export type HouseholdAlertBand =
  "routine" | "investigate" | "question" | "search" | "lockdown" | "busted";

export interface HouseholdAlertMeta {
  readonly id: HouseholdAlertBand;
  readonly label: string;
  readonly sublabel: string;
  readonly icon: string;
  readonly min: number;
}

export const HOUSEHOLD_ALERT_BANDS: Readonly<
  Record<HouseholdAlertBand, HouseholdAlertMeta>
> = {
  routine: {
    id: "routine",
    label: "ROUTINE",
    sublabel: "Normal household",
    icon: "/ui/icons/status-relaxed.svg",
    min: alertThresholds.routine,
  },
  investigate: {
    id: "investigate",
    label: "INVESTIGATE",
    sublabel: "Checking noise",
    icon: "/ui/icons/status-noticeable.svg",
    min: alertThresholds.investigate,
  },
  question: {
    id: "question",
    label: "QUESTION",
    sublabel: "Asking around",
    icon: "/ui/icons/status-investigating.svg",
    min: alertThresholds.question,
  },
  search: {
    id: "search",
    label: "SEARCH",
    sublabel: "Active room sweeps",
    icon: "/ui/icons/status-high.svg",
    min: alertThresholds.search,
  },
  lockdown: {
    id: "lockdown",
    label: "GUARD EXITS",
    sublabel: "Gates watched",
    icon: "/ui/icons/status-critical.svg",
    min: alertThresholds.lockdown,
  },
  busted: {
    id: "busted",
    label: "BUSTED",
    sublabel: "Family meeting",
    icon: "/ui/icons/status-critical.svg",
    min: alertThresholds.busted,
  },
};

export function resolveHouseholdAlertBand(
  householdAlert: number,
  previous: HouseholdAlertBand | null,
  hysteresis = 2.5,
): HouseholdAlertBand {
  const v = Math.max(
    0,
    Math.min(100, Number.isFinite(householdAlert) ? householdAlert : 0),
  );
  if (v >= 100) return "busted";

  const raw = (x: number): HouseholdAlertBand => {
    if (x >= alertThresholds.lockdown) return "lockdown";
    if (x >= alertThresholds.search) return "search";
    if (x >= alertThresholds.question) return "question";
    if (x >= alertThresholds.investigate) return "investigate";
    return "routine";
  };

  const next = raw(v);
  if (!previous || previous === "busted" || next === previous) return next;

  const order: HouseholdAlertBand[] = [
    "routine",
    "investigate",
    "question",
    "search",
    "lockdown",
    "busted",
  ];
  if (order.indexOf(next) > order.indexOf(previous)) return next;

  const threshold = HOUSEHOLD_ALERT_BANDS[previous].min;
  if (v > threshold - hysteresis) return previous;
  return next;
}

export const V2_CUE_CAPTIONS: Readonly<
  Record<string, { tag: string; priority: "high" | "normal" | "low" }>
> = {
  bark: { tag: "DOG BARKING", priority: "high" },
  ring: { tag: "PHONE / DOORBELL", priority: "high" },
  clatter: { tag: "LOUD CLATTER", priority: "high" },
  report: { tag: "SIGHTING REPORTED", priority: "high" },
  search: { tag: "HOUSEHOLD SEARCHING", priority: "high" },
  spotted: { tag: "SPOTTED", priority: "high" },
  betrayal: { tag: "CONTRACT TERMINATED", priority: "high" },
  win: { tag: "ESCAPED", priority: "high" },
  loss: { tag: "CAUGHT", priority: "high" },
  travel: { tag: "FLOOR CHANGE", priority: "normal" },
  permission: { tag: "PERMISSION GRANTED", priority: "normal" },
  deal: { tag: "DEAL MADE", priority: "normal" },
  step: { tag: "FOOTSTEPS", priority: "low" },
};
