/**
 * Local test-only W42 snapshots (Weekend, Normal/medium, seed 42).
 * Kept strictly in tests/ui/ — never imported by release menus.
 */

import type { V2View } from "../../src/ui/v2";

const baseTasks = [
  { id: "ticket", label: "Get wallet from laundry or call Arjun", done: false, optional: false },
  { id: "exit", label: "Cross main or side gate to the street", done: false, optional: false },
  { id: "lunchbox", label: "Wash yesterday's lunchbox for trust", done: false, optional: true },
];

export const W42_ENTRY: V2View = {
  runId: "w42-entry",
  phase: "playing",
  left: 300,
  cash: 70,
  trust: 40,
  suspicion: 0,
  peak: 0,
  permission: false,
  items: ["college_id", "biscuits", "phone"],
  actors: [
    { id: "amma", pos: { x: 19, y: 4 }, facingDeg: 135, state: "routine", suspicion: 0, area: "ground" },
    { id: "appa", pos: { x: 10, y: 10 }, facingDeg: 0, state: "routine", suspicion: 0, area: "ground" },
    { id: "sibling", pos: { x: 11, y: 4 }, facingDeg: 90, state: "idle", suspicion: 0, area: "first" },
    { id: "watchman", pos: { x: 18, y: 12 }, facingDeg: 180, state: "routine", suspicion: 0, area: "compound" },
    { id: "dog", pos: { x: 6, y: 12 }, facingDeg: 90, state: "idle", suspicion: 0, area: "compound" },
  ],
  objective: "Get wallet from laundry and reach the street by 5:45 PM",
  prompt: "",
  choices: [],
  alerts: [],
  ending: null,
  tip: "",
  run: {
    area: "first",
    player: { x: 3, y: 3, area: "first" },
    household: 0,
    tasks: baseTasks,
    sites: [
      { id: "wallet.laundry", kind: "item", at: { x: 2, y: 5, area: "first" }, label: "Wallet (Laundry)" },
      { id: "key.study", kind: "item", at: { x: 6, y: 2, area: "first" }, label: "Spare Key (Study)" },
    ],
    hidden: false,
  },
};

export const W42_STAIRS: V2View = {
  ...W42_ENTRY,
  runId: "w42-stairs",
  left: 258,
  items: ["college_id", "wallet", "spare_key", "shoes"],
  prompt: "E  Main Stairs → Ground Floor • Living room ahead",
  alerts: [{ id: 1, text: "Descended to Ground Floor", cue: "travel", area: "ground" }],
  run: {
    ...W42_ENTRY.run!,
    area: "ground",
    player: { x: 12, y: 2, area: "ground" },
    tasks: [
      { ...baseTasks[0], done: true },
      baseTasks[1],
      baseTasks[2],
    ],
  },
};

export const W42_TIMED_QUESTION: V2View = {
  ...W42_STAIRS,
  runId: "w42-question",
  phase: "choice",
  left: 220,
  suspicion: 45,
  peak: 45,
  prompt: "Water? Then why are you wearing shoes?",
  choices: [
    { id: "excuse_water", label: "Slippers were wet in the bathroom" },
    { id: "admit_errand", label: "Going to buy notebooks for college" },
    { id: "cancel", label: "Stay quiet (let timer expire)" },
  ],
  run: {
    ...W42_STAIRS.run!,
    household: 42,
    answerSeconds: 6,
  },
};

export const W42_ALERT_61: V2View = {
  ...W42_STAIRS,
  runId: "w42-alert61",
  left: 165,
  suspicion: 52,
  peak: 68,
  alerts: [
    { id: 2, text: "Appa is searching the ground floor!", cue: "search", area: "ground" },
    { id: 3, text: "Chithi reported your sighting upstairs.", cue: "report", area: "first" },
  ],
  run: {
    ...W42_STAIRS.run!,
    household: 61,
    hidden: true,
  },
};

export const W42_SIDE_GATE_FAIL: V2View = {
  ...W42_STAIRS,
  runId: "w42-sidegate",
  left: 98,
  suspicion: 34,
  peak: 50,
  prompt: "E  Side Gate • Blocked: Dog barking (needs biscuits or distraction)",
  alerts: [{ id: 4, text: "The dog spotted you near the side gate!", cue: "bark", area: "compound" }],
  run: {
    ...W42_STAIRS.run!,
    area: "compound",
    player: { x: 20, y: 12, area: "compound" },
    household: 38,
    hidden: false,
  },
};

export const W42_CAUGHT: V2View = {
  ...W42_ALERT_61,
  runId: "w42-caught",
  phase: "result",
  left: 84,
  suspicion: 100,
  peak: 100,
  ending: "The Prisoner",
  tip: "Visit the sink before crossing the hall, or leave shoes until the veranda.",
  run: {
    ...W42_ALERT_61.run!,
    household: 100,
    hidden: false,
    outcome: {
      won: false,
      observer: "Appa",
      cause: "Appa saw your shoes after you said you were getting water.",
      route: "Ground Floor Living Room",
      elapsed: 216,
      lies: 1,
      bribes: 30,
    },
  },
};

export const W42_WIN: V2View = {
  ...W42_SIDE_GATE_FAIL,
  runId: "w42-win",
  phase: "result",
  left: 112,
  cash: 40,
  trust: 60,
  suspicion: 12,
  peak: 38,
  permission: true,
  ending: "The Responsible Child",
  tip: "Arjun  •  Sorry da, plan cancelled. Tomorrow?",
  run: {
    ...W42_SIDE_GATE_FAIL.run!,
    household: 15,
    outcome: {
      won: true,
      cause: "Crossed the side gate with wallet and biscuits for the dog.",
      route: "Utility → Backyard → Side Gate",
      elapsed: 188,
      lies: 0,
      bribes: 30,
      distance: 142,
    },
  },
};
