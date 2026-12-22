import { balance } from "../shared/config";
import type { Grid } from "../shared/types";
import { face, guestOpening, transition, visitingChithi } from "./intelligence";
import { distance, timeTolerance } from "./perception";
import { alert, type SimState } from "./state";

// A director decision keeps the original ticket. Identity scopes it to one
// purchase in one simulation, even if a retry reuses the same seed and time.
export type ContractTicket = Readonly<{ purchasedAt: number }>;
type Purchase = {
  ticket: ContractTicket;
  price: number;
  expiresAt: number;
};
type Termination = "expired" | "betrayed" | "interrupted";
export type SiblingContract =
  | { status: "available" }
  | (Purchase & { status: "active" })
  | (Purchase & { status: Termination; endedAt: number; reason: string });

const distractionGoal = { x: 12, y: 5 };

function actor(state: SimState, id: string) {
  return state.family.find((npc) => npc.actor.id === id);
}

export function purchaseSiblingContract(state: SimState): boolean {
  const sibling = actor(state, "sibling");
  const appa = actor(state, "appa");
  if (
    !sibling ||
    !appa ||
    state.siblingContract.status !== "available" ||
    state.view.phase !== "choice" ||
    !state.view.choices.some(({ id }) => id === "hire") ||
    !(state.view.cash >= balance.price)
  )
    return false;

  const expiresAt = state.elapsed + balance.diversion;
  state.siblingContract = {
    status: "active",
    ticket: Object.freeze({ purchasedAt: state.elapsed }),
    price: balance.price,
    expiresAt,
  };
  state.view.cash -= balance.price;
  const until = Math.ceil(expiresAt / balance.think);
  sibling.distraction = { goal: distractionGoal, source: "sibling", until };
  appa.distraction = {
    goal: appa.actor.pos,
    lookAt: guestOpening,
    source: "sibling",
    until,
  };
  transition(sibling, "distracted", distractionGoal);
  if (
    appa.mode !== "question" &&
    state.elapsed + timeTolerance >= state.director.cricketUntil
  ) {
    transition(appa, "distracted", appa.actor.pos);
    face(appa.actor, guestOpening);
  }
  alert(
    state,
    "deal",
    `₹${balance.price} paid. Your sibling will keep Appa looking toward the guest room for ${balance.diversion} seconds.`,
  );
  return true;
}

export function contractExpiry(state: SimState): number {
  return state.siblingContract.status === "active"
    ? state.siblingContract.expiresAt
    : Infinity;
}

export function activeContract(state: SimState): ContractTicket | undefined {
  const contract = state.siblingContract;
  if (
    contract.status === "active" &&
    state.view.phase === "playing" &&
    state.view.suspicion < 100 &&
    state.elapsed + timeTolerance <
      Math.min(contract.expiresAt, balance.seconds[state.settings.difficulty])
  ) {
    return contract.ticket;
  }
}

function finish(state: SimState, status: Termination, reason: string) {
  const contract = state.siblingContract;
  if (contract.status !== "active") return false;
  state.siblingContract = {
    ...contract,
    status,
    reason,
    endedAt: state.elapsed,
  };
  for (const npc of state.family) {
    if (npc.distraction?.source !== "sibling") continue;
    npc.distraction = undefined;
    if (
      npc.mode === "distracted" &&
      !(
        npc.actor.id === "appa" &&
        state.elapsed + timeTolerance < state.director.cricketUntil
      )
    ) {
      if (
        npc.observation &&
        state.elapsed + timeTolerance < npc.investigateUntil
      )
        transition(npc, "investigate", npc.observation.pos);
      else transition(npc, "return", npc.home);
    }
  }
  alert(state, status === "betrayed" ? "betrayal" : "deal", reason);
  return true;
}

export function expireSiblingContract(state: SimState) {
  if (
    state.view.phase === "playing" &&
    state.elapsed + timeTolerance >= contractExpiry(state)
  )
    finish(state, "expired", "Diversion over. Appa can watch the hall again.");
}

export function interruptSiblingContract(state: SimState) {
  expireSiblingContract(state);
  if (activeContract(state))
    finish(
      state,
      "interrupted",
      "Diversion interrupted. Appa heard the steel tumbler.",
    );
}

export function canIntroduceChithi(
  state: SimState,
  ticket: ContractTicket,
): boolean {
  return (
    state.settings.level === "weekend" &&
    !state.chithiVisited &&
    !actor(state, "chithi") &&
    activeContract(state) === ticket
  );
}

export function introduceChithi(
  state: SimState,
  grid: Grid,
  ticket: ContractTicket,
): boolean {
  if (
    !canIntroduceChithi(state, ticket) ||
    !grid.stepOK(guestOpening, guestOpening)
  )
    return false;
  const chithi = visitingChithi();
  state.chithiVisited = true;
  state.family.push(chithi);
  state.view.actors.push(chithi.actor);
  alert(state, "deal", "Chithi arrived while your sibling was busy.");
  return true;
}

export function canBuyOut(
  state: SimState,
  grid: Grid,
  ticket: ContractTicket,
): boolean {
  if (activeContract(state) !== ticket) return false;
  const sibling = actor(state, "sibling")?.actor.pos;
  const chithi = actor(state, "chithi")?.actor.pos;
  return Boolean(
    sibling &&
    chithi &&
    distance(chithi, sibling) <= balance.reach &&
    !grid.blocked(chithi, sibling, "sight"),
  );
}

// Director calls are resolved after this instant's expiry and sounds.
export function applyBuyout(
  state: SimState,
  grid: Grid,
  ticket: ContractTicket,
): boolean {
  return (
    canBuyOut(state, grid, ticket) &&
    finish(
      state,
      "betrayed",
      `Chithi offered ₹${balance.buyout}. Your sibling ended the diversion early.`,
    )
  );
}
