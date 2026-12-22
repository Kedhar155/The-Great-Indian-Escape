import { balance, sampleView } from "../shared/config";
import type { LegacyConfig as Config, Point, View } from "../shared/types";
import type { SiblingContract } from "./contract";
import { createDirectorState, createRandom } from "./director";
import { household } from "./intelligence";

type Cue = (typeof import("../shared/config").cues)[number];

export function createState(config: Config, spawn: Point) {
  const settings = { ...config };
  const view = structuredClone(sampleView);
  view.runId = settings.runId;
  view.left = balance.seconds[settings.difficulty];
  const family = household(view.actors, settings.level);
  view.actors = family.map(({ actor }) => actor);
  return {
    settings,
    view,
    random: createRandom(settings.seed),
    director: createDirectorState(),
    elapsed: 0,
    householdTick: 0,
    family,
    siblingContract: { status: "available" } as SiblingContract,
    chithiVisited: settings.level === "invasion",
    tumblerFallen: false,
    mixerUntil: 0,
    lastPlayer: { ...spawn },
    stepDistance: 0,
    soundId: 0,
    alertId: 0,
  };
}

export type SimState = ReturnType<typeof createState>;

export function alert(
  state: SimState,
  cue: Cue,
  text: string,
  ring?: {
    pos: Point;
    radius: number;
  },
) {
  state.view.alerts = [
    ...state.view.alerts.slice(-7),
    { id: ++state.alertId, cue, text, ...ring },
  ];
}

export function snapshot(view: View): View {
  const copy = structuredClone(view);
  function freeze(value: object): void {
    for (const child of Object.values(value)) {
      if (child !== null && typeof child === "object") freeze(child);
    }
    Object.freeze(value);
  }
  freeze(copy);
  return copy;
}
