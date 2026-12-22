/**
 * PERMISSION DENIED — THE GREAT INDIAN ESCAPE 2.0
 * Forward-Compatible v2 Contract Types, Campaign Metadata & Household Alert States (P3)
 *
 * Consumes src/shared/types.ts directly and defines optional v2 extensions so
 * src/ui compiles cleanly against current P1 shared types AND upgrades seamlessly
 * when P1 lands src/shared/v2.ts.
 */

import type {
  Actor,
  Command,
  Config,
  Difficulty,
  Level,
  Point,
  View,
} from "../shared/types";

export type Area = "first" | "ground" | "terrace" | "compound" | "venue";
export type Place = Point & { area: Area };
export type Site = { id: string; kind: string; at: Place; label: string };
export type Task = { id: string; label: string; done: boolean; optional: boolean };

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
  area: Area;
  player: Place;
  household: number;
  tasks: Task[];
  sites: Site[];
  hidden: boolean;
  answerSeconds?: number;
  outcome?: Outcome;
};

export type V2Level =
  | Level
  | "results"
  | "function"
  | "midnight"
  | "wedding";

export type V2Difficulty = Difficulty | "parents";

export type V2Config = Omit<Config, "level" | "difficulty"> & {
  level: V2Level;
  difficulty: V2Difficulty;
};

export type V2Actor = Actor & { area?: Area };
export type V2Alert = View["alerts"][number] & { area?: Area };

export type V2View = Omit<View, "actors" | "alerts"> & {
  actors: V2Actor[];
  alerts: V2Alert[];
  run?: RunInfo;
};

export type V2Command =
  | Command
  | { type: "start"; config: V2Config }
  | { type: "menu" };

export function isV2View(view: View | V2View | null | undefined): view is V2View & { run: RunInfo } {
  return Boolean(view && "run" in view && view.run && typeof view.run.area === "string");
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
    arjunMessage: "Bro I'm near the side gate. Grab your college ID and come fast!",
    playerReply: "Two minutes da. Almost there.",
    playableInSlice: false,
    implemented: false,
    unlockRequirement: "Available in complete campaign",
  },
  {
    id: "weekend",
    order: 2,
    title: "The Weekend",
    situation: "Full house and compound. Amma, Appa, sibling, watchman and dog.",
    destination: "Apartment gate → Street",
    objective: "Secure ticket or Arjun's help and cross the gate by 5:45 PM.",
    arjunMessage: "Bro we're all here. Grab your wallet or call me—15 mins left!",
    playerReply: "Two minutes da. Almost there.",
    playableInSlice: true,
    implemented: true,
    unlockRequirement: "Win Home Alone-ish to unlock",
  },
  {
    id: "invasion",
    order: 3,
    title: "The Relative Invasion",
    situation: "Chithi reports sightings, Paati needs help, guest room occupied.",
    destination: "Street before evening tea",
    objective: "Recover your phone and leave before tea is served.",
    arjunMessage: "Bro don't get trapped in Chithi's interrogation. Leave before tea!",
    playerReply: "Finding my phone, two minutes!",
    playableInSlice: false,
    implemented: false,
    unlockRequirement: "Win The Weekend to unlock",
  },
  {
    id: "results",
    order: 4,
    title: "The Results Have Been Published",
    situation: "Appa starts searching immediately. Study decoy buys time.",
    destination: "Tuition pickup point",
    objective: "Collect your marksheet and reach the tuition pickup.",
    arjunMessage: "Results link is live! Grab your marksheet and run to pickup!",
    playerReply: "Staging my desk right now.",
    playableInSlice: false,
    implemented: false,
    unlockRequirement: "Win The Relative Invasion to unlock",
  },
  {
    id: "function",
    order: 5,
    title: "The Family Function",
    situation: "15 relatives, shifting crowds, and surprise deliveries.",
    destination: "Waiting auto outside",
    objective: "Retrieve the gift bag and catch your ride.",
    arjunMessage: "Auto meter is running outside. Get the gift bag and slip out!",
    playerReply: "Dodging three uncles, almost there.",
    playableInSlice: false,
    implemented: false,
    unlockRequirement: "Win The Results Have Been Published to unlock",
  },
  {
    id: "midnight",
    order: 6,
    title: "The Midnight Escape",
    situation: "Darkness, creaky stairs, power cut, and loud phone alerts.",
    destination: "Quiet street past the gate",
    objective: "Retrieve keys and cross the gate without waking the household.",
    arjunMessage: "Late show starts in 15. Watch the creaky stairs and silence your phone.",
    playerReply: "Keys first. Silent mode on.",
    playableInSlice: false,
    implemented: false,
    unlockRequirement: "Win The Family Function to unlock",
  },
  {
    id: "wedding",
    order: 7,
    title: "The Great Indian Wedding",
    situation: "Dressing rooms, stage, catering lane, and crowded parking.",
    destination: "Departing car in parking",
    objective: "Collect the invitation and reach the departing car.",
    arjunMessage: "Car is pulling out of the mandapam parking! Grab the invite!",
    playerReply: "Cutting through the catering lane!",
    playableInSlice: false,
    implemented: false,
    unlockRequirement: "Win The Midnight Escape to unlock",
  },
];

export const CHAPTER_BY_ID: Readonly<Record<V2Level, ChapterMeta>> = Object.fromEntries(
  CAMPAIGN_CHAPTERS.map((c) => [c.id, c]),
) as Record<V2Level, ChapterMeta>;

export interface DifficultyMeta {
  readonly id: V2Difficulty;
  readonly label: string;
  readonly weekendSeconds: number;
  readonly sightTiles: number;
  readonly suspicionMultiplier: number;
  readonly effectSummary: string;
}

export const DIFFICULTY_OPTIONS: readonly DifficultyMeta[] = [
  {
    id: "easy",
    label: "Easy",
    weekendSeconds: 360,
    sightTiles: 4,
    suspicionMultiplier: 0.7,
    effectSummary: "6:00 budget • 4-tile sight • 0.7× suspicion",
  },
  {
    id: "medium",
    label: "Normal",
    weekendSeconds: 300,
    sightTiles: 5,
    suspicionMultiplier: 1.0,
    effectSummary: "5:00 budget • 5-tile sight • 1.0× suspicion",
  },
  {
    id: "hard",
    label: "Hard",
    weekendSeconds: 245,
    sightTiles: 6,
    suspicionMultiplier: 1.3,
    effectSummary: "4:05 budget • 6-tile sight • 1.3× suspicion",
  },
  {
    id: "parents",
    label: "Indian Parents",
    weekendSeconds: 210,
    sightTiles: 6,
    suspicionMultiplier: 1.5,
    effectSummary: "3:30 budget • 6-tile sight • 1.5× suspicion • sharper hearing",
  },
];

export const DIFFICULTY_BY_ID: Readonly<Record<V2Difficulty, DifficultyMeta>> =
  Object.fromEntries(DIFFICULTY_OPTIONS.map((d) => [d.id, d])) as Record<
    V2Difficulty,
    DifficultyMeta
  >;

export type HouseholdAlertBand =
  | "routine"
  | "investigate"
  | "question"
  | "search"
  | "lockdown"
  | "busted";

export interface HouseholdAlertMeta {
  readonly id: HouseholdAlertBand;
  readonly label: string;
  readonly sublabel: string;
  readonly icon: string;
  readonly min: number;
}

export const HOUSEHOLD_ALERT_BANDS: Readonly<Record<HouseholdAlertBand, HouseholdAlertMeta>> = {
  routine: {
    id: "routine",
    label: "ROUTINE",
    sublabel: "Normal household",
    icon: "/ui/icons/status-relaxed.svg",
    min: 0,
  },
  investigate: {
    id: "investigate",
    label: "INVESTIGATE",
    sublabel: "Checking noise",
    icon: "/ui/icons/status-noticeable.svg",
    min: 21,
  },
  question: {
    id: "question",
    label: "QUESTION",
    sublabel: "Asking around",
    icon: "/ui/icons/status-investigating.svg",
    min: 41,
  },
  search: {
    id: "search",
    label: "SEARCH",
    sublabel: "Active room sweeps",
    icon: "/ui/icons/status-high.svg",
    min: 61,
  },
  lockdown: {
    id: "lockdown",
    label: "GUARD EXITS",
    sublabel: "Gates watched",
    icon: "/ui/icons/status-critical.svg",
    min: 81,
  },
  busted: {
    id: "busted",
    label: "BUSTED",
    sublabel: "Family meeting",
    icon: "/ui/icons/status-critical.svg",
    min: 100,
  },
};

export function resolveHouseholdAlertBand(
  householdAlert: number,
  previous: HouseholdAlertBand | null,
  hysteresis = 2.5,
): HouseholdAlertBand {
  const v = Math.max(0, Math.min(100, Number.isFinite(householdAlert) ? householdAlert : 0));
  if (v >= 100) return "busted";

  const raw = (x: number): HouseholdAlertBand => {
    if (x >= 81) return "lockdown";
    if (x >= 61) return "search";
    if (x >= 41) return "question";
    if (x >= 21) return "investigate";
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

export const V2_CUE_CAPTIONS: Readonly<Record<string, { tag: string; priority: "high" | "normal" | "low" }>> = {
  bark: { tag: "DOG BARKING", priority: "high" },
  ring: { tag: "PHONE / DOORBELL", priority: "high" },
  clatter: { tag: "TUMBLER CLATTER", priority: "high" },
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
