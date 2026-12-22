import { missions, roster, available } from "./scenarios";
/**
 * PERMISSION DENIED — THE GREAT INDIAN ESCAPE 2.0
 * Deterministic Multi-Floor Household Simulation (P2)
 *
 * Pure simulation: zero Phaser, DOM, sound playback, storage, or keyboard reads.
 * Consumes root Grid.house and returns CampaignView (passing isCampaignView).
 */

import { balance } from "../../shared/config";
import type { Action, Frame, Grid, View } from "../../shared/types";
import {
  difficulties,
  alertThresholds,
  nearestTarget,
  actorSites,
  travelSites,
  isCampaignView,
  type Area,
  type CampaignView,
  type Config as V2Config,
  type Outcome,
  type Place,
  type Site,
  type Task,
} from "../../shared/v2";
import {
  LOCAL_RECOVERY_RATE,
  QUESTION_WINDOW_SECONDS,
  QUIET_RECOVERY_DELAY,
  REPORT_DELAY_SECONDS,
  WATER_EXCUSE_MEMORY_SECONDS,
  addMemory,
  dist2,
  facingAngle,
  hearsSound,
  inVisionCone,
  pruneMemories,
  stepNpcMovement,
  type PendingReport,
  type V2Npc,
} from "./ai";
import {
  listActorPatrols,
  listActorSpawns,
  resolvePlacement,
} from "./placement";
import { createSeededStreams } from "./rng";

interface ActiveContract {
  readonly ticket: Readonly<{ purchasedAt: number }>;
  expiresAt: number;
  status: "active" | "expired" | "betrayed" | "interrupted";
}

interface PendingChoice {
  readonly kind:
    "sibling" | "amma" | "appa_question" | "watchman_question" | "paati";
  readonly speaker: string;
  readonly prompt: string;
  readonly choices: { id: string; label: string }[];
  remainingSeconds: number;
}

export function createV2Sim(
  config: V2Config,
  rootGrid: Grid,
): {
  step(frame: Frame): View;
  dispose(): void;
} {
  const house = rootGrid.house!;
  const level = config.level,
    weekend = level === "weekend";
  const [pickup, item, task, destination] = missions[level];
  const travel = travelSites(house);
  let lastBark = -10,
    lastSeen = -10,
    eventStarted = false,
    darkUntil = 0,
    watchClear = 0;
  let sprintUntil = 0;
  let nextQuestion = 0;
  const diff = difficulties[config.difficulty] ?? difficulties.medium;
  const streams = createSeededStreams(config.seed);
  const placement = resolvePlacement(
    house,
    config.seed,
    streams.placement,
    streams.events,
  );

  let disposed = false;
  let elapsed = 0;
  let left: number = diff.seconds;
  let cash = 70;
  let trust = 40;
  let permission = false;
  let household = 0;
  let peak = 0;
  let lies = 0;
  let bribes = 0;
  let distanceWalked = 0;
  let promptUntil = 0;
  let lastActionPrompt = "";

  // Player accepted state
  let player: Place = { ...house.start };
  let hidden = false;
  let hiddenSiteId: string | null = null;
  let phase: "playing" | "choice" | "result" = "playing";
  let ending: string | null = null;
  let tip = "";
  let outcome: Outcome | undefined;
  let activeChoice: PendingChoice | null = null;

  // Inventory & Weekend route flags
  const items = new Set<string>(weekend ? ["college_id", "biscuits"] : []);
  const activeSites: Site[] = placement.activeSites
    .filter((s) => available(level, s))
    .map((s) => ({
      ...s,
      label:
        level === "home" && s.kind === "gate"
          ? "Side gate · Arjun"
          : s.kind === "phone" && weekend
            ? "Phone · call Arjun (−30s)"
            : s.label,
      at: { ...s.at },
    }));
  let hasTicket = false;
  let arjunAsked = false;
  let washedLunchbox = false;
  let visitedWater = false;
  let waterExcuseUntil = -1;
  let waterExcuseWitness = "";
  let phoneSilent = false;
  let phoneRang = false;
  let dogQuieted = false;
  let mixerUntil = -1;
  let paatiHelped = false;
  let stepAccumulator = 0;
  let thinkAccumulator = 0;
  let alertSerial = 0;
  const alerts: CampaignView["alerts"] = [];
  const countedIncidents = new Set<string>();
  const pendingReports: PendingReport[] = [];
  let siblingContract: ActiveContract | null = null;
  let chithiBetrayalAt = -1;

  // Initialize NPCs from house spawns + patrol markers
  const spawns = listActorSpawns(house);
  const patrols = listActorPatrols(house);
  const npcs: V2Npc[] = [];
  for (const [id, pos] of spawns) {
    if (!roster(level, id)) continue;
    if (!house.floors[pos.area]) continue;
    const pts = [...(patrols.get(id) ?? []), pos];
    const startIdx =
      placement.patrolOffsetTicks === 0
        ? 0
        : streams.routines.int(0, pts.length);
    npcs.push({
      id,
      area: pos.area,
      pos: { x: pos.x, y: pos.y },
      facingDeg: id === "appa" ? 0 : id === "watchman" ? 180 : 90,
      state: "routine",
      suspicion: 0,
      home: { ...pos },
      patrol: pts,
      patrolIndex: startIdx,
      patrolWait: 0,
      goal: null,
      stateUntil: 0,
      quietSeconds: 0,
      sawPlayerHideAt: null,
      memories: [],
    });
  }

  const appa = npcs.find((n) => n.id === "appa");
  if (level === "results" && appa) {
    appa.state = "search";
    appa.goal = house.start;
    appa.stateUntil = 22;
  }
  const vision = () =>
    level === "midnight" ? (elapsed < darkUntil ? 1.5 : 3) : diff.vision;
  const passive = (n: V2Npc) => n.id === "sibling" || n.id.startsWith("guest");
  const watching = (n: V2Npc) =>
    !passive(n) &&
    n.id !== "dog" &&
    n.state !== "distracted" &&
    inVisionCone(n, player, house, vision());
  function emitAlert(
    cue: string,
    text: string,
    area: Area = player.area,
    pos?: { x: number; y: number },
    radius?: number,
  ): void {
    alerts.push({
      id: ++alertSerial,
      cue,
      text,
      area,
      pos: pos ? { ...pos } : undefined,
      radius,
    });
    if (alerts.length > 12) alerts.splice(0, alerts.length - 12);
  }

  function raiseHouseholdOnce(incidentId: string, delta: number): void {
    if (countedIncidents.has(incidentId)) return;
    countedIncidents.add(incidentId);
    lastSeen = elapsed;
    const before = household;
    household = Math.min(100, household + delta * diff.gain);
    peak = Math.max(peak, household);
    if (before < alertThresholds.search && household >= alertThresholds.search)
      emitAlert("search", "Family search! Break sight and stay quiet.");
    if (
      before < alertThresholds.lockdown &&
      household >= alertThresholds.lockdown
    ) {
      emitAlert("search", "Main gate guarded. Try the side gate.");
      const guard = npcs.find((n) => n.id === "watchman");
      const gate = activeSites.find((s) => s.id === "gate.main");
      if (guard && gate) {
        guard.goal = { ...gate.at, y: gate.at.y - 1 };
        guard.state = "search";
        guard.stateUntil = elapsed + 12;
      }
    }
  }

  function maxSuspicion(): number {
    let m = 0;
    for (const n of npcs) {
      if (n.id !== "sibling") m = Math.max(m, n.suspicion);
    }
    return Math.min(100, m);
  }

  function queueReport(
    incidentId: string,
    reporter: string,
    fact: string,
    place: Place,
    alertDelta: number,
  ): void {
    if (countedIncidents.has(incidentId)) return;
    if (pendingReports.some((r) => r.incidentId === incidentId)) return;
    pendingReports.push({
      incidentId,
      reporter,
      fact,
      place: { ...place },
      deliverAt: elapsed + REPORT_DELAY_SECONDS,
      alertDelta,
    });
  }

  function emitSound(
    origin: Place,
    radius: number,
    cue: string,
    text: string,
  ): void {
    let effRadius = radius;
    if (cue === "step" && origin.area === "ground" && elapsed < mixerUntil) {
      const floor = house.floors.ground;
      if (floor && floor.roomAt(origin).toLowerCase().includes("kitchen")) {
        effRadius *= 0.5;
      }
    }
    emitAlert(cue, text, origin.area, origin, effRadius);

    for (const npc of npcs) {
      if (passive(npc) || npc.id === "dog" || npc.state === "distracted")
        continue;
      if (hearsSound(npc, origin, effRadius * (0.75 + diff.gain / 4), house)) {
        if (
          cue === "step" &&
          effRadius >= 4 &&
          npc.area === origin.area &&
          dist2(npc.pos, origin) <= effRadius
        ) {
          npc.facingDeg = facingAngle(npc.pos, origin);
        }
        npc.goal = { ...origin };
        npc.state =
          cue === "clatter" || cue === "bark" ? "search" : "investigate";
        npc.stateUntil = elapsed + 5 * diff.gain;
        npc.quietSeconds = 0;
        if (cue === "clatter") {
          npc.suspicion = Math.min(100, npc.suspicion + 25 * diff.gain);
          raiseHouseholdOnce(`clatter:${alertSerial}`, 20);
        }
      }
    }
  }

  function removeSite(siteId: string): void {
    const idx = activeSites.findIndex((s) => s.id === siteId);
    if (idx >= 0) activeSites.splice(idx, 1);
  }

  function openChoice(choice: PendingChoice): void {
    choice.remainingSeconds /= Math.max(1, diff.gain);
    phase = "choice";
    activeChoice = choice;
    if (choice.speaker === "appa") nextQuestion = elapsed + 20;
    lastActionPrompt = "";
  }

  function finishRun(
    won: boolean,
    endingLabel: string,
    cause: string,
    countermeasure: string,
    observer?: string,
    route?: string,
  ): void {
    if (phase === "result") return;
    phase = "result";
    activeChoice = null;
    ending = endingLabel;
    tip = countermeasure;
    outcome = {
      won,
      cause,
      observer,
      route,
      elapsed: Math.round(elapsed * 10) / 10,
      lies,
      bribes,
      distance: Math.round(distanceWalked),
    };
    emitAlert(won ? "win" : "loss", cause, player.area);
  }

  function handleChoiceAction(action: Action): void {
    if (!activeChoice || action.type !== "choice") return;
    const picked = activeChoice.choices.find((c) => c.id === action.id);
    if (!picked) return;

    const ctx = activeChoice;
    activeChoice = null;
    phase = "playing";

    if (ctx.kind === "sibling") {
      if (picked.id === "hire") {
        if (cash < balance.price) {
          lastActionPrompt = "Not enough cash (need ₹30).";
          return;
        }
        cash -= balance.price;
        bribes += balance.price;
        siblingContract = {
          ticket: Object.freeze({ purchasedAt: elapsed }),
          expiresAt: elapsed + balance.diversion,
          status: "active",
        };
        const appa = npcs.find((n) => n.id === "appa");
        if (appa) {
          appa.state = "distracted";
          appa.stateUntil = elapsed + balance.diversion;
        }
        if (
          npcs.some((n) => n.id === "chithi") ||
          household >= alertThresholds.investigate ||
          streams.events.chance(0.35)
        ) {
          chithiBetrayalAt = elapsed + 5;
          emitAlert(
            "report",
            "Better offer incoming! Your sibling may switch sides in 5s.",
          );
        }
        emitAlert(
          "deal",
          "₹30 paid. Sibling is distracting Appa for 10s.",
          player.area,
        );
      } else {
        lastActionPrompt = "Declined sibling contract.";
      }
      return;
    }

    if (ctx.kind === "amma") {
      if (picked.id === "promise") {
        if (trust >= balance.permissionTrust) {
          permission = true;
          emitAlert(
            "permission",
            "Amma granted permission. Be back by 7 PM.",
            player.area,
          );
        } else {
          lastActionPrompt =
            "Wash your lunchbox at the kitchen sink first (need 60 trust).";
        }
      }
      return;
    }

    if (ctx.kind === "appa_question") {
      const appa = npcs.find((n) => n.id === "appa");
      if (picked.id === "water") {
        visitedWater = false;
        lies += 1;
        waterExcuseUntil = elapsed + WATER_EXCUSE_MEMORY_SECONDS;
        waterExcuseWitness = "appa";
        if (appa) {
          addMemory(
            appa,
            `excuse:water:${Math.floor(elapsed)}`,
            "Player claimed they were getting water.",
            elapsed,
            player,
            WATER_EXCUSE_MEMORY_SECONDS,
          );
          appa.state = "resume";
          appa.goal = null;
        }
        emitAlert(
          "deal",
          "Appa accepted the water excuse — visit the sink to keep it credible.",
          player.area,
        );
      } else if (picked.id === "honest_errand" && permission) {
        if (appa) appa.state = "resume";
        emitAlert(
          "permission",
          "Appa saw Amma's permission and stood down.",
          player.area,
        );
      } else {
        if (appa) {
          appa.suspicion = Math.min(100, appa.suspicion + 18 * diff.gain);
          appa.state = "search";
          appa.goal = { ...player };
        }
        raiseHouseholdOnce(`appa_evade:${Math.floor(elapsed)}`, 15);
        emitAlert("spotted", "Appa did not buy your silence.", player.area);
      }
      return;
    }

    if (ctx.kind === "watchman_question") {
      const watchman = npcs.find((n) => n.id === "watchman");
      if (picked.id === "show_permission" && permission) {
        if (watchman) {
          watchman.state = "resume";
          watchClear = elapsed + 10;
        }
        emitAlert(
          "permission",
          "Watchman cleared your permitted exit.",
          player.area,
        );
      } else if (picked.id === "excuse_shop") {
        lies += 1;
        if (watchman) {
          watchman.suspicion = Math.min(
            100,
            watchman.suspicion + 15 * diff.gain,
          );
          watchman.state = "investigate";
        }
        queueReport(
          `watchman_report:${Math.floor(elapsed)}`,
          "watchman",
          "Watchman called upstairs about an unapproved departure.",
          player,
          18,
        );
      } else {
        if (watchman) {
          watchman.suspicion = Math.min(
            100,
            watchman.suspicion + 20 * diff.gain,
          );
        }
        raiseHouseholdOnce(`watchman_refuse:${Math.floor(elapsed)}`, 20);
      }
      return;
    }

    if (ctx.kind === "paati") {
      if (picked.id === "help_paati") {
        paatiHelped = true;
        trust = Math.min(100, trust + 15);
        left = Math.max(0, left - 8);
        emitAlert("deal", "Helped Paati (+15 trust, -8s).", player.area);
      }
    }
  }

  function handleTravel(linkId: string): void {
    if (hidden) {
      lastActionPrompt = "Leave hiding cover before using stairs or doors.";
      return;
    }
    const link = house.links.find((l) => l.id === linkId);
    if (!link) return;
    if (
      link.from.area !== player.area ||
      dist2(player, link.from) > balance.reach
    ) {
      lastActionPrompt = "Move closer to the doorway or stairs.";
      return;
    }
    if (link.requires && !items.has(link.requires)) {
      lastActionPrompt = `Locked — requires ${link.requires === "key" ? "spare key from study" : link.requires}.`;
      return;
    }
    const prevArea = player.area;
    for (const n of npcs)
      if (watching(n) && n.id !== "watchman") {
        n.goal = { ...link.to };
        n.state = "search";
        n.stateUntil = elapsed + 10 * diff.gain;
        emitAlert("search", n.id + " saw you leave and is following!");
      }
    if (level === "midnight" && link.id.startsWith("stairs"))
      emitSound(player, 7, "clatter", "The stairs creak. Someone stirred!");
    player = { ...link.to };
    lastActionPrompt = "";
    emitAlert(
      "travel",
      `Moved from ${prevArea} to ${link.to.area}.`,
      link.to.area,
      link.to,
      link.id.includes("garage") ? 6 : 2,
    );
    if (link.id.includes("garage")) {
      emitSound(link.to, 6, "clatter", "The garage shutter rattled loudly!");
    }
  }

  function attemptGateExit(gateId: "gate.main" | "gate.side"): boolean {
    if (
      level !== "home" &&
      (weekend ? hasTicket : items.has(item)) &&
      elapsed < sprintUntil &&
      !permission
    ) {
      lastActionPrompt =
        "Too loud! Slow down for " +
        Math.ceil(sprintUntil - elapsed) +
        "s or wear slippers.";
      return false;
    }
    if (!weekend) {
      if (!items.has(item)) {
        lastActionPrompt = task + " first.";
        return false;
      }
      if (level !== "home" && gateId === "gate.side" && !items.has("key")) {
        lastActionPrompt = "Find the spare key in study.";
        return false;
      }
      if (npcs.some(watching)) {
        lastActionPrompt = "Watched! Break sight before leaving.";
        return false;
      }
      if (gateId === "gate.main" || level === "home") {
        finishRun(
          true,
          "The Great Escape",
          destination + " — made it!",
          "Try a quieter route next time.",
          undefined,
          level,
        );
        return true;
      }
    }
    if (weekend && !hasTicket) {
      lastActionPrompt =
        "Cannot leave without a ticket — grab your wallet or call Arjun from the phone.";
      return false;
    }
    if (gateId === "gate.side") {
      if (npcs.some((n) => n.id === "watchman" && watching(n))) {
        lastActionPrompt = "Watchman can see this gate. Break sight first.";
        return false;
      }
      if (!items.has("key")) {
        lastActionPrompt =
          "Side gate is locked — collect the spare key from the study.";
        return false;
      }
      const dog = npcs.find((n) => n.id === "dog" && n.area === player.area);
      if (dog && !dogQuieted && dist2(dog.pos, player) <= 4.5) {
        if (items.has("biscuits")) {
          items.delete("biscuits");
          dogQuieted = true;
          dog.state = "distracted";
          dog.stateUntil = elapsed + 20;
          emitAlert(
            "deal",
            "Tossed biscuits to the dog — side gate is clear!",
            player.area,
          );
        } else {
          emitSound(
            { area: dog.area, x: dog.pos.x, y: dog.pos.y },
            7,
            "bark",
            "The dog is barking at the side gate!",
          );
          lastActionPrompt =
            "Blocked: Dog barking — bring biscuits or wait for a gap.";
          return false;
        }
      }
      finishRun(
        true,
        peak === 0 ? "The Ghost" : "The Great Escape",
        weekend
          ? "Slipped out through the side gate with your ticket."
          : destination + " — made it!",
        "Enjoy the outing!",
        undefined,
        "side",
      );
      return true;
    }

    // Main gate: permission clears routine watchman check; otherwise must be unseen
    const watchman = npcs.find(
      (n) => n.id === "watchman" && n.area === player.area,
    );
    const seenAtGate = npcs.some(watching);
    const nearby =
      watchman &&
      watchman.state !== "distracted" &&
      dist2(watchman.pos, player) <= 3.5 &&
      !house.floors[player.area]!.blocked(watchman.pos, player, "sight");
    if (
      permission &&
      (!nearby || items.has("shoes") || elapsed < watchClear) &&
      household < alertThresholds.lockdown
    ) {
      finishRun(
        true,
        "The Responsible Child",
        "Cleared the main gate with Amma's permission and your ticket.",
        "Honest negotiation kept everyone calm.",
        undefined,
        "permission",
      );
      return true;
    }
    if (seenAtGate || (nearby && !items.has("shoes"))) {
      if (watchman && (nearby || watching(watchman))) {
        watchman.suspicion = Math.min(100, watchman.suspicion + 20 * diff.gain);
        openChoice({
          kind: "watchman_question",
          speaker: "watchman",
          prompt: permission
            ? "Where are your shoes? Show your pass, thambi."
            : !items.has("shoes")
              ? "Going out barefoot without permission, thambi?"
              : "Where are you heading? Did Amma approve?",
          choices: [
            ...(permission
              ? [{ id: "show_permission", label: "Show Amma's permission" }]
              : []),
            { id: "excuse_shop", label: "Quick errand at the corner shop" },
            { id: "cancel", label: "Step back inside" },
          ],
          remainingSeconds: QUESTION_WINDOW_SECONDS,
        });
      }
      lastActionPrompt =
        "Main gate watched — get permission, wait for a gap, or use the side gate.";
      return false;
    }

    finishRun(
      true,
      peak === 0 ? "The Ghost" : "The Great Escape",
      "Crossed the main gate unseen with your ticket.",
      "Clean timing at the apartment gate.",
      undefined,
      "main",
    );
    return true;
  }

  function handleUseSite(siteId: string): boolean {
    // Allow exiting cover even while hidden
    if (hidden) {
      if (siteId === hiddenSiteId || siteId === "hide.wardrobe") {
        hidden = false;
        hiddenSiteId = null;
        for (const n of npcs) n.sawPlayerHideAt = null;
        lastActionPrompt = "";
        return false;
      }
      lastActionPrompt = "Leave hiding cover first (press E).";
      return false;
    }

    // Check actor interaction first
    const actorNpc = npcs.find(
      (n) => n.id === siteId && n.area === player.area,
    );
    if (actorNpc && dist2(player, actorNpc.pos) <= balance.reach) {
      if (actorNpc.id === "sibling") {
        if (!appa) {
          lastActionPrompt = "Arjun is at the side gate!";
          return false;
        }
        if (siblingContract) {
          lastActionPrompt = "Sibling only takes one contract per outing.";
          return false;
        }
        openChoice({
          kind: "sibling",
          speaker: "sibling",
          prompt: "₹50, or I tell Amma.",
          choices: [
            { id: "hire", label: "Counter with ₹30" },
            { id: "decline", label: "Decline" },
            { id: "cancel", label: "Cancel" },
          ],
          remainingSeconds: QUESTION_WINDOW_SECONDS,
        });
        return false;
      }
      if (actorNpc.id === "amma") {
        if (!weekend || permission) {
          lastActionPrompt = permission
            ? "Amma: Seven means seven!"
            : "Amma: " + task;
          return false;
        }
        if (trust >= balance.permissionTrust) {
          openChoice({
            kind: "amma",
            speaker: "amma",
            prompt: "Where are you going, kanna? Promise you'll be back by 7?",
            choices: [
              { id: "promise", label: "Cricket with Arjun • Back by 7 PM" },
              { id: "cancel", label: "Never mind" },
            ],
            remainingSeconds: QUESTION_WINDOW_SECONDS,
          });
        } else {
          lastActionPrompt =
            "Amma: Wash yesterday's lunchbox at the sink first!";
        }
        return false;
      }
      if (actorNpc.id === "appa") {
        openChoice({
          kind: "appa_question",
          speaker: "appa",
          prompt: items.has("shoes")
            ? waterExcuseWitness && !visitedWater && elapsed < waterExcuseUntil
              ? "Water? Then why are you wearing shoes?"
              : "Shoes on already? Where are you going?"
            : "Where are you wandering, kanna?",
          choices: [
            { id: "water", label: "Just getting water from the kitchen" },
            ...(permission
              ? [{ id: "honest_errand", label: "Amma gave permission" }]
              : []),
            { id: "cancel", label: "Stay quiet" },
          ],
          remainingSeconds: QUESTION_WINDOW_SECONDS,
        });
        return false;
      }
      if (actorNpc.id === "paati" && !paatiHelped) {
        openChoice({
          kind: "paati",
          speaker: "paati",
          prompt: "Dei, fix my phone before you go.",
          choices: [
            { id: "help_paati", label: "Help Paati (+15 trust, -8s)" },
            { id: "cancel", label: "Maybe later" },
          ],
          remainingSeconds: QUESTION_WINDOW_SECONDS,
        });
        return false;
      }
      if (actorNpc.id === "dog" && items.has("biscuits")) {
        items.delete("biscuits");
        dogQuieted = true;
        actorNpc.state = "distracted";
        actorNpc.stateUntil = elapsed + 20;
        emitAlert(
          "deal",
          "Gave biscuits to the dog — quiet for 20s.",
          player.area,
        );
        return false;
      }
      lastActionPrompt =
        actorNpc.id === "dog"
          ? "Bring biscuits from the kitchen."
          : actorNpc.id === "paati"
            ? "Paati: Thank you, kanna!"
            : "Keep out of " + actorNpc.id + "’s sight.";
      return false;
    }

    const site = activeSites.find((s) => s.id === siteId);
    if (
      !site ||
      site.at.area !== player.area ||
      dist2(player, site.at) > balance.reach
    ) {
      return false;
    }

    if (!weekend && site.id === pickup) {
      items.add(item);
      removeSite(site.id);
      if (item === "phone") phoneSilent = true;
      emitAlert("deal", site.label + " collected. " + destination);
      return false;
    }
    switch (site.id) {
      case "car.venue":
        if (!items.has(item)) lastActionPrompt = task + " first.";
        else if (npcs.some(watching))
          lastActionPrompt = "Wait until nobody is watching the car.";
        else {
          finishRun(
            true,
            "The Great Escape",
            "Invitation in hand. You caught the wedding car!",
            "The photographer will have to manage without you.",
            undefined,
            "wedding",
          );
          return true;
        }
        return false;
      case "clothes.bedroom":
        items.add("changed");
        removeSite(site.id);
        emitAlert("deal", "Out of pyjamas. More convincing, but Appa notices.");
        return false;
      case "decoy.study":
      case "delivery.veranda": {
        const n =
          site.kind === "decoy" ? appa : npcs.find((n) => n.id === "watchman");
        if (n) {
          n.state = "distracted";
          n.stateUntil = elapsed + 14;
          n.goal = null;
        }
        removeSite(site.id);
        emitAlert(
          "deal",
          site.kind === "decoy"
            ? "Appa is checking your open textbook for 14s."
            : "Watchman is signing for the parcel for 14s.",
        );
        return false;
      }
      case "wallet.laundry":
      case "wallet.study":
        items.add("wallet");
        hasTicket = true;
        removeSite(site.id);
        emitAlert("deal", "Wallet collected — ticket secured!", player.area);
        return false;
      case "key.study":
        items.add("key");
        removeSite(site.id);
        emitAlert(
          "deal",
          "Spare key collected — unlocks side gate and terrace latch.",
          player.area,
        );
        return false;
      case "phone.parents":
        items.add("phone");
        phoneSilent = true;
        if (weekend && !hasTicket && !arjunAsked) {
          arjunAsked = true;
          hasTicket = true;
          left = Math.max(0, left - 30);
          emitAlert(
            "deal",
            "Called Arjun (-30s, ticket sorted) & switched phone to silent.",
            player.area,
          );
        } else {
          emitAlert("deal", "Phone set to silent mode.", player.area);
        }
        removeSite(site.id);
        return false;
      case "shoes.hall":
        items.delete("slippers");
        items.add("shoes");
        removeSite(site.id);
        emitAlert(
          "deal",
          "Shoes equipped — avoids watchman questions, louder steps.",
          player.area,
        );
        return false;
      case "slippers.bedroom":
        items.delete("shoes");
        items.add("slippers");
        removeSite(site.id);
        emitAlert("deal", "Slippers equipped — footsteps halved.", player.area);
        return false;
      case "lunchbox.bedroom":
        items.add("lunchbox");
        removeSite(site.id);
        emitAlert(
          "deal",
          "Lunchbox picked up — wash it at the kitchen sink.",
          player.area,
        );
        return false;
      case "biscuits.kitchen":
        if (items.has("biscuits")) {
          lastActionPrompt = "Already carrying biscuits.";
          return false;
        }
        items.add("biscuits");
        removeSite(site.id);
        emitAlert("deal", "Extra biscuits packed.", player.area);
        return false;
      case "water.kitchen":
        visitedWater = true;
        emitAlert(
          "deal",
          "Filled a glass of water — your kitchen excuse holds up.",
          player.area,
        );
        return false;
      case "sink.kitchen":
        visitedWater = true;
        if (items.has("lunchbox") && !washedLunchbox) {
          washedLunchbox = true;
          items.delete("lunchbox");
          items.add("washed");
          trust = Math.min(100, trust + balance.washTrust);
          for (const n of npcs) n.suspicion = Math.max(0, n.suspicion - 15);
          emitAlert(
            "deal",
            "Lunchbox washed (+20 trust, -15 suspicion).",
            player.area,
          );
        } else if (washedLunchbox) {
          lastActionPrompt = "Lunchbox already washed.";
        } else {
          lastActionPrompt =
            "Bring yesterday's lunchbox from the bedroom first.";
        }
        return false;
      case "mixer.kitchen":
        removeSite(site.id);
        mixerUntil = elapsed + balance.mixer;
        emitAlert(
          "deal",
          "Mixer running — kitchen footsteps masked for 8s.",
          player.area,
        );
        return false;
      case "hide.wardrobe":
        hidden = true;
        hiddenSiteId = site.id;
        for (const n of npcs) {
          if (watching(n)) {
            n.sawPlayerHideAt = { ...player };
            n.stateUntil = elapsed + 10;
            n.goal = { ...player };
            n.state = "search";
          }
        }
        emitAlert("deal", "Hidden inside wardrobe.", player.area);
        return false;
      case "gate.main":
      case "gate.side":
        return attemptGateExit(site.id);
      default:
        return false;
    }
  }

  function advanceWorld(frame: Frame): void {
    const dt = frame.dt;
    elapsed += dt;
    left = Math.max(0, left - dt);

    if (!eventStarted && elapsed >= 12 / diff.gain) {
      eventStarted = true;
      if (level === "midnight") {
        darkUntil = elapsed + 12;
        emitAlert("ring", "Power cut! Short sight for 12s.");
      }
      if (level === "function") {
        emitAlert(
          "ring",
          "Delivery at veranda. Sign to distract the watchman.",
        );
        for (const n of npcs) if (n.id.startsWith("guest")) n.patrolIndex = 0;
      }
      if (level === "invasion")
        emitAlert("ring", "Tea is brewing. Chithi has her phone out!");
      if (level === "results")
        emitAlert(
          "search",
          "Appa is checking rooms. Open your study textbook.",
        );
      if (level === "home")
        emitAlert(
          "deal",
          "Down to veranda, through booth, then east to Arjun.",
        );
      if (level === "wedding")
        emitAlert("ring", "The car is waiting past the catering lane.");
      if (weekend)
        emitAlert(
          "deal",
          "Doorbell! Use the veranda delivery to occupy the watchman.",
        );
    }
    // Scheduled phone ring event (if not silenced)
    if (
      (weekend || level === "midnight") &&
      !phoneRang &&
      elapsed >= (weekend ? placement.phoneRingAt : 8)
    ) {
      phoneRang = true;
      if (!phoneSilent) {
        const phone = activeSites.find((s) => s.kind === "phone");
        if (phone)
          emitSound(
            phone.at,
            7,
            "ring",
            "Arjun is calling in the parents’ room!",
          );
      }
    }

    // Resolve the warned counteroffer against this run’s single contract.
    if (siblingContract?.status === "active") {
      if (chithiBetrayalAt > 0 && elapsed >= chithiBetrayalAt) {
        chithiBetrayalAt = -1;
        siblingContract.status = "betrayed";
        const appa = npcs.find((n) => n.id === "appa");
        if (appa && appa.state === "distracted") appa.state = "resume";
        emitAlert(
          "betrayal",
          "CONTRACT TERMINATED. The family offered ₹100.",
          player.area,
        );
      } else if (elapsed >= siblingContract.expiresAt) {
        siblingContract.status = "expired";
        const appa = npcs.find((n) => n.id === "appa");
        if (appa && appa.state === "distracted") appa.state = "resume";
        emitAlert("deal", "Sibling diversion ended.", player.area);
      }
    }

    // Deliver delayed reports (2s delay, once per incident)
    for (let i = pendingReports.length - 1; i >= 0; i--) {
      const rep = pendingReports[i];
      if (elapsed >= rep.deliverAt) {
        pendingReports.splice(i, 1);
        raiseHouseholdOnce(rep.incidentId, rep.alertDelta);
        emitAlert("report", rep.fact, rep.place.area, rep.place, 4);
        // Dispatch nearest parent to investigate reported last known place
        const responder =
          npcs.find((n) => n.id === "appa" && n.state !== "distracted") ??
          npcs.find((n) => n.id === "amma");
        if (responder) {
          responder.goal = { ...rep.place };
          responder.state =
            household >= alertThresholds.search ? "search" : "investigate";
          responder.stateUntil = elapsed + 8.0;
        }
      }
    }

    // Footstep sound emission on player travel
    if (frame.gait !== "idle" && !hidden && phase === "playing") {
      if (
        frame.gait === "run" &&
        player.area === "compound" &&
        !items.has("slippers")
      ) {
        if (elapsed >= sprintUntil && level !== "home")
          emitAlert(
            "search",
            "Gate rattles at a sprint. Slow down for 3s or use slippers.",
          );
        sprintUntil = elapsed + 3;
      }
      const baseNoise = balance.noise[frame.gait];
      const shoeMod = items.has("shoes")
        ? 1.25
        : items.has("slippers")
          ? 0.5
          : 1.0;
      const stepDist = balance.speed[frame.gait] * dt;
      stepAccumulator += stepDist;
      if (stepAccumulator >= 1.0) {
        stepAccumulator -= 1.0;
        emitSound(player, baseNoise * shoeMod, "step", "");
      }
    }

    // NPC AI think ticks (0.1s cadence)
    thinkAccumulator += dt;
    while (!outcome && thinkAccumulator + 1e-9 >= balance.think) {
      thinkAccumulator -= balance.think;
      tickNpcs(balance.think);
    }
  }

  function tickNpcs(dt: number): void {
    if (elapsed - lastSeen > 4 && household < 100)
      household = Math.max(0, household - dt);
    for (const npc of npcs) {
      pruneMemories(npc, elapsed);
      if (activeChoice?.speaker === npc.id) continue;
      if (passive(npc)) {
        if (
          npc.patrol.length > 1 &&
          stepNpcMovement(npc, npc.patrol[npc.patrolIndex], house, 1.3, dt)
        )
          npc.patrolIndex = (npc.patrolIndex + 1) % npc.patrol.length;
        continue;
      }
      if (
        level === "midnight" &&
        npc.area !== "compound" &&
        !npc.goal &&
        npc.suspicion === 0
      )
        continue;

      if (npc.state === "distracted") {
        if (elapsed >= npc.stateUntil) npc.state = "resume";
        continue;
      }

      // Dog proximity bark
      if (npc.id === "dog") {
        dogQuieted = false;
        if (
          npc.patrol.length > 1 &&
          stepNpcMovement(npc, npc.patrol[npc.patrolIndex], house, 1.6, dt)
        )
          npc.patrolIndex = (npc.patrolIndex + 1) % npc.patrol.length;
        if (
          elapsed - lastBark >= 4 &&
          !hidden &&
          npc.area === player.area &&
          !house.floors[npc.area]!.blocked(npc.pos, player, "sight") &&
          dist2(npc.pos, player) <= 2.5
        ) {
          lastBark = elapsed;
          emitSound(
            { area: npc.area, x: npc.pos.x, y: npc.pos.y },
            7,
            "bark",
            "Dog barked at your approach!",
          );
          npc.suspicion = Math.min(100, npc.suspicion + 5 * diff.gain);
          raiseHouseholdOnce(`dog_bark:${Math.floor(elapsed / 4)}`, 14);
        }
        continue;
      }

      const seesPlayer =
        (!hidden ||
          (npc.sawPlayerHideAt &&
            dist2(npc.pos, npc.sawPlayerHideAt) <= 1.5)) &&
        inVisionCone(npc, player, house, vision());

      if (seesPlayer) {
        lastSeen = elapsed;
        npc.quietSeconds = 0;
        if (
          (npc.state === "routine" || npc.state === "resume") &&
          npc.suspicion < 1
        )
          emitAlert("spotted", npc.id + " spotted you. Break sight!");
        // Check remembered water excuse contradiction (Appa remembers 45s!)
        if (
          npc.id === "appa" &&
          waterExcuseWitness === "appa" &&
          elapsed <= waterExcuseUntil &&
          !visitedWater &&
          items.has("shoes")
        ) {
          waterExcuseWitness = "";
          npc.suspicion = Math.min(100, npc.suspicion + 35 * diff.gain);
          raiseHouseholdOnce("water_contradiction", 28);
          addMemory(
            npc,
            "contradiction:shoes",
            "Saw shoes after water excuse without visiting sink.",
            elapsed,
            player,
            60,
          );
          if (npc.suspicion >= 100 || household >= 100) {
            finishRun(
              false,
              "The Prisoner",
              "Appa saw your shoes after you said you were getting water.",
              "Visit the sink before crossing the hall, or wait to equip shoes.",
              "Appa",
            );
            return;
          }
          emitAlert(
            "spotted",
            "Appa noticed your shoes after the water excuse!",
            npc.area,
          );
        }

        // Chithi / Neighbour queue a 2-second delayed report
        if (
          (npc.id === "chithi" || npc.id === "neighbour") &&
          npc.suspicion >= 8
        ) {
          queueReport(
            `sighting:${npc.id}:${Math.floor(elapsed / 6)}`,
            npc.id,
            `${npc.id === "chithi" ? "Chithi" : "Neighbour"} reported seeing you in ${player.area}!`,
            player,
            22,
          );
        }

        // Continuous suspicion gain
        const rate =
          (items.has("shoes") ? 16 : 12) *
          diff.gain *
          (permission && household < alertThresholds.lockdown ? 0.3 : 1) *
          (items.has("changed") ? (npc.id === "appa" ? 1.3 : 0.7) : 1);
        npc.stateUntil = elapsed + 5 * diff.gain;
        if (
          npc.suspicion >= alertThresholds.question &&
          elapsed > nextQuestion &&
          npc.id === "appa" &&
          !permission &&
          !activeChoice &&
          dist2(npc.pos, player) <= 1.5
        ) {
          nextQuestion = elapsed + 18;
          handleUseSite("appa");
        }
        if (
          npc.suspicion >= alertThresholds.investigate &&
          !npc.memories.some((m) => m.incidentId === "warning") &&
          !["chithi", "neighbour"].includes(npc.id)
        ) {
          addMemory(
            npc,
            "warning",
            "Watched a suspicious crossing",
            elapsed,
            player,
            10,
          );
          emitAlert("search", npc.id + " is calling home. Leave sight!");
          queueReport(
            npc.id + elapsed,
            npc.id,
            npc.id + " reported your crossing in " + player.area,
            player,
            22,
          );
        }
        npc.suspicion = Math.min(100, npc.suspicion + rate * dt);
        peak = Math.max(peak, npc.suspicion);
        npc.goal = { ...player };
        if (npc.suspicion >= alertThresholds.search) npc.state = "search";
        else if (npc.suspicion >= alertThresholds.investigate)
          npc.state = "investigate";
        else npc.state = "notice";

        if (npc.suspicion >= 100) {
          finishRun(
            false,
            "The Prisoner",
            `You stayed in sight too long near the ${house.floors[player.area]!.roomAt(player).toLowerCase()}.`,
            "Break line of sight, use cover, or distract observers before crossing.",
            npc.id,
          );
          return;
        }
      } else {
        npc.quietSeconds += dt;
        // Local recovery after 4 quiet seconds (memories persist!)
        if (npc.quietSeconds >= QUIET_RECOVERY_DELAY && npc.suspicion > 0) {
          npc.suspicion = Math.max(0, npc.suspicion - LOCAL_RECOVERY_RATE * dt);
        }
      }

      // Movement along goal (pursuit / stair travel) or routine patrol
      if (npc.goal && (npc.state === "investigate" || npc.state === "search")) {
        const arrived = stepNpcMovement(npc, npc.goal, house, 2.4, dt);
        if (arrived || elapsed >= npc.stateUntil) {
          if (
            npc.sawPlayerHideAt &&
            hidden &&
            npc.area === player.area &&
            dist2(npc.pos, npc.sawPlayerHideAt) <= 1.5
          ) {
            finishRun(
              false,
              "The Prisoner",
              `${npc.id} saw you hide and searched the wardrobe!`,
              "Break line of sight before entering hiding cover.",
              npc.id,
            );
            return;
          }
          npc.goal = null;
          npc.state = "resume";
        }
      } else if (!seesPlayer && npc.patrol.length > 1) {
        const target = npc.patrol[npc.patrolIndex % npc.patrol.length];
        const arrived = stepNpcMovement(npc, target, house, 1.8, dt);
        if (arrived) {
          npc.patrolWait += dt;
          if (npc.patrolWait >= 1.2) {
            npc.patrolWait = 0;
            npc.patrolIndex = (npc.patrolIndex + 1) % npc.patrol.length;
          }
        }
        if (npc.state === "resume") npc.state = "routine";
      } else if (npc.state === "resume") {
        const homeArrived = stepNpcMovement(npc, npc.home, house, 2.0, dt);
        if (homeArrived) npc.state = "routine";
      }
    }
  }

  function buildTasks(): Task[] {
    if (!weekend)
      return [
        { id: item, label: task, done: items.has(item), optional: false },
        {
          id: "exit",
          label: destination,
          done: !!outcome?.won,
          optional: false,
        },
      ];
    return [
      {
        id: "ticket",
        label: hasTicket
          ? "Ticket secured"
          : placement.walletSiteId === "wallet.laundry"
            ? "Get wallet from laundry (or call Arjun)"
            : "Get wallet from study (or call Arjun)",
        done: hasTicket,
        optional: false,
      },
      {
        id: "exit",
        label: "Cross main or side gate to street",
        done: Boolean(outcome?.won),
        optional: false,
      },
      {
        id: "lunchbox",
        label: "Wash lunchbox at sink for Amma's permission",
        done: washedLunchbox,
        optional: true,
      },
    ];
  }

  function buildView(): CampaignView {
    const view: CampaignView = {
      runId: config.runId,
      phase,
      left,
      cash,
      trust,
      suspicion: maxSuspicion(),
      peak: Math.max(peak, maxSuspicion()),
      permission,
      items: Array.from(items),
      actors: npcs.map((n) => ({
        id: n.id,
        area: n.area,
        pos: { x: n.pos.x, y: n.pos.y },
        facingDeg: n.facingDeg,
        state:
          activeChoice?.speaker === n.id
            ? "question"
            : level === "midnight" &&
                n.area !== "compound" &&
                !n.goal &&
                !n.suspicion
              ? "asleep"
              : n.state,
        suspicion: n.suspicion,
      })),
      objective: !weekend
        ? items.has(item)
          ? destination
          : task
        : !hasTicket
          ? placement.walletClue
          : permission
            ? "Permission granted — cross the main gate"
            : "Reach the main or side gate",
      prompt:
        phase === "choice" && activeChoice
          ? activeChoice.prompt
          : lastActionPrompt,
      choices:
        phase === "choice" && activeChoice
          ? activeChoice.choices.map((c) => ({ ...c }))
          : [],
      alerts: alerts.map((a) => ({
        ...a,
        pos: a.pos ? { ...a.pos } : undefined,
      })),
      ending,
      tip,
      run: {
        speaker: activeChoice?.speaker,
        sight: vision(),
        seed: config.seed,
        area: player.area,
        player: { ...player },
        household,
        tasks: buildTasks(),
        sites: activeSites.map((s) => ({ ...s, at: { ...s.at } })),
        hidden,
        answerSeconds:
          phase === "choice" && activeChoice
            ? Math.max(0, Math.ceil(activeChoice.remainingSeconds))
            : undefined,
        outcome: outcome ? { ...outcome } : undefined,
      },
    };
    if (view.run.outcome) Object.freeze(view.run.outcome);
    return Object.freeze(view);
  }

  let current: CampaignView = buildView();
  if (!isCampaignView(current)) {
    throw new Error("V2 sim initial snapshot failed isCampaignView guard");
  }

  function step(frame: Frame): View {
    if (disposed || phase === "result") return current;
    if (
      !Number.isFinite(frame.dt) ||
      frame.dt < 0 ||
      !Number.isFinite(frame.player.x) ||
      !Number.isFinite(frame.player.y)
    ) {
      return current;
    }

    if (
      frame.actions.length ||
      elapsed >= promptUntil ||
      (frame.gait !== "idle" && dist2(frame.player, player) > 0)
    )
      lastActionPrompt = "";
    if (frame.actions.length) promptUntil = elapsed + 2;
    const valid = frame.area === player.area;
    const action = valid ? frame.actions[0] : undefined;

    // Dialogue choice state: runs on game time with visible response window & neutral timeout!
    if (phase === "choice" && activeChoice) {
      if (action) {
        handleChoiceAction(action);
      }
      if (activeChoice && frame.dt > 0) {
        activeChoice.remainingSeconds -= frame.dt;
        if (activeChoice.remainingSeconds <= 0) {
          // Neutral timeout: adds suspicion & releases movement (NO instant loss for silence!)
          const sp = npcs.find((n) => n.id === activeChoice?.speaker);
          if (sp) sp.suspicion = Math.min(95, sp.suspicion + 15 * diff.gain);
          raiseHouseholdOnce(`timeout_q:${Math.floor(elapsed)}`, 12);
          emitAlert(
            "spotted",
            "You hesitated too long to answer.",
            player.area,
          );
          activeChoice = null;
          phase = "playing";
        }
      }
      advanceWorld({ ...frame, gait: "idle" });
    } else {
      const floor = house.floors[player.area];
      if (!hidden && floor && valid) {
        const nextPt = { x: frame.player.x, y: frame.player.y };
        const moveDist = dist2(player, nextPt);
        if (
          moveDist > 0 &&
          frame.gait !== "idle" &&
          moveDist <= balance.speed[frame.gait] * frame.dt + 1e-7 &&
          floor.stepOK(player, nextPt)
        ) {
          distanceWalked += moveDist;
          player = { area: player.area, x: nextPt.x, y: nextPt.y };
        }
      }

      let exit: string | undefined;
      if (action?.type === "travel" || action?.type === "use") {
        const pool = hidden
          ? activeSites.filter((s) => s.id === hiddenSiteId)
          : [...activeSites, ...travel, ...actorSites(npcs)];
        const target = nearestTarget(house, player, pool);
        if (
          target &&
          target.id === action.id &&
          (target.kind === "travel") === (action.type === "travel")
        ) {
          if (action.type === "travel") handleTravel(action.id);
          else if (["gate.main", "gate.side", "car.venue"].includes(action.id))
            exit = action.id;
          else handleUseSite(action.id);
        }
      }
      if (frame.dt > 0)
        advanceWorld(
          action?.type === "travel" || !valid
            ? { ...frame, gait: "idle" }
            : frame,
        );
      if (
        exit &&
        !outcome &&
        household < 100 &&
        maxSuspicion() < 100 &&
        left > 1e-8
      )
        handleUseSite(exit);
    }
    // 4. Tie-break order: capture -> deadline -> exit
    if (!outcome) {
      if (household >= 100 || maxSuspicion() >= 100) {
        finishRun(
          false,
          "The Prisoner",
          household >= 100
            ? "Too many reports. Family meeting in the hall."
            : "You stayed in sight too long.",
          "Break sight behind furniture and wait for the patrol to move on.",
          npcs.find((n) => n.suspicion >= 100)?.id,
        );
      } else if (left <= 1e-8) {
        finishRun(
          false,
          "Too Late",
          "Time ran out. " + destination + " next time.",
          weekend
            ? "Grab the wallet early or call Arjun to save time."
            : task + " first, then head straight outside.",
        );
      }
    }

    current = buildView();
    return current;
  }

  return {
    step,
    dispose() {
      disposed = true;
    },
  };
}
