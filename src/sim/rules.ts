import { purchaseSiblingContract } from "./contract";
import { balance } from "../shared/config";
import type { Action, Frame, Grid, Target } from "../shared/types";
import { refreshSuspicion, witnessExit, witnesses } from "./family";
import { actorName } from "./intelligence";
import { distance, timeTolerance } from "./perception";
import { alert, type SimState } from "./state";

function reject(state: SimState, tip: string): false {
  state.view.tip = tip;
  alert(state, "deal", tip);
  return false;
}

function availableTargets(state: SimState, grid: Grid) {
  const { view } = state;
  const targets = { ...grid.objects };
  for (const id of ["amma", "appa", "sibling", "chithi"] as const) {
    targets[id] = view.actors.find((actor) => actor.id === id)?.pos;
  }
  delete targets.tumbler;
  for (const id of ["lunchbox", "slippers"] as const) {
    if (view.items.includes(id)) delete targets[id];
  }
  if (view.items.includes("washed")) delete targets.lunchbox;
  return targets;
}

export function interact(
  state: SimState,
  target: Target,
  frame: Frame,
  grid: Grid,
): boolean {
  const { view } = state;
  const targets = availableTargets(state, grid);
  const pos = Object.hasOwn(targets, target) ? targets[target] : undefined;
  if (!pos)
    return reject(
      state,
      "That target is unavailable or has already been used.",
    );
  if (distance(frame.player, pos) > balance.reach)
    return reject(state, "Move closer before interacting.");
  if (grid.blocked(frame.player, pos, "sight"))
    return reject(state, "Something blocks your reach.");
  const nearest = (Object.keys(targets) as Target[])
    .filter((id) => {
      const point = targets[id];
      return (
        point &&
        distance(frame.player, point) <= balance.reach &&
        !grid.blocked(frame.player, point, "sight")
      );
    })
    .sort(
      (a, b) =>
        distance(frame.player, targets[a]!) -
        distance(frame.player, targets[b]!),
    )[0];
  if (nearest !== target)
    return reject(state, "Move closer to select that target.");

  view.tip = "";
  switch (target) {
    case "slippers":
      view.items.push(target);
      alert(state, "deal", "Slippers equipped. Your footsteps are quieter.");
      break;
    case "lunchbox":
      view.items.push(target);
      view.objective = "Wash at the sink or sneak out";
      alert(state, "deal", "Lunchbox packed. Take it to the sink.");
      break;
    case "sink":
      if (view.items.includes("washed"))
        return reject(state, "The lunchbox is already washed.");
      if (!view.items.includes("lunchbox"))
        return reject(state, "Bring the lunchbox to the sink.");
      view.items.splice(view.items.indexOf("lunchbox"), 1, "washed");
      view.trust += balance.washTrust;
      for (const actor of view.actors)
        actor.suspicion = Math.max(0, actor.suspicion - balance.suspicion.wash);
      refreshSuspicion(state);
      view.objective = "Ask Amma for permission or sneak out";
      alert(state, "deal", `Lunchbox washed. +${balance.washTrust} trust.`);
      break;
    case "mixer":
      if (state.elapsed + timeTolerance < state.mixerUntil)
        return reject(state, "The mixer is already running.");
      state.mixerUntil = state.elapsed + balance.mixer;
      alert(
        state,
        "deal",
        `Mixer on. Kitchen footsteps are quieter for ${balance.mixer} seconds.`,
      );
      break;
    case "sibling":
      if (state.siblingContract.status !== "available")
        return reject(
          state,
          "One diversion per outing. The sibling union insists.",
        );
      view.phase = "choice";
      view.prompt = `₹${balance.demand} to keep Appa busy. Family discount? That is the family discount.`;
      view.choices = [
        { id: "hire", label: `Counter with ₹${balance.price}` },
        { id: "decline", label: "Keep my money" },
        { id: "cancel", label: "Cancel" },
      ];
      break;
    case "amma":
      if (view.permission)
        return reject(state, "Amma already gave you permission.");
      if (
        !view.items.includes("washed") ||
        view.trust < balance.permissionTrust
      )
        return reject(state, "Amma wants you to wash your lunchbox first.");
      view.phase = "choice";
      view.prompt = "Where are you going, and when will you be back?";
      view.choices = [
        { id: "promise", label: "Cricket at the park. Back by 7." },
        { id: "cancel", label: "Cancel" },
      ];
      break;
    case "gate": {
      state.director.lastGateAttemptAt = state.elapsed;
      if (view.permission) return true;
      const watching = witnesses(state, frame.player, grid);
      if (watching.length === 0) return true;
      for (const npc of watching) witnessExit(state, npc, frame.player);
      refreshSuspicion(state);
      view.tip = `${watching.map(({ actor }) => actorName(actor.id)).join(" and ")} saw you at the gate. Wait for a gap or ask Amma.`;
      alert(state, "spotted", view.tip);
      break;
    }
    case "appa":
      alert(
        state,
        "deal",
        "Appa • Walk, da. Running around like that makes me suspicious.",
      );
      break;
    case "chithi":
      alert(
        state,
        "deal",
        "Chithi • Going out? Wash your lunchbox and ask Amma first.",
      );
      break;
  }
  return false;
}

export function choose(state: SimState, action: Action) {
  const { view } = state;
  if (
    view.phase !== "choice" ||
    action.type !== "choice" ||
    !view.choices.some(({ id }) => id === action.id)
  ) {
    reject(state, "Choose one of the offered responses.");
    return;
  }
  if (action.id === "hire" && !purchaseSiblingContract(state)) {
    reject(
      state,
      view.cash < balance.price
        ? `You need ₹${balance.price} to hire your sibling.`
        : "That diversion offer is no longer available.",
    );
    return;
  }
  if (action.id === "decline")
    alert(state, "deal", "No deal. Your sibling will still take offers later.");
  if (action.id === "promise") {
    view.permission = true;
    view.objective = "Permission granted. Reach the gate.";
    alert(state, "permission", "Amma agreed. Be home by 7!");
  }
  view.phase = "playing";
  view.prompt = "";
  view.choices = [];
  view.tip = "";
}

export function resolve(state: SimState, exit: boolean) {
  const { view } = state;
  let won = false;
  if (view.suspicion >= 100) {
    view.ending = "The Prisoner";
    const witness = view.actors.find((actor) => actor.suspicion >= 100)?.id;
    const name = actorName(witness);
    view.tip = `${name}'s suspicion reached 100. Break sight or wash the lunchbox to recover earlier.`;
  } else if (view.left === 0) {
    view.ending = "Too Late";
    view.tip = "You missed the 5:45 PM deadline. Head to the gate earlier.";
  } else if (exit) {
    won = true;
    view.ending = view.permission
      ? "The Responsible Child"
      : view.peak === 0
        ? "The Ghost"
        : "The Great Escape";
    view.tip = view.permission
      ? "Amma's permission cleared the gate."
      : "You reached the gate while nobody was watching.";
  } else {
    return;
  }

  view.phase = "result";
  view.prompt = "";
  view.choices = [];
  alert(state, won ? "win" : "loss", view.tip);
}
