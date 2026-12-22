/**
 * PERMISSION DENIED — THE GREAT INDIAN ESCAPE
 * Production P3 Interface Entrypoint (mountUI)
 *
 * Strictly obeys the shared P1 ↔ P3 contract:
 *   export function mountUI(root: HTMLElement, send: (cmd: Command) => void): MountedUI
 *   returns { render(view: View | null, paused: boolean): void, dispose(): void }
 *
 * - Read-only consumer of View snapshots (never mutates simulation state).
 * - Owns dialogue keys 1–3 only (plus menu navigation when view === null).
 * - P1 owns WASD/Arrows, Shift, C, E, Escape, and R.
 * - Deduplicates alerts/audio cues strictly by (runId, alertId).
 * - Cleans up all timers, listeners, and transient audio on retry/new run/dispose.
 */

import type { Command, Config, View } from "../shared/types";
import { weekend } from "../shared/config";
import { GameAudioManager } from "./audio";
import {
  ACTOR_PROFILES,
  DIFFICULTY_DURATION_SECONDS,
  SUSPICION_BANDS,
  formatDeadlineClocks,
  resolveEndingTreatment,
  resolveItemMeta,
  resolveSuspicionBand,
  type RecognizedActorId,
  type SuspicionBand,
} from "./contract";
import { ensureUIStyles } from "./styles";

export type MountedUI = {
  render(view: View | null, paused: boolean): void;
  dispose(): void;
};

type MenuModal = "none" | "controls" | "settings";

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  text = "",
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function img(src: string, alt: string, className = ""): HTMLImageElement {
  const i = document.createElement("img");
  i.src = src;
  i.alt = alt;
  if (className) i.className = className;
  i.draggable = false;
  return i;
}

function detectSpeaker(view: View): RecognizedActorId | null {
  if (view.choices.some(c => c.id === "promise")) return "amma";
  if (view.choices.some(c => c.id === "hire")) return "sibling";
  const text = `${view.prompt} ${view.choices.map((c) => c.label).join(" ")}`.toLowerCase();
  // Check sibling/mercenary cues FIRST so "₹50, or I tell Amma." never resolves to Amma!
  if (
    text.includes("₹50") ||
    text.includes("counter with") ||
    text.includes("tell amma") ||
    text.includes("sibling") ||
    text.includes("diversion")
  ) {
    return "sibling";
  }
  if (text.includes("chithi")) {
    return "chithi";
  }
  if (text.includes("appa") || text.includes("marks")) {
    return "appa";
  }
  if (
    text.includes("amma") ||
    text.includes("kanna") ||
    text.includes("where are you going") ||
    text.includes("cricket at the park")
  ) {
    return "amma";
  }
  return "sibling";
}

function parsePromptParts(raw: string): { key: string | null; main: string; sub: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { key: null, main: "", sub: "" };
  const stripped = trimmed.startsWith("E  ") ? trimmed.slice(3).trim() : trimmed;
  const key = trimmed.startsWith("E  ") ? "E" : null;
  const parts = stripped.split("•").map((s) => s.trim()).filter(Boolean);
  return {
    key,
    main: parts[0] ?? stripped,
    sub: parts.slice(1).join(" • "),
  };
}

function makeStartConfig(): Config {
  const hasDemo =
    import.meta.env.DEV &&
    new URLSearchParams(window.location.search).has("demo");
  return {
    ...weekend,
    demo: hasDemo,
  };
}

const REDUCED_MOTION_KEY = "pd_reduced_motion_v1";

function loadReducedMotion(): boolean {
  try {
    return typeof window !== "undefined" && window.localStorage?.getItem(REDUCED_MOTION_KEY) === "true";
  } catch {
    return false;
  }
}

function saveReducedMotion(v: boolean): void {
  try {
    window.localStorage?.setItem(REDUCED_MOTION_KEY, String(v));
  } catch {
    // ignore
  }
}

export function mountUI(root: HTMLElement, send: (cmd: Command) => void): MountedUI {
  ensureUIStyles(document);

  const audio = new GameAudioManager();
  let disposed = false;

  // Root container setup (pointer-events: none preserved on #ui root!)
  const shell = el("div", "pd-root");
  const grain = el("div", "pd-grain");
  shell.appendChild(grain);
  root.replaceChildren(shell);

  let reducedMotion = loadReducedMotion();
  shell.setAttribute("data-reduced-motion", String(reducedMotion));

  // Local presentation state
  let currentView: View | null = null;
  let currentPaused = false;
  let currentRunId = "";
  let totalDuration = DIFFICULTY_DURATION_SECONDS.medium;
  let lastBand: SuspicionBand | null = null;
  let lastCash: number | null = null;
  let cashFlashTimer: ReturnType<typeof setTimeout> | null = null;
  let menuModal: MenuModal = "none";
  let openingActive = false;
  let openingSeenThisSession = false;
  let menuSelectionIndex = 0;

  // Deduplicated alert tracking
  const seenAlerts = new Set<number>();
  let activeToasts: { id: number; text: string; cue: string; expiresAt: number }[] = [];
  let showpiece: {
    id: number;
    kind: "betrayal" | "clatter" | "permission";
    kicker: string;
    detail: string;
    icon: string;
    stamp?: string;
    expiresAt: number;
  } | null = null;
  let showpieceTimer: ReturnType<typeof setTimeout> | null = null;
  let cancelGagVisible = false;
  let cancelGagTimer: ReturnType<typeof setTimeout> | null = null;

  // Dirty-render stamps to avoid DOM thrashing every 60fps tick
  let lastTitleStamp = "";
  let lastHudStamp = "";
  let lastDialogStamp = "";
  let lastModalStamp = "";
  let lastResultStamp = "";
  let lastTickSoundSec = -1;

  // Persistent DOM layers (updated surgically)
  const titleLayer = el("section", "pd-title-screen");
  titleLayer.setAttribute("aria-label", "Permission Denied Main Menu");

  const openingLayer = el("section", "pd-opening-overlay");
  openingLayer.hidden = true;
  openingLayer.setAttribute("aria-label", "Opening Message");

  const hudLayer = el("div", "pd-hud");
  hudLayer.hidden = true;
  const vignette = el("div", "pd-vignette");
  const letterboxTop = el("div", "pd-letterbox-top");
  const letterboxBot = el("div", "pd-letterbox-bottom");
  const showpieceStage = el("div", "pd-showpiece-stage");
  const toastStack = el("div", "pd-toast-stack");
  toastStack.setAttribute("aria-live", "polite");

  const hudTop = el("div", "pd-hud-top");
  const objectiveBox = el("div", "pd-objective-box");
  const objectiveLabel = el("div", "pd-micro-label", "OBJECTIVE");
  const objectiveText = el("div", "pd-objective-text");
  objectiveBox.append(objectiveLabel, objectiveText);

  const deadlineBox = el("div", "pd-deadline-box");
  const deadlineFictional = el("div", "pd-deadline-fictional", "5:30 PM");
  const deadlineSub = el("div", "pd-deadline-sub");
  const deadlineSubLabel = el("span", "", "LEFT");
  const deadlineReal = el("span", "pd-deadline-real", "03:00");
  deadlineSub.append(deadlineSubLabel, deadlineReal);
  deadlineBox.append(deadlineFictional, deadlineSub);

  const statusCluster = el("div", "pd-status-cluster");
  const cashPill = el("div", "pd-cash-pill");
  const cashValue = el("span", "", "₹70");
  cashPill.append(cashValue);

  const permPill = el("div", "pd-permission-pill");
  const permIcon = img("/ui/icons/status-permission-locked.svg", "");
  const permText = el("span", "", "NO PERM");
  permPill.append(permIcon, permText);

  const hudMuteBtn = el("button", "pd-icon-btn");
  hudMuteBtn.type = "button";
  hudMuteBtn.setAttribute("aria-label", "Toggle Audio Mute");
  const hudMuteImg = img("/ui/icons/status-audio-on.svg", "");
  hudMuteBtn.append(hudMuteImg);
  hudMuteBtn.addEventListener("click", () => {
    audio.unlock();
    const muted = audio.toggleMute();
    syncMuteIcons(muted);
    send({ type: "mute" });
  });

  const hudPauseBtn = el("button", "pd-icon-btn");
  hudPauseBtn.type = "button";
  hudPauseBtn.setAttribute("aria-label", "Pause Game");
  hudPauseBtn.textContent = "❚❚";
  hudPauseBtn.style.fontFamily = "var(--pd-font-mono)";
  hudPauseBtn.style.fontSize = "0.75rem";
  hudPauseBtn.addEventListener("click", () => {
    audio.unlock();
    audio.playUI("pause");
    send({ type: "pause" });
  });

  statusCluster.append(cashPill, permPill, hudMuteBtn, hudPauseBtn);
  hudTop.append(objectiveBox, deadlineBox, statusCluster);

  const hudBottom = el("div", "pd-hud-bottom");
  const metersPanel = el("div", "pd-meters-panel");
  const suspHeader = el("div", "pd-suspicion-header");
  const suspTitle = el("div", "pd-suspicion-title");
  const suspIcon = img(SUSPICION_BANDS.relaxed.icon, "");
  const suspBandText = el("span", "", "RELAXED");
  suspTitle.append(suspIcon, suspBandText);
  const suspValText = el("span", "pd-suspicion-val", "0%");
  suspHeader.append(suspTitle, suspValText);

  const suspTrack = el("div", "pd-bar-track");
  const suspFill = el("div", "pd-bar-fill pd-bar-fill--suspicion");
  const suspTicks = el("div", "pd-bar-ticks");
  suspTrack.append(suspFill, suspTicks);

  const observerStrip = el("div", "pd-observer-strip");

  const trustRow = el("div", "pd-trust-row");
  const trustLabel = el("div", "pd-trust-label");
  trustLabel.append(img("/ui/icons/status-trust.svg", ""), el("span", "", "TRUST"));
  const trustValText = el("span", "", "40");
  trustValText.style.fontFamily = "var(--pd-font-mono)";
  trustValText.style.fontSize = "0.78rem";
  trustValText.style.color = "var(--pd-teal)";
  trustRow.append(trustLabel, trustValText);

  const trustTrack = el("div", "pd-bar-track pd-bar-track--thin");
  const trustFill = el("div", "pd-bar-fill pd-bar-fill--trust");
  trustTrack.append(trustFill);

  metersPanel.append(suspHeader, suspTrack, observerStrip, trustRow, trustTrack);

  const promptBox = el("div", "pd-prompt-box");
  promptBox.hidden = true;
  const promptKey = el("span", "pd-prompt-key", "E");
  const promptBody = el("div", "pd-prompt-body");
  const promptMain = el("div", "pd-prompt-main");
  const promptSub = el("div", "pd-prompt-sub");
  promptBody.append(promptMain, promptSub);
  promptBox.append(promptKey, promptBody);

  const inventoryBox = el("div", "pd-inventory-box");
  hudBottom.append(metersPanel, promptBox, inventoryBox);

  hudLayer.append(
    vignette,
    letterboxTop,
    letterboxBot,
    showpieceStage,
    toastStack,
    hudTop,
    hudBottom,
  );

  const dialogueLayer = el("div", "pd-dialogue-wrap");
  dialogueLayer.hidden = true;

  const modalLayer = el("div", "pd-modal-backdrop");
  modalLayer.hidden = true;

  const resultLayer = el("div", "pd-result-overlay");
  resultLayer.hidden = true;

  shell.append(
    titleLayer,
    openingLayer,
    hudLayer,
    dialogueLayer,
    modalLayer,
    resultLayer,
  );

  function syncMuteIcons(muted: boolean): void {
    const src = muted ? "/ui/icons/status-audio-off.svg" : "/ui/icons/status-audio-on.svg";
    hudMuteImg.src = src;
    hudMuteBtn.setAttribute("aria-pressed", String(muted));
    hudMuteBtn.title = muted ? "Unmute Audio" : "Mute Audio";
  }
  syncMuteIcons(audio.isMuted());

  function clearRunTransients(): void {
    seenAlerts.clear();
    activeToasts = [];
    showpiece = null;
    cancelGagVisible = false;
    lastCash = null;
    lastBand = null;
    lastTickSoundSec = -1;
    if (showpieceTimer) {
      clearTimeout(showpieceTimer);
      showpieceTimer = null;
    }
    if (cancelGagTimer) {
      clearTimeout(cancelGagTimer);
      cancelGagTimer = null;
    }
    if (cashFlashTimer) {
      clearTimeout(cashFlashTimer);
      cashFlashTimer = null;
    }
    showpieceStage.replaceChildren();
    toastStack.replaceChildren();
    hudLayer.removeAttribute("data-cinematic");
    cashPill.removeAttribute("data-flash");
    const oldDelta = cashPill.querySelector(".pd-cash-delta");
    oldDelta?.remove();
    audio.resetTransientAudio();
  }

  function startRunFlow(): void {
    audio.unlock();
    audio.playUI("confirm");
    if (!openingSeenThisSession) {
      openingSeenThisSession = true;
      openingActive = true;
      renderOpeningOverlay();
      audio.playUI("phone");
      return;
    }
    send({ type: "start", config: makeStartConfig() });
  }

  function commitStartFromOpening(): void {
    if (!openingActive) return;
    openingActive = false;
    openingLayer.hidden = true;
    openingLayer.replaceChildren();
    audio.playUI("confirm");
    send({ type: "start", config: makeStartConfig() });
  }

  function renderOpeningOverlay(): void {
    openingLayer.hidden = false;
    openingLayer.replaceChildren();
    titleLayer.hidden = true;

    const card = el("div", "pd-opening-card");
    const timeHdr = el("div", "pd-opening-time", "SATURDAY • 5:30 PM • BEDROOM");

    const phone = el("div", "pd-phone-screen");
    const sb = el("div", "pd-phone-statusbar");
    sb.append(
      el("span", "", "MESSAGES • ARJUN"),
      el("span", "pd-battery-low", "BATTERY 12%"),
    );

    const b1 = el("div", "pd-chat-bubble pd-chat-bubble--arjun");
    b1.append(
      el("span", "pd-chat-sender", "ARJUN"),
      el("span", "", "“Bro we’re all here. Where are you?”"),
    );

    const b2 = el("div", "pd-chat-bubble pd-chat-bubble--player");
    b2.append(
      el("span", "pd-chat-sender", "YOU"),
      el("span", "", "“Two minutes da. Almost there.”"),
    );

    phone.append(sb, b1, b2);

    const mission = el("div", "pd-opening-mission");
    mission.append(
      el("div", "pd-opening-mission-label", "MISSION STARTED"),
      el("div", "pd-opening-mission-goal", "REACH THE APARTMENT GATE BEFORE 5:45 PM"),
    );

    const actions = el("div", "pd-opening-actions");
    const goBtn = el("button", "pd-btn pd-btn--primary", "ENTER BEDROOM  ↵");
    goBtn.type = "button";
    goBtn.addEventListener("click", commitStartFromOpening);
    actions.append(goBtn);

    card.append(timeHdr, phone, mission, actions);
    openingLayer.append(card);
    goBtn.focus({ preventScroll: true });
  }

  function renderTitleScreen(): void {
    const stamp = JSON.stringify([menuModal, audio.isMuted(), menuSelectionIndex]);
    if (stamp === lastTitleStamp && !titleLayer.hidden) return;
    lastTitleStamp = stamp;

    titleLayer.hidden = false;
    titleLayer.replaceChildren();


    const scrim = el("div", "pd-title-sunbeam");
    titleLayer.style.background = "transparent";

    const content = el("div", "pd-title-content");

    // Top bar
    const topbar = el("div", "pd-title-topbar");
    const tag = el("div", "pd-dossier-tag", "SATURDAY • 5:30 PM • DOMESTIC DOSSIER");
    const topActions = el("div", "pd-title-top-actions");

    const muteBtn = el("button", "pd-icon-btn");
    muteBtn.type = "button";
    muteBtn.setAttribute("aria-label", audio.isMuted() ? "Unmute Audio" : "Mute Audio");
    muteBtn.append(
      img(
        audio.isMuted() ? "/ui/icons/status-audio-off.svg" : "/ui/icons/status-audio-on.svg",
        "",
      ),
    );
    muteBtn.addEventListener("click", () => {
      audio.unlock();
      syncMuteIcons(audio.toggleMute());
      send({ type: "mute" });
      lastTitleStamp = "";
      renderTitleScreen();
    });
    topActions.append(muteBtn);
    topbar.append(tag, topActions);

    // Center-left logo lockup + Arjun teaser + menu options
    const main = el("div", "pd-title-main");
    const logo = img("/ui/logo-full.svg", "Permission Denied — The Great Indian Escape", "pd-title-logo");

    const teaser = el("div", "pd-phone-teaser");
    const teaserBody = el("div");
    teaserBody.append(
      el("div", "pd-phone-meta", "ARJUN • 5:30 PM • 12% BATTERY"),
      el("div", "pd-phone-msg", "“Bro we’re all here. Where are you?” — “Two minutes da.”"),
    );
    teaser.append(teaserBody);

    const nav = el("nav", "pd-menu-nav");
    nav.setAttribute("aria-label", "Main Menu");

    const items: { label: string; hint: string; action: () => void }[] = [
      { label: "Play", hint: "↵", action: startRunFlow },
      {
        label: "Controls",
        hint: "KEYS",
        action: () => {
          audio.unlock();
          audio.playUI("confirm");
          menuModal = "controls";
          lastModalStamp = "";
          renderModal();
        },
      },
      {
        label: "Settings",
        hint: "AUDIO",
        action: () => {
          audio.unlock();
          audio.playUI("confirm");
          menuModal = "settings";
          lastModalStamp = "";
          renderModal();
        },
      },
    ];

    items.forEach((item, idx) => {
      const btn = el("button", "pd-menu-item");
      btn.type = "button";
      btn.setAttribute("data-selected", String(idx === menuSelectionIndex));
      btn.append(el("span", "", item.label), el("span", "pd-menu-hint", item.hint));
      btn.addEventListener("pointerenter", () => {
        if (menuSelectionIndex !== idx) {
          menuSelectionIndex = idx;
          audio.playUI("nav");
          Array.from(nav.children).forEach((child, cIdx) => {
            child.setAttribute("data-selected", String(cIdx === idx));
          });
        }
      });
      btn.addEventListener("click", item.action);
      nav.append(btn);
    });

    main.append(logo, teaser, nav);

    // Compact footer key hints
    const footer = el("div", "pd-title-footer");
    const kbd = el("div", "pd-kbd-strip");
    for (const [k, d] of [
      ["WASD", "Move"],
      ["Shift", "Run"],
      ["C", "Crouch"],
      ["E", "Interact"],
      ["1–3", "Choices"],
      ["Esc", "Pause"],
    ]) {
      const wrap = el("span");
      wrap.append(el("span", "pd-kbd", k), el("span", "", ` ${d}`));
      kbd.append(wrap);
    }
    footer.append(kbd, el("span", "", "THE WEEKEND • MEDIUM"));

    content.append(topbar, main, footer);
    titleLayer.append(scrim, content);
  }

  function showShowpieceEvent(
    id: number,
    kind: "betrayal" | "clatter" | "permission",
    kicker: string,
    detail: string,
    icon: string,
    stamp?: string,
    durationMs = 2600,
  ): void {
    showpiece = {
      id,
      kind,
      kicker,
      detail,
      icon,
      stamp,
      expiresAt: performance.now() + durationMs,
    };
    if (showpieceTimer) clearTimeout(showpieceTimer);

    hudLayer.setAttribute("data-cinematic", "active");
    renderShowpieceDOM();

    showpieceTimer = setTimeout(() => {
      showpiece = null;
      showpieceTimer = null;
      hudLayer.removeAttribute("data-cinematic");
      showpieceStage.replaceChildren();
    }, durationMs);
  }

  function renderShowpieceDOM(): void {
    showpieceStage.replaceChildren();
    if (!showpiece) return;
    const card = el("div", `pd-showpiece-card pd-showpiece-card--${showpiece.kind}`);
    card.append(img(showpiece.icon, "", "pd-showpiece-icon"));

    const body = el("div", "pd-showpiece-body");
    body.append(
      el("div", "pd-showpiece-kicker", showpiece.kicker),
      el("div", "pd-showpiece-detail", showpiece.detail),
    );
    card.append(body);

    if (showpiece.stamp) {
      card.append(img(showpiece.stamp, "", "pd-showpiece-stamp"));
    }

    const sweep = el("div", "pd-showpiece-sweep");
    card.append(sweep);
    showpieceStage.append(card);
  }

  function renderToastsDOM(): void {
    const now = performance.now();
    activeToasts = activeToasts.filter((t) => t.expiresAt > now).slice(-3);
    toastStack.replaceChildren();
    for (const t of activeToasts) {
      const node = el("div", "pd-toast", t.text);
      node.setAttribute("data-cue", t.cue);
      toastStack.append(node);
    }
  }

  function processAlerts(view: View): void {
    let toastChanged = false;
    for (const alert of view.alerts) {
      if (seenAlerts.has(alert.id)) continue;
      seenAlerts.add(alert.id);

      // A quick turn at the edge of a cone can repeat the same warning.
      if (alert.cue === "spotted" && activeToasts.some(t => t.text === alert.text && t.expiresAt > performance.now())) continue;
      audio.processAlertCue(view.runId, alert.id, alert.cue);

      if (alert.cue === "step" && !alert.text) continue;

      if (alert.cue === "betrayal") {
        showShowpieceEvent(
          alert.id,
          "betrayal",
          "CONTRACT TERMINATED",
          alert.text || "Chithi offered ₹100.",
          "/ui/icons/status-betrayal.svg",
          "/ui/stamp-terminated.svg",
          3100,
        );
        continue;
      }

      if (alert.cue === "clatter") {
        showShowpieceEvent(
          alert.id,
          "clatter",
          "ACOUSTIC INCIDENT DETECTED",
          alert.text || "Steel tumbler.",
          "/ui/icons/status-acoustic.svg",
          undefined,
          2400,
        );
        continue;
      }

      if (alert.cue === "permission") {
        showShowpieceEvent(
          alert.id,
          "permission",
          "PERMISSION GRANTED",
          alert.text || "Be back by the time you promised.",
          "/ui/icons/status-permission-granted.svg",
          "/ui/stamp-granted.svg",
          2400,
        );
        continue;
      }

      if (alert.text) {
        activeToasts.push({
          id: alert.id,
          text: alert.text,
          cue: alert.cue,
          expiresAt: performance.now() + 2600,
        });
        toastChanged = true;
      }
    }
    if (toastChanged || activeToasts.some((t) => t.expiresAt <= performance.now())) {
      renderToastsDOM();
    }
  }

  function renderHud(view: View, band: SuspicionBand): void {
    const clock = formatDeadlineClocks(view.left, totalDuration);
    const wholeSec = Math.ceil(Math.max(0, view.left));
    const suspRounded = Math.ceil(Math.max(0, Math.min(100, view.suspicion)));

    // Subtle ticking when deadline enters critical (< 15s)
    if (view.phase === "playing" && !currentPaused && clock.urgency === "critical" && wholeSec !== lastTickSoundSec && wholeSec > 0) {
      lastTickSoundSec = wholeSec;
      audio.playUI("tick");
    }

    // Animated cash delta indicator
    if (lastCash !== null && view.cash !== lastCash) {
      const diff = view.cash - lastCash;
      cashPill.setAttribute("data-flash", diff < 0 ? "spend" : "gain");
      cashPill.querySelector(".pd-cash-delta")?.remove();
      const delta = el("span", "pd-cash-delta", `${diff > 0 ? "+" : ""}₹${diff}`);
      cashPill.append(delta);
      if (cashFlashTimer) clearTimeout(cashFlashTimer);
      cashFlashTimer = setTimeout(() => {
        cashPill.removeAttribute("data-flash");
        delta.remove();
        cashFlashTimer = null;
      }, 950);
    }
    lastCash = view.cash;

    const stamp = JSON.stringify([
      view.runId,
      wholeSec,
      clock.urgency,
      view.objective,
      view.cash,
      view.trust,
      view.permission,
      suspRounded,
      band,
      view.prompt,
      view.phase,
      view.items,
      view.actors.map((a) => [a.id, Math.ceil(a.suspicion), a.state]),
    ]);
    if (stamp === lastHudStamp && !hudLayer.hidden) return;
    lastHudStamp = stamp;

    hudLayer.hidden = false;
    hudLayer.setAttribute("data-band", band);
    hudLayer.inert = currentPaused || view.phase === "choice";
    hudLayer.setAttribute("data-choice-open", String(view.phase === "choice"));

    objectiveText.textContent = view.objective || "Reach the apartment gate before 5:45 PM";
    deadlineBox.setAttribute("data-urgency", clock.urgency);
    deadlineFictional.textContent = clock.fictionalClock;
    deadlineReal.textContent = clock.countdown;

    cashValue.textContent = `₹${view.cash}`;

    permPill.setAttribute("data-granted", String(view.permission));
    permIcon.src = view.permission
      ? "/ui/icons/status-permission-granted.svg"
      : "/ui/icons/status-permission-locked.svg";
    permText.textContent = view.permission ? "PERMISSION" : "NO PERM";

    const bMeta = SUSPICION_BANDS[band];
    suspIcon.src = bMeta.icon;
    suspBandText.textContent = bMeta.label;
    suspValText.textContent = `${suspRounded}%`;
    suspFill.style.transform = `scaleX(${Math.max(0, Math.min(1, view.suspicion / 100))})`;

    observerStrip.replaceChildren();
    for (const actor of view.actors) {
      if (actor.id === "sibling") continue;
      const pct = Math.ceil(Math.max(0, Math.min(100, actor.suspicion)));
      const tag = el(
        "span",
        "pd-observer-tag",
        `${actor.id.toUpperCase()} ${pct}%`,
      );
      if (pct > 25 || actor.state === "investigate" || actor.state === "question") {
        tag.setAttribute("data-hot", "true");
      }
      observerStrip.append(tag);
    }

    trustValText.textContent = `${Math.round(view.trust)}`;
    trustFill.style.transform = `scaleX(${Math.max(0, Math.min(1, view.trust / 100))})`;

    // Prompt (lower centre) — hidden while dialogue choices are open
    if (view.phase === "playing" && view.prompt) {
      const parsed = parsePromptParts(view.prompt);
      promptBox.hidden = false;
      promptKey.hidden = !parsed.key;
      if (parsed.key) promptKey.textContent = parsed.key;
      promptMain.textContent = parsed.main;
      promptSub.textContent = parsed.sub;
      promptSub.hidden = !parsed.sub;
    } else {
      promptBox.hidden = true;
    }

    // Inventory (lower right) with crisp original SVG icons
    inventoryBox.replaceChildren();
    if (view.items.length === 0) {
      inventoryBox.append(el("span", "pd-inv-name", "EMPTY"));
    } else {
      for (const itemId of view.items) {
        const meta = resolveItemMeta(itemId);
        const slot = el("div", "pd-inv-slot");
        slot.title = meta.label;
        if (meta.equippable) {
          slot.setAttribute("data-equipped", "true");
          slot.append(el("span", "pd-inv-badge", "EQP"));
        }
        slot.append(img(meta.icon, meta.label), el("span", "pd-inv-name", meta.shortLabel));
        inventoryBox.append(slot);
      }
    }
  }

  function renderDialogue(view: View): void {
    if (view.phase !== "choice" || currentPaused) {
      dialogueLayer.hidden = true;
      lastDialogStamp = "";
      return;
    }

    const stamp = JSON.stringify([view.runId, view.prompt, view.choices]);
    if (stamp === lastDialogStamp && !dialogueLayer.hidden) return;
    lastDialogStamp = stamp;

    const actorId = detectSpeaker(view);
    const profile = actorId ? ACTOR_PROFILES[actorId] : null;

    dialogueLayer.hidden = false;
    dialogueLayer.replaceChildren();

    const card = el("div", `pd-dialogue-card ${profile?.accentClass ?? ""}`);
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-label", profile ? `${profile.name} dialogue` : "Dialogue choices");

    if (profile) {
      const frame = el("div", "pd-portrait-frame");
      const pImg = img(profile.portraitJpg, profile.name);
      pImg.addEventListener("error", () => {
        if (pImg.src !== profile.portraitSvg) pImg.src = profile.portraitSvg;
      });
      frame.append(pImg);
      card.append(frame);
    }

    const main = el("div", "pd-dialogue-main");
    const hdr = el("div", "pd-speaker-row");
    hdr.append(
      el("span", "pd-speaker-name", profile?.name ?? "CONVERSATION"),
      el("span", "pd-speaker-codename", profile?.codename ?? "CHOICE"),
    );
    main.append(hdr);

    if (actorId === "sibling") {
      const contract = el("div", "pd-contract-banner");
      contract.append(el("span", "", "COVERT CONTRACT"), el("span", "", "DEMAND ₹50 • COUNTER ₹30"));
      main.append(contract);
    }

    main.append(el("p", "pd-dialogue-line", view.prompt));

    const list = el("div", "pd-choices-list");
    view.choices.slice(0, 3).forEach((choice, idx) => {
      const btn = el("button", "pd-choice-btn");
      btn.type = "button";
      btn.append(
        el("span", "pd-choice-key", String(idx + 1)),
        el("span", "pd-choice-label", choice.label),
      );
      btn.addEventListener("click", () => {
        audio.unlock();
        audio.playUI("choice");
        send({ type: "choice", id: choice.id });
      });
      list.append(btn);
    });
    main.append(list);
    card.append(main);
    dialogueLayer.append(card);
  }

  function renderModal(): void {
    const showPause = currentView !== null && currentPaused && currentView.phase !== "result";
    const activeModal: MenuModal | "pause" = showPause ? "pause" : menuModal;

    if (activeModal === "none") {
      if (document.activeElement instanceof HTMLElement && modalLayer.contains(document.activeElement)) document.activeElement.blur();
      modalLayer.hidden = true;
      titleLayer.inert = false;
      hudLayer.inert = currentView?.phase === "choice";
      lastModalStamp = "";
      return;
    }

    const prefs = audio.getPreferences();
    const stamp = JSON.stringify([activeModal, prefs.muted, reducedMotion]);
    if (stamp === lastModalStamp && !modalLayer.hidden) return;
    lastModalStamp = stamp;

    modalLayer.hidden = false;
    titleLayer.inert = hudLayer.inert = true;
    modalLayer.replaceChildren();

    const panel = el("div", "pd-modal-panel");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");

    const header = el("div", "pd-modal-header");
    const title =
      activeModal === "pause"
        ? "PAUSED"
        : activeModal === "controls"
          ? "CONTROLS"
          : "SETTINGS";
    header.append(el("h2", "pd-modal-title", title));

    const closeBtn = el("button", "pd-btn", "CLOSE");
    closeBtn.type = "button";
    closeBtn.addEventListener("click", () => {
      audio.playUI("back");
      if (activeModal === "pause") send({ type: "resume" });
      else {
        menuModal = "none";
        lastModalStamp = "";
        renderModal();
      }
    });
    header.append(closeBtn);
    panel.append(header);

    if (activeModal === "controls" || activeModal === "pause") {
      const grid = el("div", "pd-controls-grid");
      for (const [k, d] of [
        ["WASD / Arrows", "Move along tile edges • W ↗ A ↖ S ↙ D ↘"],
        ["Shift", "Run (louder footsteps)"],
        ["C", "Crouch (quiet + hide behind sofa)"],
        ["E", "Interact with nearby item / family"],
        ["1 / 2 / 3", "Select dialogue response"],
        ["Esc", "Pause / Resume"],
        ["R", "Retry from results"],
      ]) {
        grid.append(el("span", "pd-kbd", k), el("span", "", d));
      }
      panel.append(grid);
    }

    if (activeModal === "settings" || activeModal === "pause") {
      const addSlider = (
        label: string,
        val: number,
        onChange: (v: number) => void,
      ) => {
        const row = el("div", "pd-setting-row");
        const id = `pd-slider-${label.toLowerCase().replace(/\s+/g, "-")}`;
        const lbl = el("label", "", label);
        lbl.htmlFor = id;
        const input = el("input", "pd-slider");
        input.id = id;
        input.type = "range";
        input.min = "0";
        input.max = "100";
        input.value = String(Math.round(val * 100));
        input.addEventListener("input", () => {
          audio.unlock();
          onChange(Number(input.value) / 100);
        });
        row.append(lbl, input);
        panel.append(row);
      };

      addSlider("Master Volume", prefs.masterVolume, (v) => audio.setMasterVolume(v));
      addSlider("Music Layer", prefs.musicVolume, (v) => audio.setMusicVolume(v));
      addSlider("SFX & Tumbler", prefs.sfxVolume, (v) => audio.setSfxVolume(v));

      const motionRow = el("div", "pd-setting-row");
      motionRow.append(el("label", "", "Reduced Motion"));
      const mBtn = el(
        "button",
        `pd-btn ${reducedMotion ? "pd-btn--teal" : ""}`,
        reducedMotion ? "ON" : "OFF",
      );
      mBtn.type = "button";
      mBtn.setAttribute("aria-pressed", String(reducedMotion));
      mBtn.addEventListener("click", () => {
        reducedMotion = !reducedMotion;
        saveReducedMotion(reducedMotion);
        shell.setAttribute("data-reduced-motion", String(reducedMotion));
        lastModalStamp = "";
        renderModal();
      });
      motionRow.append(mBtn);
      panel.append(motionRow);
    }

    if (activeModal === "pause") {
      const actions = el("div", "pd-pause-actions");
      const resumeBtn = el("button", "pd-btn pd-btn--primary", "RESUME  ESC");
      resumeBtn.type = "button";
      resumeBtn.addEventListener("click", () => {
        audio.playUI("confirm");
        send({ type: "resume" });
      });

      const muteBtn = el("button", "pd-btn", audio.isMuted() ? "UNMUTE" : "MUTE");
      muteBtn.type = "button";
      muteBtn.addEventListener("click", () => {
        audio.unlock();
        syncMuteIcons(audio.toggleMute());
        send({ type: "mute" });
        lastModalStamp = "";
        renderModal();
      });

      const retryBtn = el("button", "pd-btn", "RESTART RUN");
      retryBtn.type = "button";
      retryBtn.addEventListener("click", () => {
        audio.playUI("confirm");
        send({ type: "retry" });
      });

      actions.append(resumeBtn, muteBtn, retryBtn);
      panel.append(actions);
    }

    modalLayer.append(panel);
    closeBtn.focus({ preventScroll: true });
  }

  function renderResult(view: View): void {
    if (view.phase !== "result") {
      resultLayer.hidden = true;
      lastResultStamp = "";
      return;
    }

    const treatment = resolveEndingTreatment(view.ending, view.left);
    const clock = formatDeadlineClocks(view.left, totalDuration);

    // Schedule second-beat Arjun cancellation gag strictly for victories
    if (treatment.kind === "victory" && !cancelGagVisible && !cancelGagTimer) {
      cancelGagTimer = setTimeout(() => {
        cancelGagVisible = true;
        cancelGagTimer = null;
        audio.playUI("phone");
        lastResultStamp = "";
        if (currentView && currentView.phase === "result") {
          renderResult(currentView);
        }
      }, 900);
    }

    const stamp = JSON.stringify([
      view.runId,
      view.ending,
      Math.ceil(view.left),
      Math.ceil(view.peak),
      view.cash,
      view.tip,
      cancelGagVisible,
    ]);
    if (stamp === lastResultStamp && !resultLayer.hidden) return;
    lastResultStamp = stamp;

    resultLayer.hidden = false;
    const focusedAction = resultLayer.contains(document.activeElement) ? document.activeElement?.textContent : null;
    resultLayer.replaceChildren();

    const dossier = el("div", `pd-result-dossier ${treatment.themeClass}`);
    dossier.setAttribute("role", "dialog");
    dossier.setAttribute("aria-label", treatment.badgeTitle);

    const hdr = el("div", "pd-result-header");
    const hdrText = el("div");
    hdrText.append(
      el("div", "pd-result-kicker", treatment.headline),
      el("h2", "pd-result-ending", treatment.badgeTitle),
      el("p", "pd-result-sub", treatment.subtitle),
    );
    hdr.append(hdrText);
    if (treatment.kind === "victory") {
      hdr.append(img("/ui/stamp-granted.svg", "", "pd-showpiece-stamp"));
    } else if (treatment.kind === "prisoner") {
      hdr.append(img("/ui/stamp-terminated.svg", "", "pd-showpiece-stamp"));
    }
    dossier.append(hdr);

    const stats = el("div", "pd-result-stats");
    const addStat = (label: string, val: string) => {
      const cell = el("div", "pd-stat-cell");
      cell.append(el("div", "pd-stat-label", label), el("div", "pd-stat-value", val));
      stats.append(cell);
    };
    addStat("TIME LEFT", clock.countdown);
    addStat("PEAK SUSPICION", `${Math.ceil(view.peak)}%`);
    addStat("CASH LEFT", `₹${view.cash}`);
    dossier.append(stats);

    const rawTip = view.tip?.trim() ?? "";
    const isCancelSpoiler =
      treatment.kind === "victory" && /cancel(led)?/i.test(rawTip);
    const debriefText = isCancelSpoiler || !rawTip
      ? treatment.kind === "victory"
        ? "Cleared the apartment gate before 5:45 PM."
        : "Try washing the lunchbox at the kitchen sink or taking the quiet route."
      : rawTip;
    const tipBox = el("div", "pd-result-tip");
    tipBox.append(
      el("span", "pd-result-tip-label", "DEBRIEF"),
      el("span", "", debriefText),
    );
    dossier.append(tipBox);

    if (treatment.kind === "victory" && cancelGagVisible) {
      const gag = el("div", "pd-cancel-gag");
      const gHdr = el("div", "pd-cancel-gag-header");
      gHdr.append(el("span", "", "ARJUN • JUST NOW"), el("span", "", "12% BATTERY"));
      gag.append(
        gHdr,
        el("p", "pd-cancel-gag-text", "“Bro sorry da, plan cancelled. Tomorrow?”"),
      );
      dossier.append(gag);
    }

    const actions = el("div", "pd-result-actions");
    const retryBtn = el("button", "pd-btn pd-btn--primary", "RETRY  R");
    retryBtn.type = "button";
    retryBtn.addEventListener("click", () => {
      audio.playUI("confirm");
      send({ type: "retry" });
    });

    const newBtn = el("button", "pd-btn", "NEW RUN");
    newBtn.type = "button";
    newBtn.addEventListener("click", () => {
      audio.playUI("confirm");
      send({ type: "new" });
    });

    actions.append(retryBtn, newBtn);
    dossier.append(actions);
    resultLayer.append(dossier);
    if (focusedAction) (focusedAction === newBtn.textContent ? newBtn : retryBtn).focus();
  }

  // P3 Keyboard Ownership: ONLY dialogue choices 1–3, plus title-menu navigation when view === null
  const onKeyDown = (e: KeyboardEvent) => {
    if (disposed || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;

    // Opening story sequence Enter/Space skip
    if (openingActive && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      commitStartFromOpening();
      return;
    }

    if (openingActive) return;

    // Main menu navigation (only when view === null)
    if (!currentView) {
      if (menuModal !== "none") {
        if (e.key === "Escape") {
          audio.playUI("back");
          menuModal = "none";
          lastModalStamp = "";
          renderModal();
        }
        return;
      }
      if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement && titleLayer.contains(e.target))) {
        e.preventDefault();
        if (menuSelectionIndex === 0) {
          startRunFlow();
        } else if (menuSelectionIndex === 1) {
          audio.unlock();
          audio.playUI("confirm");
          menuModal = "controls";
          lastModalStamp = "";
          renderModal();
        } else if (menuSelectionIndex === 2) {
          audio.unlock();
          audio.playUI("confirm");
          menuModal = "settings";
          lastModalStamp = "";
          renderModal();
        }
      } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
        menuSelectionIndex = (menuSelectionIndex + 1) % 3;
        audio.playUI("nav");
        lastTitleStamp = "";
        renderTitleScreen();
      } else if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
        menuSelectionIndex = (menuSelectionIndex + 2) % 3;
        audio.playUI("nav");
        lastTitleStamp = "";
        renderTitleScreen();
      }
      return;
    }

    // Active dialogue choice keys 1–3 owned strictly by P3
    if (!currentPaused && currentView.phase === "choice" && /^[123]$/.test(e.key)) {
      const idx = Number(e.key) - 1;
      const choice = currentView.choices[idx];
      if (choice) {
        e.preventDefault();
        audio.unlock();
        audio.playUI("choice");
        send({ type: "choice", id: choice.id });
      }
    }
  };

  window.addEventListener("keydown", onKeyDown);

  function render(view: View | null, paused: boolean): void {
    if (disposed) return;

    const prevRunId = currentRunId;
    currentView = view;
    currentPaused = paused;
    audio.setPaused(paused);

    if (!view) {
      if (prevRunId) {
        clearRunTransients();
        currentRunId = "";
      }
      hudLayer.hidden = true;
      dialogueLayer.hidden = true;
      resultLayer.hidden = true;
      audio.updateGameIntensity(true, 0, "relaxed", false);
      if (!openingActive) {
        openingLayer.hidden = true;
        renderTitleScreen();
      }
      renderModal();
      return;
    }

    // New run / retry detection -> full state & audio reset!
    if (view.runId !== currentRunId) {
      clearRunTransients();
      currentRunId = view.runId;
      totalDuration = view.left > 0 ? view.left : DIFFICULTY_DURATION_SECONDS.medium;
      lastHudStamp = "";
      lastDialogStamp = "";
      lastResultStamp = "";
      menuModal = "none";
      openingActive = false;
      openingLayer.hidden = true;
    }

    titleLayer.hidden = true;

    const band = resolveSuspicionBand(view.suspicion, lastBand);
    lastBand = band;

    processAlerts(view);
    audio.updateGameIntensity(false, view.suspicion, band, view.phase === "result");

    if (view.phase === "result") {
      hudLayer.hidden = true;
      dialogueLayer.hidden = true;
      renderModal();
      renderResult(view);
      return;
    }

    resultLayer.hidden = true;
    renderHud(view, band);
    renderDialogue(view);
    renderModal();
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    window.removeEventListener("keydown", onKeyDown);
    clearRunTransients();
    audio.dispose();
    shell.remove();
  }

  return { render, dispose };
}
