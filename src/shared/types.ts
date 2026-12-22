import type { Area, House, RunInfo } from "./v2";
export type Point = { x: number; y: number };
export type Level = "home" | "weekend" | "invasion";
export type Difficulty = "easy" | "medium" | "hard";
export type Config = {
  runId: string;
  seed: number;
  level: Level;
  difficulty: Difficulty;
  demo: boolean;
};
export type Target =
  | "slippers"
  | "lunchbox"
  | "sink"
  | "mixer"
  | "tumbler"
  | "gate"
  | "amma"
  | "appa"
  | "sibling"
  | "chithi";
export type Action =
  | { type: "use"; id: string }
  | { type: "travel"; id: string }
  | { type: "interact"; target: Target }
  | { type: "choice"; id: string };
export type Frame = {
  area?: Area;
  dt: number;
  player: Point;
  gait: "idle" | "walk" | "run" | "crouch";
  actions: Action[];
};
export type Grid = {
  house?: House;
  spawn: Point;
  objects: Partial<Record<Target, Point>>;
  stepOK: (from: Point, to: Point) => boolean;
  blocked: (a: Point, b: Point, kind: "sight" | "sound") => boolean;
  roomAt: (p: Point) => string;
};
export type Actor = {
  area?: Area;
  id: string;
  pos: Point;
  facingDeg: number;
  state: string;
  suspicion: number;
};
export type View = {
  run?: RunInfo;
  runId: string;
  phase: "playing" | "choice" | "result";
  left: number;
  cash: number;
  trust: number;
  suspicion: number;
  peak: number;
  permission: boolean;
  items: string[];
  actors: Actor[];
  objective: string;
  prompt: string;
  choices: { id: string; label: string }[];
  alerts: {
    area?: Area;
    id: number;
    text: string;
    cue: string;
    pos?: Point;
    radius?: number;
  }[];
  ending: string | null;
  tip: string;
};
export type Command =
  | { type: "menu" }
  | { type: "start"; config: import("./v2").Config }
  | { type: "choice"; id: string }
  | { type: "pause" | "resume" | "retry" | "new" | "mute" };
