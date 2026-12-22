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
  readonly kind: "sibling" | "amma" | "appa_question" | "watchman_question" | "paati";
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
  const items = new Set<string>(["college_id", "biscuits"]);
  const activeSites: Site[] = placement.activeSites.map((s) => ({ ...s, at: { ...s.at } }));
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
  const defaultSpawns: [string, Place][] = [
    ["amma", { area: "ground", x: 23, y: 3 }],
    ["appa", { area: "ground", x: 12, y: 12 }],
    ["sibling", { area: "first", x: 24, y: 16 }],
    ["watchman", { area: "compound", x: 9, y: 10 }],
    ["dog", { area: "compound", x: 25, y: 5 }],
  ];

  const npcs: V2Npc[] = [];
  for (const [id, fallback] of defaultSpawns) {
    const pos = spawns.get(id) ?? fallback;
    if (!house.floors[pos.area]) continue;
    const pts = patrols.get(id) ?? [pos];
    const startIdx = pts.length > 0 ? placement.patrolOffsetTicks % pts.length : 0;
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

  // Optional chapter visitors if spawn markers exist in house
  for (const extraId of ["chithi", "paati", "neighbour"] as const) {
    const pos = spawns.get(extraId);
    if (pos && house.floors[pos.area]) {
      const pts = patrols.get(extraId) ?? [pos];
      npcs.push({
        id: extraId,
        area: pos.area,
        pos: { x: pos.x, y: pos.y },
        facingDeg: 90,
        state: "routine",
        suspicion: 0,
        home: { ...pos },
        patrol: pts,
        patrolIndex: 0,
        patrolWait: 0,
        goal: null,
        stateUntil: 0,
        quietSeconds: 0,
        sawPlayerHideAt: null,
        memories: [],
      });
    }
  }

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
    household = Math.min(100, household + delta * diff.gain);
    peak = Math.max(peak, household);
  }

  function maxSuspicion(): number {
    let m = 0;
    for (const n of npcs) {
      if (n.id !== "sibling") m = Math.max(m, n.suspicion);
    }
    return Math.min(100, Math.max(m, household));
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

  function emitSound(origin: Place, radius: number, cue: string, text: string): void {
    let effRadius = radius;
    if (
      cue === "step" &&
      origin.area === "ground" &&
      elapsed < mixerUntil
    ) {
      const floor = house.floors.ground;
      if (floor && floor.roomAt(origin).toLowerCase().includes("kitchen")) {
        effRadius *= 0.5;
      }
    }
    emitAlert(cue, text, origin.area, origin, effRadius);

    for (const npc of npcs) {
      if (npc.id === "sibling" || npc.state === "distracted") continue;
      if (hearsSound(npc, origin, effRadius, house)) {
        npc.goal = { ...origin };
        npc.state = cue === "clatter" || cue === "bark" ? "search" : "investigate";
        npc.stateUntil = elapsed + 5.0;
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
    phase = "choice";
    activeChoice = choice;
    lastActionPrompt = choice.prompt;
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
        if (config.demo) chithiBetrayalAt = elapsed + 2.0;
        emitAlert("deal", "₹30 paid. Sibling is distracting Appa for 10s.", player.area);
      } else {
        lastActionPrompt = "Declined sibling contract.";
      }
      return;
    }

    if (ctx.kind === "amma") {
      if (picked.id === "promise") {
        if (trust >= balance.permissionTrust) {
          permission = true;
          emitAlert("permission", "Amma granted permission. Be back by 7 PM.", player.area);
        } else {
          lastActionPrompt = "Wash your lunchbox at the kitchen sink first (need 60 trust).";
        }
      }
      return;
    }

    if (ctx.kind === "appa_question") {
      const appa = npcs.find((n) => n.id === "appa");
      if (picked.id === "water") {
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
          appa.suspicion = Math.max(0, appa.suspicion - 10);
        }
        emitAlert("deal", "Appa accepted the water excuse — visit the sink to keep it credible.", player.area);
      } else if (picked.id === "honest_errand" && permission) {
        if (appa) appa.state = "resume";
        emitAlert("permission", "Appa saw Amma's permission and stood down.", player.area);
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
          watchman.suspicion = 0;
        }
        emitAlert("permission", "Watchman cleared your permitted exit.", player.area);
      } else if (picked.id === "excuse_shop") {
        lies += 1;
        if (watchman) {
          watchman.suspicion = Math.min(100, watchman.suspicion + 15 * diff.gain);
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
          watchman.suspicion = Math.min(100, watchman.suspicion + 20 * diff.gain);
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
    if (link.from.area !== player.area || dist2(player, link.from) > balance.reach) {
      lastActionPrompt = "Move closer to the doorway or stairs.";
      return;
    }
    if (link.requires && !items.has(link.requires)) {
      lastActionPrompt = `Locked — requires ${link.requires === "key" ? "spare key from study" : link.requires}.`;
      return;
    }
    const prevArea = player.area;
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
    if (!hasTicket) {
      lastActionPrompt =
        "Cannot leave without a ticket — grab your wallet or call Arjun from the phone.";
      return false;
    }
    if (gateId === "gate.side") {
      if (!items.has("key")) {
        lastActionPrompt = "Side gate is locked — collect the spare key from the study.";
        return false;
      }
      const dog = npcs.find((n) => n.id === "dog" && n.area === player.area);
      if (dog && !dogQuieted && dist2(dog.pos, player) <= 4.5) {
        if (items.has("biscuits")) {
          items.delete("biscuits");
          dogQuieted = true;
          dog.state = "distracted";
          dog.stateUntil = elapsed + 20;
          emitAlert("deal", "Tossed biscuits to the dog — side gate is clear!", player.area);
        } else {
          emitSound({ area: dog.area, x: dog.pos.x, y: dog.pos.y }, 7, "bark", "The dog is barking at the side gate!");
          lastActionPrompt = "Blocked: Dog barking — bring biscuits or wait for a gap.";
          return false;
        }
      }
      finishRun(
        true,
        peak === 0 ? "The Ghost" : "The Great Escape",
        "Slipped out through the side gate with your ticket.",
        "Enjoy the outing!",
        undefined,
        "side",
      );
      return true;
    }

    // Main gate: permission clears routine watchman check; otherwise must be unseen
    const watchman = npcs.find((n) => n.id === "watchman" && n.area === player.area);
    const seenAtGate = npcs.some(
      (n) =>
        n.id !== "sibling" &&
        n.id !== "dog" &&
        inVisionCone(n, player, house, diff.vision),
    );
    if (permission) {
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
    if (seenAtGate || (watchman && dist2(watchman.pos, player) <= 3.5 && !items.has("shoes"))) {
      if (watchman) {
        watchman.suspicion = Math.min(100, watchman.suspicion + 20 * diff.gain);
        openChoice({
          kind: "watchman_question",
          speaker: "watchman",
          prompt: !items.has("shoes")
            ? "Going out barefoot without permission, thambi?"
            : "Where are you heading? Did Amma approve?",
          choices: [
            ...(permission ? [{ id: "show_permission", label: "Show Amma's permission" }] : []),
            { id: "excuse_shop", label: "Quick errand at the corner shop" },
            { id: "cancel", label: "Step back inside" },
          ],
          remainingSeconds: QUESTION_WINDOW_SECONDS,
        });
      }
      lastActionPrompt = "Main gate watched — get permission, wait for a gap, or use the side gate.";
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
        lastActionPrompt = "";
        return false;
      }
      lastActionPrompt = "Leave hiding cover first (press E).";
      return false;
    }

    // Check actor interaction first
    const actorNpc = npcs.find((n) => n.id === siteId && n.area === player.area);
    if (actorNpc && dist2(player, actorNpc.pos) <= balance.reach) {
      if (actorNpc.id === "sibling") {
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
          lastActionPrompt = "Amma: Wash yesterday's lunchbox at the sink first!";
        }
        return false;
      }
      if (actorNpc.id === "appa") {
        openChoice({
          kind: "appa_question",
          speaker: "appa",
          prompt: items.has("shoes")
            ? "Water? Then why are you wearing shoes?"
            : "Where are you wandering in the hall?",
          choices: [
            { id: "water", label: "Just getting water from the kitchen" },
            ...(permission ? [{ id: "honest_errand", label: "Amma gave permission" }] : []),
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
        emitAlert("deal", "Gave biscuits to the dog — quiet for 20s.", player.area);
        return false;
      }
      return false;
    }

    const site = activeSites.find((s) => s.id === siteId);
    if (!site || site.at.area !== player.area || dist2(player, site.at) > balance.reach) {
      return false;
    }

    switch (site.id) {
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
        emitAlert("deal", "Spare key collected — unlocks side gate and terrace latch.", player.area);
        return false;
      case "phone.parents":
        items.add("phone");
        phoneSilent = true;
        if (!arjunAsked) {
          arjunAsked = true;
          hasTicket = true;
          left = Math.max(0, left - 30);
          emitAlert("deal", "Called Arjun (-30s, ticket sorted) & switched phone to silent.", player.area);
        } else {
          emitAlert("deal", "Phone set to silent mode.", player.area);
        }
        removeSite(site.id);
        return false;
      case "shoes.hall":
        items.add("shoes");
        removeSite(site.id);
        emitAlert("deal", "Shoes equipped — avoids watchman questions, louder steps.", player.area);
        return false;
      case "slippers.bedroom":
        items.add("slippers");
        removeSite(site.id);
        emitAlert("deal", "Slippers equipped — footsteps halved.", player.area);
        return false;
      case "lunchbox.bedroom":
        items.add("lunchbox");
        removeSite(site.id);
        emitAlert("deal", "Lunchbox picked up — wash it at the kitchen sink.", player.area);
        return false;
      case "biscuits.kitchen":
        items.add("biscuits");
        removeSite(site.id);
        emitAlert("deal", "Extra biscuits packed.", player.area);
        return false;
      case "water.kitchen":
        visitedWater = true;
        emitAlert("deal", "Filled a glass of water — your kitchen excuse holds up.", player.area);
        return false;
      case "sink.kitchen":
        visitedWater = true;
        if (items.has("lunchbox") && !washedLunchbox) {
          washedLunchbox = true;
          items.delete("lunchbox");
          items.add("washed");
          trust = Math.min(100, trust + balance.washTrust);
          for (const n of npcs) n.suspicion = Math.max(0, n.suspicion - 15);
          emitAlert("deal", "Lunchbox washed (+20 trust, -15 suspicion).", player.area);
        } else if (washedLunchbox) {
          lastActionPrompt = "Lunchbox already washed.";
        } else {
          lastActionPrompt = "Bring yesterday's lunchbox from the bedroom first.";
        }
        return false;
      case "mixer.kitchen":
        mixerUntil = elapsed + balance.mixer;
        emitAlert("deal", "Mixer running — kitchen footsteps masked for 8s.", player.area);
        return false;
      case "hide.wardrobe":
        hidden = true;
        hiddenSiteId = site.id;
        for (const n of npcs) {
          if (n.id !== "sibling" && inVisionCone(n, player, house, diff.vision)) {
            n.sawPlayerHideAt = { ...player };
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

    // Scheduled phone ring event (if not silenced)
    if (!phoneRang && elapsed >= placement.phoneRingAt) {
      phoneRang = true;
      if (!phoneSilent) {
        emitSound(player, 6, "ring", "Arjun is calling! Your phone rang loudly!");
        raiseHouseholdOnce("phone_ring", 15);
      }
    }

    // Sibling contract expiry / ?demo Chithi buyout
    if (siblingContract?.status === "active") {
      if (chithiBetrayalAt > 0 && elapsed >= chithiBetrayalAt) {
        chithiBetrayalAt = -1;
        siblingContract.status = "betrayed";
        const appa = npcs.find((n) => n.id === "appa");
        if (appa && appa.state === "distracted") appa.state = "resume";
        emitAlert("betrayal", "CONTRACT TERMINATED. Chithi offered ₹100.", player.area);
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
          responder.state = household >= 61 ? "search" : "investigate";
          responder.stateUntil = elapsed + 8.0;
        }
      }
    }

    // Footstep sound emission on player travel
    if (frame.gait !== "idle" && !hidden) {
      const baseNoise = balance.noise[frame.gait];
      const shoeMod = items.has("shoes") ? 1.25 : items.has("slippers") ? 0.5 : 1.0;
      const stepDist = balance.speed[frame.gait] * dt;
      stepAccumulator += stepDist;
      if (stepAccumulator >= 1.0) {
        stepAccumulator -= 1.0;
        emitSound(player, baseNoise * shoeMod, "step", "");
      }
    }

    // NPC AI think ticks (0.1s cadence)
    thinkAccumulator += dt;
    while (thinkAccumulator + 1e-9 >= balance.think) {
      thinkAccumulator -= balance.think;
      tickNpcs(balance.think);
    }
  }

  function tickNpcs(dt: number): void {
    for (const npc of npcs) {
      pruneMemories(npc, elapsed);
      if (npc.id === "sibling") continue;

      if (npc.state === "distracted") {
        if (elapsed >= npc.stateUntil) npc.state = "resume";
        continue;
      }

      // Dog proximity bark
      if (npc.id === "dog") {
        if (!dogQuieted && !hidden && npc.area === player.area && dist2(npc.pos, player) <= 2.5) {
          emitSound({ area: npc.area, x: npc.pos.x, y: npc.pos.y }, 7, "bark", "Dog barked at your approach!");
          npc.suspicion = Math.min(100, npc.suspicion + 15 * diff.gain);
          raiseHouseholdOnce(`dog_bark:${Math.floor(elapsed / 4)}`, 14);
        }
        continue;
      }

      const seesPlayer =
        (!hidden || (npc.sawPlayerHideAt && dist2(npc.pos, npc.sawPlayerHideAt) <= 1.5)) &&
        inVisionCone(npc, player, house, diff.vision);

      if (seesPlayer) {
        npc.quietSeconds = 0;

        // Check remembered water excuse contradiction (Appa remembers 45s!)
        if (
          npc.id === "appa" &&
          waterExcuseWitness === "appa" &&
          elapsed <= waterExcuseUntil &&
          !visitedWater &&
          items.has("shoes")
        ) {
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
          emitAlert("spotted", "Appa noticed your shoes after the water excuse!", npc.area);
        }

        // Chithi / Neighbour queue a 2-second delayed report
        if (npc.id === "chithi" || npc.id === "neighbour") {
          queueReport(
            `sighting:${npc.id}:${Math.floor(elapsed / 6)}`,
            npc.id,
            `${npc.id === "chithi" ? "Chithi" : "Neighbour"} reported seeing you in ${player.area}!`,
            player,
            22,
          );
        }

        // Continuous suspicion gain
        const rate = (items.has("shoes") ? 14 : 10) * diff.gain;
        npc.suspicion = Math.min(100, npc.suspicion + rate * dt);
        peak = Math.max(peak, npc.suspicion);
        npc.goal = { ...player };
        if (npc.suspicion >= 61) npc.state = "search";
        else if (npc.suspicion >= 21) npc.state = "investigate";
        else npc.state = "notice";

        if (npc.suspicion >= 100) {
          finishRun(
            false,
            "The Prisoner",
            `${npc.id.charAt(0).toUpperCase() + npc.id.slice(1)} caught you in ${player.area}.`,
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
          if (npc.sawPlayerHideAt && hidden && dist2(npc.pos, npc.sawPlayerHideAt) <= 1.5) {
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
      } else if (npc.patrol.length > 1) {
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
        state: n.state,
        suspicion: n.suspicion,
      })),
      objective:
        !hasTicket
          ? placement.walletClue
          : permission
            ? "Permission granted — cross the main gate"
            : "Reach the main or side gate",
      prompt: phase === "choice" && activeChoice ? activeChoice.prompt : lastActionPrompt,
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
    return structuredClone(view);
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

    const action = frame.actions[0];

    // Dialogue choice state: runs on game time with visible response window & neutral timeout!
    if (phase === "choice" && activeChoice) {
      if (action) {
        handleChoiceAction(action);
      } else if (frame.dt > 0) {
        elapsed += frame.dt;
        left = Math.max(0, left - frame.dt);
        activeChoice.remainingSeconds -= frame.dt;
        if (activeChoice.remainingSeconds <= 0) {
          // Neutral timeout: adds suspicion & releases movement (NO instant loss for silence!)
          const sp = npcs.find((n) => n.id === activeChoice?.speaker);
          if (sp) sp.suspicion = Math.min(95, sp.suspicion + 15 * diff.gain);
          raiseHouseholdOnce(`timeout_q:${Math.floor(elapsed)}`, 12);
          emitAlert("spotted", "You hesitated too long to answer.", player.area);
          activeChoice = null;
          phase = "playing";
        }
      }
      // Resolve capture/timeout on tie
      if ((phase as string) !== "result") {
        if (household >= 100 || maxSuspicion() >= 100) {
          finishRun(
            false,
            "The Prisoner",
            "Household alert hit 100% — Family Meeting convened.",
            "Lower suspicion before crossing watched rooms.",
          );
        } else if (left <= 0) {
          finishRun(
            false,
            "Too Late",
            "5:45 PM passed before you reached the street.",
            "Take the utility stairs or call Arjun to save time.",
          );
        }
      }
      current = buildView();
      return current;
    }

    // 1. Validate movement on current floor (reject illegal steps, stale area, or hidden)
    const floor = house.floors[player.area];
    if (
      !hidden &&
      floor &&
      (!frame.area || frame.area === player.area)
    ) {
      const nextPt = { x: frame.player.x, y: frame.player.y };
      const moveDist = dist2(player, nextPt);
      if (moveDist > 0 && floor.stepOK(player, nextPt)) {
        distanceWalked += moveDist;
        player = { area: player.area, x: nextPt.x, y: nextPt.y };
      }
    }

    // 2. Single action validation (travel or use)
    let exited = false;
    if (action?.type === "travel") {
      handleTravel(action.id);
    } else if (action?.type === "use") {
      exited = handleUseSite(action.id);
    }

    // 3. Advance world simulation if still playing
    if (phase === "playing" && !exited && frame.dt > 0) {
      advanceWorld(frame);
    }

    // 4. Tie-break order: capture -> deadline -> exit
    if ((phase as string) !== "result") {
      if (household >= 100 || maxSuspicion() >= 100) {
        finishRun(
          false,
          "The Prisoner",
          "Household alert hit 100% — Family Meeting convened.",
          "Break sightlines and avoid carrying shoes past Appa after a water excuse.",
        );
      } else if (left <= 0) {
        finishRun(
          false,
          "Too Late",
          "5:45 PM passed before you reached the street.",
          "Grab the wallet early or call Arjun to save time.",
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
