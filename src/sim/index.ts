import type { Config, Frame, Grid, View } from "../shared/types";
import { directorObjective, processDirector } from "./director";
import { advanceWorld } from "./physical";
import { choose, interact, resolve } from "./rules";
import { createState, snapshot } from "./state";

export function createSim(
  config: Config,
  grid: Grid,
): {
  step(frame: Frame): View;
  dispose(): void;
} {
  const state = createState(config, grid.spawn);
  let current = snapshot(state.view);
  let disposed = false;

  function step(frame: Frame): View {
    const { view } = state;
    if (disposed || view.phase === "result") return current;

    if (
      !Number.isFinite(frame.dt) ||
      frame.dt < 0 ||
      !Number.isFinite(frame.player.x) ||
      !Number.isFinite(frame.player.y)
    )
      return current;

    const action = frame.actions[0];
    if (view.phase === "choice") {
      if (action) choose(state, action);
    } else {
      const gateAttempt =
        action?.type === "interact" && action.target === "gate";
      if (action?.type === "interact" && !gateAttempt) {
        interact(state, action.target, frame, grid);
      }
      if (state.view.phase === "playing") {
        advanceWorld(state, frame, grid, gateAttempt ? "defer" : "live");
        const exit =
          gateAttempt &&
          view.suspicion < 100 &&
          interact(state, "gate", { ...frame, player: state.lastPlayer }, grid);
        resolve(state, exit);
        if (gateAttempt && frame.dt > 0) processDirector(state, grid);
      } else {
        // Dialogue owns the frame. Anchor the next motion sample at its origin.
        state.lastPlayer = { ...frame.player };
      }
    }

    current = snapshot({ ...view, objective: directorObjective(state) });
    return current;
  }

  return {
    step,
    dispose() {
      disposed = true;
    },
  };
}
