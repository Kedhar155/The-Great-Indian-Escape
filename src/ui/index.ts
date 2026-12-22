/**
 * PERMISSION DENIED — THE GREAT INDIAN ESCAPE 2.0
 * P3 Production Interface Entrypoint (mountUI)
 *
 * Preserves the exact P1 ↔ P3 contract:
 *   export function mountUI(root: HTMLElement, send: (cmd: Command) => void, options?: MountUIOptions): MountedUI
 *   returns { render(view: View | null, paused: boolean): void, dispose(): void }
 *
 * - Screen flow: Title → Chapter & Difficulty Select → Arjun Message → Enter Bedroom → Play → Result → Retry / New Run / Chapters.
 * - Forward-compatible with v2 View.run (RunInfo: area, household alert, tasks, hidden, answerSeconds, outcome) while staying 100% runnable on v1 View.
 * - Versioned local persistence (unlocks, best times per chapter/difficulty, volume/mute/reducedMotion), one win per runId, never erases on loss.
 * - Deduplicates alerts/cues strictly by (runId, alertId); resets prompts, toasts, focus, and transient audio on new run.
 */

import type { Command, View } from "../shared/types";
import { weekend } from "../shared/config";
import { GameAudioManager } from "./audio";
import {
  DIFFICULTY_DURATION_SECONDS,
  SUSPICION_BANDS,
  formatDeadlineClocks,
  resolveActorProfile,
  resolveEndingTreatment,
  resolveItemMeta,
  resolveSuspicionBand,
  type SuspicionBand,
} from "./contract";
import { ProgressStore, type StorageLike } from "./storage";
import { ensureUIStyles } from "./styles";
import {
  AREA_LABELS,
  CAMPAIGN_CHAPTERS,
  CHAPTER_BY_ID,
  DIFFICULTY_BY_ID,
  DIFFICULTY_OPTIONS,
  HOUSEHOLD_ALERT_BANDS,
  V2_CUE_CAPTIONS,
  isV2View,
  resolveHouseholdAlertBand,
  type Area,
  type HouseholdAlertBand,
  type V2Command,
  type V2Config,
  type V2Difficulty,
  type V2Level,
  type V2View,
} from "./v2";

export type MountedUI = {
  render(view: View | null, paused: boolean): void;
  dispose(): void;
};

export interface MountUIOptions {
  storage?: StorageLike | null;
  campaignMode?: "slice" | "complete";
}

type MenuScreen = "title" | "campaign" | "opening";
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

function formatSecondsMMSS(sec: number): string {
  const whole = Math.max(0, Math.round(Number.isFinite(sec) ? sec : 0));
  const m = Math.floor(whole / 60);
  const s = whole % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function detectSpeakerId(view: View | V2View): string {
  if (view.run?.speaker) return view.run.speaker;
  if (view.choices.some((c) => c.id === "promise")) return "amma";
  if (view.choices.some((c) => c.id === "hire")) return "sibling";
  const text =
    `${view.prompt} ${view.choices.map((c) => c.label).join(" ")}`.toLowerCase();
  if (text.includes("watchman")) return "watchman";
  if (text.includes("paati")) return "paati";
  if (text.includes("dog")) return "dog";
  if (
    text.includes("₹50") ||
    text.includes("counter with") ||
    text.includes("tell amma") ||
    text.includes("sibling") ||
    text.includes("diversion")
  ) {
    return "sibling";
  }
  if (text.includes("chithi")) return "chithi";
  if (
    text.includes("appa") ||
    text.includes("marks") ||
    text.includes("shoes") ||
    text.includes("water?")
  ) {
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
  return "appa";
}

function parsePromptParts(raw: string): {
  key: string | null;
  main: string;
  sub: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { key: null, main: "", sub: "" };
  const hasE = trimmed.startsWith("E  ") || trimmed.startsWith("[E]");
  const stripped = trimmed.startsWith("E  ")
    ? trimmed.slice(3).trim()
    : trimmed.startsWith("[E]")
      ? trimmed.slice(3).trim()
      : trimmed;
  const parts = stripped
    .split("•")
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    key: hasE ? "E" : null,
    main: parts[0] ?? stripped,
    sub: parts.slice(1).join(" • "),
  };
}

export function mountUI(
  root: HTMLElement,
  send: (cmd: Command) => void,
  options?: MountUIOptions,
): MountedUI {
  ensureUIStyles(document);

  const store = new ProgressStore({
    ...(options?.storage !== undefined ? { storage: options.storage } : {}),
    campaignMode: options?.campaignMode ?? "complete",
  });
  const audio = new GameAudioManager();

  // Sync audio & reduced-motion preferences from versioned ProgressStore
  const initialPrefs = store.getPrefs();
  audio.setMasterVolume(initialPrefs.masterVolume);
  audio.setMusicVolume(initialPrefs.musicVolume);
  audio.setSfxVolume(initialPrefs.sfxVolume);
  audio.setMuted(initialPrefs.muted);

  let disposed = false;
  let reducedMotion = initialPrefs.reducedMotion;

  const shell = el("div", "pd-root");
  shell.setAttribute("data-reduced-motion", String(reducedMotion));
  shell.appendChild(el("div", "pd-grain"));
  root.replaceChildren(shell);

  // Selection state — strictly independent from active live run
  let selectedChapter: V2Level = store.isChapterUnlocked(
    initialPrefs.selectedChapter,
  )
    ? initialPrefs.selectedChapter
    : (store.getUnlockedChapters()[0] ?? "weekend");
  let selectedDifficulty: V2Difficulty = initialPrefs.selectedDifficulty;
  let activeRunChapter: V2Level = selectedChapter;
  let activeRunDifficulty: V2Difficulty = selectedDifficulty;

  // Menu navigation state
  let menuScreen: MenuScreen = "title";
  let menuModal: MenuModal = "none";
  let menuSelectionIndex = 0;

  // Live run state
  let currentView: V2View | null = null;
  let currentPaused = false;
  let currentRunId = "";
  let totalDuration = DIFFICULTY_DURATION_SECONDS.medium;
  let lastSuspBand: SuspicionBand | null = null;
  let lastHouseholdBand: HouseholdAlertBand | null = null;
  let lastArea: Area | null = null;
  let lastCash: number | null = null;
  let cashFlashTimer: ReturnType<typeof setTimeout> | null = null;
  let floorBannerTimer: ReturnType<typeof setTimeout> | null = null;

  // Deduplicated alerts & transient timers
  const seenAlerts = new Set<number>();
  let activeToasts: {
    id: number;
    text: string;
    cue: string;
    caption: string;
    priority: "high" | "normal" | "low";
    expiresAt: number;
  }[] = [];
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

  // Render stamps (prevents unnecessary 60fps DOM churn)
  let lastTitleStamp = "";
  let lastCampaignStamp = "";
  let lastHudStamp = "";
  let lastDialogStamp = "";
  let lastModalStamp = "";
  let recordedRun = "";
  let lastResultStamp = "";
  let lastTickSoundSec = -1;

  // Persistent DOM layers
  const titleLayer = el("section", "pd-title-screen");
  titleLayer.setAttribute("aria-label", "Permission Denied Main Menu");

  const campaignLayer = el("section", "pd-campaign-overlay");
  campaignLayer.hidden = true;
  campaignLayer.setAttribute("aria-label", "Chapter and Difficulty Selection");

  const openingLayer = el("section", "pd-opening-overlay");
  openingLayer.hidden = true;
  openingLayer.setAttribute("aria-label", "Opening Message from Arjun");

  const hudLayer = el("div", "pd-hud");
  hudLayer.hidden = true;
  const vignette = el("div", "pd-vignette");
  const letterboxTop = el("div", "pd-letterbox-top");
  const letterboxBot = el("div", "pd-letterbox-bottom");
  const floorBanner = el("div", "pd-floor-banner");
  floorBanner.hidden = true;
  const showpieceStage = el("div", "pd-showpiece-stage");
  const toastStack = el("div", "pd-toast-stack");
  toastStack.setAttribute("aria-live", "polite");

  // Top HUD: Top-left (Area + Task + Optional Checklist) | Top-center (Clock) | Top-right (Household Alert + Cash + Controls)
  const hudTop = el("div", "pd-hud-top");
  const objectiveBox = el("div", "pd-objective-box");
  const objectiveHdr = el("div", "pd-micro-label");
  const areaChip = el("span", "pd-area-chip", "APARTMENT");
  const objectiveHdrText = el("span", "", "TASK");
  objectiveHdr.append(areaChip, objectiveHdrText);
  const objectiveText = el("div", "pd-objective-text");
  const taskList = el("ul", "pd-task-list");
  taskList.hidden = true;
  objectiveBox.append(objectiveHdr, objectiveText, taskList);

  const deadlineBox = el("div", "pd-deadline-box");
  const deadlineFictional = el("div", "pd-deadline-fictional", "5:30 PM");
  const deadlineSub = el("div", "pd-deadline-sub");
  const deadlineReal = el("span", "pd-deadline-real", "03:00");
  deadlineSub.append(el("span", "", "LEFT"), deadlineReal);
  deadlineBox.append(deadlineFictional, deadlineSub);

  const statusCluster = el("div", "pd-status-cluster");
  const householdPill = el("div", "pd-household-pill");
  householdPill.setAttribute("data-alert", "routine");
  const householdText = el("span", "", "ROUTINE 0%");
  householdPill.append(householdText);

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
    store.updatePrefs({ muted });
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

  statusCluster.append(
    householdPill,
    cashPill,
    permPill,
    hudMuteBtn,
    hudPauseBtn,
  );
  hudTop.append(objectiveBox, deadlineBox, statusCluster);

  const hidingBanner = el(
    "div",
    "pd-hiding-banner",
    "HIDING IN COVER — Press E to leave",
  );
  hidingBanner.hidden = true;

  // Bottom HUD: Individual Suspicion + Trust | Contextual E Prompt | Compact Inventory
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
  suspTrack.append(suspFill, el("div", "pd-bar-ticks"));

  const observerStrip = el("div", "pd-observer-strip");

  const trustRow = el("div", "pd-trust-row");
  const trustLabel = el("div", "pd-trust-label");
  trustLabel.append(
    img("/ui/icons/status-trust.svg", ""),
    el("span", "", "TRUST"),
  );
  const trustValText = el("span", "", "40");
  trustValText.style.fontFamily = "var(--pd-font-mono)";
  trustValText.style.fontSize = "0.78rem";
  trustValText.style.color = "var(--pd-teal)";
  trustRow.append(trustLabel, trustValText);

  const trustTrack = el("div", "pd-bar-track pd-bar-track--thin");
  const trustFill = el("div", "pd-bar-fill pd-bar-fill--trust");
  trustTrack.append(trustFill);

  metersPanel.append(
    suspHeader,
    suspTrack,
    observerStrip,
    trustRow,
    trustTrack,
  );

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
    floorBanner,
    showpieceStage,
    toastStack,
    hidingBanner,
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
    campaignLayer,
    openingLayer,
    hudLayer,
    dialogueLayer,
    modalLayer,
    resultLayer,
  );

  function syncMuteIcons(muted: boolean): void {
    const src = muted
      ? "/ui/icons/status-audio-off.svg"
      : "/ui/icons/status-audio-on.svg";
    hudMuteImg.src = src;
    hudMuteBtn.setAttribute("aria-pressed", String(muted));
    hudMuteBtn.title = muted ? "Unmute Audio" : "Mute Audio";
  }
  syncMuteIcons(audio.isMuted());

  function sendV2(cmd: V2Command): void {
    send(cmd);
  }

  function buildChosenConfig(): V2Config {
    return {
      runId: selectedChapter,
      seed: weekend.seed,
      level: selectedChapter,
      difficulty: selectedDifficulty,
      demo: false,
    };
  }

  function clearRunTransients(): void {
    seenAlerts.clear();
    activeToasts = [];
    showpiece = null;
    cancelGagVisible = false;
    lastCash = null;
    lastSuspBand = null;
    lastHouseholdBand = null;
    lastArea = null;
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
    if (floorBannerTimer) {
      clearTimeout(floorBannerTimer);
      floorBannerTimer = null;
    }
    showpieceStage.replaceChildren();
    toastStack.replaceChildren();
    floorBanner.hidden = true;
    hidingBanner.hidden = true;
    hudLayer.removeAttribute("data-cinematic");
    cashPill.removeAttribute("data-flash");
    cashPill.querySelector(".pd-cash-delta")?.remove();
    if (
      document.activeElement instanceof HTMLElement &&
      shell.contains(document.activeElement)
    ) {
      document.activeElement.blur();
    }
    audio.resetTransientAudio();
  }

  function openCampaignSelect(): void {
    audio.unlock();
    audio.playUI("confirm");
    menuScreen = "campaign";
    titleLayer.hidden = true;
    openingLayer.hidden = true;
    lastCampaignStamp = "";
    renderCampaignScreen();
  }

  function openArjunIntro(): void {
    audio.unlock();
    audio.playUI("phone");
    menuScreen = "opening";
    titleLayer.hidden = true;
    campaignLayer.hidden = true;
    renderOpeningOverlay();
  }

  function commitStartFromOpening(): void {
    if (menuScreen !== "opening") return;
    menuScreen = "title";
    openingLayer.hidden = true;
    openingLayer.replaceChildren();
    activeRunChapter = selectedChapter;
    activeRunDifficulty = selectedDifficulty;
    audio.playUI("confirm");
    sendV2({ type: "start", config: buildChosenConfig() });
  }

  function renderOpeningOverlay(): void {
    const chapter = CHAPTER_BY_ID[selectedChapter];
    const diff = DIFFICULTY_BY_ID[selectedDifficulty];
    openingLayer.hidden = false;
    openingLayer.replaceChildren();

    const card = el("div", "pd-opening-card");
    card.append(
      el(
        "div",
        "pd-opening-time",
        `SATURDAY • ${selectedChapter === "midnight" ? "MIDNIGHT" : "5:30 PM"} • ${chapter.title.toUpperCase()} (${diff.label.toUpperCase()})`,
      ),
    );

    const phone = el("div", "pd-phone-screen");
    const sb = el("div", "pd-phone-statusbar");
    sb.append(
      el("span", "", "MESSAGES • ARJUN"),
      el("span", "pd-battery-low", "BATTERY 12%"),
    );

    const b1 = el("div", "pd-chat-bubble pd-chat-bubble--arjun");
    b1.append(
      el("span", "pd-chat-sender", "ARJUN"),
      el("span", "", `“${chapter.arjunMessage}”`),
    );

    const b2 = el("div", "pd-chat-bubble pd-chat-bubble--player");
    b2.append(
      el("span", "pd-chat-sender", "YOU"),
      el("span", "", `“${chapter.playerReply}”`),
    );

    phone.append(sb, b1, b2);

    const mission = el("div", "pd-opening-mission");
    mission.append(
      el(
        "div",
        "pd-opening-mission-label",
        `DESTINATION • ${chapter.destination.toUpperCase()}`,
      ),
      el("div", "pd-opening-mission-goal", chapter.objective.toUpperCase()),
    );

    const actions = el("div", "pd-opening-actions");
    actions.style.gap = "0.6rem";
    const backBtn = el("button", "pd-btn", "BACK");
    backBtn.type = "button";
    backBtn.addEventListener("click", () => {
      audio.playUI("back");
      openCampaignSelect();
    });
    const goBtn = el(
      "button",
      "pd-btn pd-btn--primary",
      selectedChapter === "wedding" ? "ENTER VENUE  ↵" : "ENTER BEDROOM  ↵",
    );
    goBtn.type = "button";
    goBtn.addEventListener("click", commitStartFromOpening);
    actions.append(backBtn, goBtn);

    card.append(phone, mission, actions);
    openingLayer.append(card);
    goBtn.focus({ preventScroll: true });
  }

  function renderCampaignScreen(): void {
    const progress = store.getState();
    const stamp = JSON.stringify([
      selectedChapter,
      selectedDifficulty,
      progress.completedChapters,
      progress.bestTimes,
    ]);
    if (stamp === lastCampaignStamp && !campaignLayer.hidden) return;
    lastCampaignStamp = stamp;

    campaignLayer.hidden = false;
    campaignLayer.replaceChildren();

    const panel = el("div", "pd-campaign-panel");
    const hdr = el("div", "pd-modal-header");
    hdr.append(el("h2", "pd-modal-title", "CAMPAIGN & DIFFICULTY"));
    const backBtn = el("button", "pd-btn", "BACK");
    backBtn.type = "button";
    backBtn.addEventListener("click", () => {
      audio.playUI("back");
      menuScreen = "title";
      campaignLayer.hidden = true;
      lastTitleStamp = "";
      renderTitleScreen();
    });
    hdr.append(backBtn);
    panel.append(hdr);

    // Chapter cards (show playable unlocked + locked with requirements; no inert broken modes)
    const grid = el("div", "pd-campaign-grid");
    for (const ch of CAMPAIGN_CHAPTERS) {
      const unlocked = store.isChapterUnlocked(ch.id);
      const completed = progress.completedChapters.includes(ch.id);
      const best = store.getBestTime(ch.id, selectedDifficulty);

      const card = el("button", "pd-chapter-card");
      card.type = "button";
      card.disabled = !unlocked;
      card.setAttribute("data-selected", String(ch.id === selectedChapter));
      card.setAttribute("data-chapter", ch.id);

      const numRow = el("div", "pd-chapter-num");
      numRow.append(
        el("span", "", `CH ${String(ch.order).padStart(2, "0")}`),
        el(
          "span",
          "",
          !unlocked
            ? "LOCKED"
            : best !== null
              ? `BEST ${formatSecondsMMSS(best)}`
              : completed
                ? "CLEARED"
                : "READY",
        ),
      );

      card.append(
        numRow,
        el("div", "pd-chapter-title", ch.title),
        el(
          "div",
          "pd-chapter-desc",
          unlocked ? ch.situation : ch.unlockRequirement,
        ),
      );

      if (unlocked) {
        card.addEventListener("click", () => {
          audio.playUI("nav");
          selectedChapter = ch.id;
          store.updatePrefs({ selectedChapter });
          lastCampaignStamp = "";
          renderCampaignScreen();
        });
      }
      grid.append(card);
    }
    panel.append(grid);

    // Selected chapter detail summary
    const activeCh = CHAPTER_BY_ID[selectedChapter];
    const detail = el("div", "pd-chapter-detail");
    const addDetail = (k: string, v: string) => {
      const box = el("div");
      box.append(el("div", "pd-micro-label", k), el("div", "", v));
      detail.append(box);
    };
    addDetail("SITUATION", activeCh.situation);
    addDetail("DESTINATION", activeCh.destination);
    addDetail("MAIN OBJECTIVE", activeCh.objective);
    panel.append(detail);

    // Difficulty selector (Normal -> medium, Indian Parents -> parents)
    const diffSection = el("div");
    diffSection.append(el("div", "pd-micro-label", "DIFFICULTY"));
    const diffGrid = el("div", "pd-diff-grid");
    diffGrid.style.marginTop = "0.4rem";

    for (const d of DIFFICULTY_OPTIONS) {
      const btn = el("button", "pd-diff-btn");
      btn.type = "button";
      btn.setAttribute("aria-pressed", String(d.id === selectedDifficulty));
      btn.setAttribute("data-difficulty", d.id);
      btn.append(
        el("span", "pd-diff-name", d.label),
        el("span", "pd-diff-meta", d.effectSummary),
      );
      btn.addEventListener("click", () => {
        audio.playUI("nav");
        selectedDifficulty = d.id;
        store.updatePrefs({ selectedDifficulty });
        lastCampaignStamp = "";
        renderCampaignScreen();
      });
      diffGrid.append(btn);
    }
    diffSection.append(diffGrid);
    panel.append(diffSection);

    const footer = el("div", "pd-result-actions");
    const startBtn = el(
      "button",
      "pd-btn pd-btn--primary",
      "CONTINUE TO ARJUN  ↵",
    );
    startBtn.type = "button";
    startBtn.addEventListener("click", openArjunIntro);
    footer.append(startBtn);
    panel.append(footer);

    campaignLayer.append(panel);
    startBtn.focus({ preventScroll: true });
  }

  function renderTitleScreen(): void {
    const ch = CHAPTER_BY_ID[selectedChapter];
    const diff = DIFFICULTY_BY_ID[selectedDifficulty];
    const stamp = JSON.stringify([
      menuModal,
      audio.isMuted(),
      menuSelectionIndex,
      selectedChapter,
      selectedDifficulty,
    ]);
    if (stamp === lastTitleStamp && !titleLayer.hidden) return;
    lastTitleStamp = stamp;

    titleLayer.hidden = false;
    titleLayer.replaceChildren();
    titleLayer.style.background = "transparent";

    const scrim = el("div", "pd-title-sunbeam");
    const content = el("div", "pd-title-content");

    const topbar = el("div", "pd-title-topbar");
    topbar.append(el("div", "pd-dossier-tag", "SATURDAY • DOMESTIC DOSSIER"));

    const topActions = el("div", "pd-title-top-actions");
    const muteBtn = el("button", "pd-icon-btn");
    muteBtn.type = "button";
    muteBtn.setAttribute(
      "aria-label",
      audio.isMuted() ? "Unmute Audio" : "Mute Audio",
    );
    muteBtn.append(
      img(
        audio.isMuted()
          ? "/ui/icons/status-audio-off.svg"
          : "/ui/icons/status-audio-on.svg",
        "",
      ),
    );
    muteBtn.addEventListener("click", () => {
      audio.unlock();
      const muted = audio.toggleMute();
      store.updatePrefs({ muted });
      syncMuteIcons(muted);
      send({ type: "mute" });
      lastTitleStamp = "";
      renderTitleScreen();
    });
    topActions.append(muteBtn);
    topbar.append(topActions);

    const main = el("div", "pd-title-main");
    main.append(
      img(
        "/ui/logo-full.svg",
        "Permission Denied — The Great Indian Escape",
        "pd-title-logo",
      ),
    );

    const teaser = el("div", "pd-phone-teaser");
    const teaserBody = el("div");
    teaserBody.append(
      el("div", "pd-phone-meta", "ARJUN • 12% BATTERY"),
      el("div", "pd-phone-msg", `“${ch.arjunMessage}”`),
    );
    teaser.append(teaserBody);
    main.append(teaser);

    const nav = el("nav", "pd-menu-nav");
    nav.setAttribute("aria-label", "Main Menu");

    const items: { label: string; hint: string; action: () => void }[] = [
      { label: "Play", hint: "↵", action: openCampaignSelect },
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
      btn.append(
        el("span", "", item.label),
        el("span", "pd-menu-hint", item.hint),
      );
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
    main.append(nav);

    const footer = el("div", "pd-title-footer");
    const kbd = el("div", "pd-kbd-strip");
    for (const [k, d] of [
      ["WASD", "Move"],
      ["Shift", "Run"],
      ["C", "Crouch"],
      ["E", "Use"],
      ["1–3", "Choices"],
      ["Esc", "Pause"],
    ]) {
      const wrap = el("span");
      wrap.append(el("span", "pd-kbd", k), el("span", "", ` ${d}`));
      kbd.append(wrap);
    }
    footer.append(
      kbd,
      el("span", "", `${ch.title.toUpperCase()} • ${diff.label.toUpperCase()}`),
    );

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
    const card = el(
      "div",
      `pd-showpiece-card pd-showpiece-card--${showpiece.kind}`,
    );
    card.append(img(showpiece.icon, "", "pd-showpiece-icon"));

    const body = el("div", "pd-showpiece-body");
    body.append(
      el("div", "pd-showpiece-kicker", showpiece.kicker),
      el("div", "pd-showpiece-detail", showpiece.detail),
    );
    card.append(body);
    if (showpiece.stamp)
      card.append(img(showpiece.stamp, "", "pd-showpiece-stamp"));
    card.append(el("div", "pd-showpiece-sweep"));
    showpieceStage.append(card);
  }

  function renderToastsDOM(): void {
    const now = performance.now();
    // Give warnings priority over jokes / normal alerts
    const live = activeToasts.filter((t) => t.expiresAt > now);
    live.sort((a, b) => {
      const rank = { high: 0, normal: 1, low: 2 };
      return rank[a.priority] - rank[b.priority] || b.id - a.id;
    });
    activeToasts = live.slice(0, 3);
    toastStack.replaceChildren();
    for (const t of activeToasts) {
      const node = el("div", "pd-toast");
      node.setAttribute("data-cue", t.cue);
      if (t.caption) {
        node.append(el("span", "pd-caption-pill", `[${t.caption}]`));
      }
      node.append(el("span", "", t.text));
      toastStack.append(node);
    }
  }

  function processAlerts(view: V2View): void {
    let toastChanged = false;
    for (const alert of view.alerts) {
      if (seenAlerts.has(alert.id)) continue;
      seenAlerts.add(alert.id);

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
          alert.text || "Steel tumbler clattered.",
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

      const cueMeta = V2_CUE_CAPTIONS[alert.cue];
      const text = alert.text || (cueMeta ? cueMeta.tag : "");
      if (text) {
        activeToasts.push({
          id: alert.id,
          text,
          cue: alert.cue,
          caption: cueMeta?.tag ?? "",
          priority: cueMeta?.priority ?? "normal",
          expiresAt: performance.now() + 2800,
        });
        toastChanged = true;
      }
    }
    if (
      toastChanged ||
      activeToasts.some((t) => t.expiresAt <= performance.now())
    ) {
      renderToastsDOM();
    }
  }

  function renderHud(
    view: V2View,
    suspBand: SuspicionBand,
    householdBand: HouseholdAlertBand,
  ): void {
    const v2 = isV2View(view);
    const clock = formatDeadlineClocks(view.left, totalDuration);
    const wholeSec = Math.ceil(Math.max(0, view.left));
    const suspRounded = Math.ceil(Math.max(0, Math.min(100, view.suspicion)));
    const householdVal = v2
      ? Math.ceil(Math.max(0, Math.min(100, view.run.household)))
      : suspRounded;

    // Brief floor change banner when area changes in v2
    if (v2 && lastArea !== null && view.run.area !== lastArea) {
      floorBanner.textContent = `FLOOR → ${AREA_LABELS[view.run.area]}`;
      floorBanner.hidden = false;
      if (floorBannerTimer) clearTimeout(floorBannerTimer);
      floorBannerTimer = setTimeout(() => {
        floorBanner.hidden = true;
        floorBannerTimer = null;
      }, 1800);
    }
    if (v2) lastArea = view.run.area;

    if (
      view.phase === "playing" &&
      !currentPaused &&
      clock.urgency === "critical" &&
      wholeSec !== lastTickSoundSec &&
      wholeSec > 0
    ) {
      lastTickSoundSec = wholeSec;
      audio.playUI("tick");
    }

    if (lastCash !== null && view.cash !== lastCash) {
      const diff = view.cash - lastCash;
      cashPill.setAttribute("data-flash", diff < 0 ? "spend" : "gain");
      cashPill.querySelector(".pd-cash-delta")?.remove();
      const delta = el(
        "span",
        "pd-cash-delta",
        `${diff > 0 ? "+" : ""}₹${diff}`,
      );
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
      suspBand,
      householdVal,
      householdBand,
      view.prompt,
      view.phase,
      view.items,
      v2 ? [view.run.area, view.run.hidden, view.run.tasks] : null,
      view.actors
        .filter(
          (a) => !a.id.startsWith("guest") && (!v2 || a.area === view.run.area),
        )
        .map((a) => [a.id, Math.ceil(a.suspicion), a.state, a.area ?? null]),
    ]);
    if (stamp === lastHudStamp && !hudLayer.hidden) return;
    lastHudStamp = stamp;

    hudLayer.hidden = false;
    hudLayer.setAttribute("data-band", suspBand);
    hudLayer.setAttribute("data-choice-open", String(view.phase === "choice"));

    // Top Left: Area + Task + Optional Checklist
    areaChip.textContent = v2
      ? AREA_LABELS[view.run.area].toUpperCase()
      : "APARTMENT";
    objectiveText.textContent =
      view.objective || "Reach the apartment gate before 5:45 PM";

    taskList.replaceChildren();
    if (v2 && view.run.tasks.length > 0) {
      taskList.hidden = false;
      for (const task of view.run.tasks) {
        if (task.label === view.objective) continue;
        const li = el(
          "li",
          "pd-task-item",
          `${task.done ? "✓" : "○"} ${task.label}${task.optional ? " (optional)" : ""}`,
        );
        li.setAttribute("data-done", String(task.done));
        taskList.append(li);
      }
    } else {
      taskList.hidden = true;
    }

    // Top Center: Clock
    deadlineBox.setAttribute("data-urgency", clock.urgency);
    deadlineFictional.textContent =
      activeRunChapter === "midnight" ? "MIDNIGHT" : clock.fictionalClock;
    deadlineReal.textContent = clock.countdown;

    // Top Right: Household Alert (separate from individual suspicion) + Cash + Permission
    const hMeta = HOUSEHOLD_ALERT_BANDS[householdBand];
    householdPill.setAttribute("data-alert", householdBand);
    householdText.textContent = `${hMeta.label} ${householdVal}%`;

    cashValue.textContent = `₹${view.cash}`;
    permPill.setAttribute("data-granted", String(view.permission));
    permIcon.src = view.permission
      ? "/ui/icons/status-permission-granted.svg"
      : "/ui/icons/status-permission-locked.svg";
    permText.textContent = view.permission ? "PERMISSION" : "NO PERM";

    // Hiding state indicator
    hidingBanner.hidden = !(v2 && view.run.hidden && view.phase === "playing");

    // Lower Left: Individual Suspicion (never exposes unseen NPC coordinates!) + Trust
    const bMeta = SUSPICION_BANDS[suspBand];
    suspIcon.src = bMeta.icon;
    suspBandText.textContent = bMeta.label;
    suspValText.textContent = `${suspRounded}%`;
    suspFill.style.transform = `scaleX(${Math.max(0, Math.min(1, view.suspicion / 100))})`;

    observerStrip.replaceChildren();
    for (const actor of view.actors) {
      if (actor.id === "sibling" || actor.id.startsWith("guest")) continue;
      // Keep individual meters local.
      if (v2 && actor.area && actor.area !== view.run.area) {
        continue;
      }
      const pct = Math.ceil(Math.max(0, Math.min(100, actor.suspicion)));
      const tag = el(
        "span",
        "pd-observer-tag",
        `${actor.id.toUpperCase()} ${pct}%`,
      );
      if (
        pct > 25 ||
        actor.state === "investigate" ||
        actor.state === "question"
      ) {
        tag.setAttribute("data-hot", "true");
      }
      observerStrip.append(tag);
    }

    trustValText.textContent = `${Math.round(view.trust)}`;
    trustFill.style.transform = `scaleX(${Math.max(0, Math.min(1, view.trust / 100))})`;

    // Near Bottom: Contextual E prompt (never covered by notifications)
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

    // Lower Right: Compact Inventory with readable labels (collapsed on narrow 390px)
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
        slot.append(
          img(meta.icon, meta.label),
          el("span", "pd-inv-name", meta.shortLabel),
        );
        inventoryBox.append(slot);
      }
    }
  }

  function renderDialogue(view: V2View): void {
    if (view.phase !== "choice" || currentPaused) {
      dialogueLayer.hidden = true;
      lastDialogStamp = "";
      return;
    }

    const answerSec =
      isV2View(view) && typeof view.run.answerSeconds === "number"
        ? Math.max(0, Math.ceil(view.run.answerSeconds))
        : null;

    const stamp = JSON.stringify([
      view.runId,
      view.prompt,
      view.choices,
      answerSec,
    ]);
    if (stamp === lastDialogStamp && !dialogueLayer.hidden) return;
    lastDialogStamp = stamp;

    const actorId = detectSpeakerId(view);
    const profile = resolveActorProfile(actorId);

    dialogueLayer.hidden = false;
    dialogueLayer.replaceChildren();

    const card = el("div", `pd-dialogue-card ${profile.accentClass}`);
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-label", `${profile.name} dialogue`);

    const frame = el("div", "pd-portrait-frame");
    const pImg = img(profile.portraitJpg, profile.name);
    pImg.addEventListener("error", () => {
      if (pImg.src !== profile.portraitSvg) pImg.src = profile.portraitSvg;
    });
    frame.append(pImg);
    card.append(frame);

    const main = el("div", "pd-dialogue-main");
    const hdr = el("div", "pd-speaker-row");
    hdr.append(el("span", "pd-speaker-name", profile.name));
    if (answerSec !== null) {
      hdr.append(el("span", "pd-answer-timer", `${answerSec}s TO ANSWER`));
    } else {
      hdr.append(el("span", "pd-speaker-codename", profile.codename));
    }
    main.append(hdr);

    if (actorId === "sibling") {
      const contract = el("div", "pd-contract-banner");
      contract.append(
        el("span", "", "COVERT CONTRACT"),
        el("span", "", "DEMAND ₹50 • COUNTER ₹30"),
      );
      main.append(contract);
    }

    main.append(el("p", "pd-dialogue-line", view.prompt));

    const list = el("div", "pd-choices-list");
    if (view.choices.length === 0) {
      list.append(el("div", "pd-micro-label", "WAITING FOR RESPONSE…"));
    } else {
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
    }
    main.append(list);
    card.append(main);
    dialogueLayer.append(card);
  }

  function renderModal(): void {
    const showPause =
      currentView !== null && currentPaused && currentView.phase !== "result";
    const activeModal: MenuModal | "pause" = showPause ? "pause" : menuModal;

    if (activeModal === "none") {
      modalLayer.hidden = true;
      titleLayer.inert = hudLayer.inert = campaignLayer.inert = false;
      lastModalStamp = "";
      return;
    }

    const prefs = audio.getPreferences();
    const stamp = JSON.stringify([activeModal, prefs.muted, reducedMotion]);
    if (stamp === lastModalStamp && !modalLayer.hidden) return;
    lastModalStamp = stamp;

    modalLayer.hidden = false;
    titleLayer.inert = hudLayer.inert = campaignLayer.inert = true;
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
        ["C", "Crouch for quiet steps"],
        ["E", "Interact / use stairs / enter cover"],
        ["1 / 2 / 3", "Select numbered dialogue answer"],
        ["Esc", "Pause / Resume"],
        ["R", "Retry immediately from results"],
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

      addSlider("Master Volume", prefs.masterVolume, (v) => {
        audio.setMasterVolume(v);
        store.updatePrefs({ masterVolume: v });
      });
      addSlider("Music Layer", prefs.musicVolume, (v) => {
        audio.setMusicVolume(v);
        store.updatePrefs({ musicVolume: v });
      });
      addSlider("SFX & Alerts", prefs.sfxVolume, (v) => {
        audio.setSfxVolume(v);
        store.updatePrefs({ sfxVolume: v });
      });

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
        store.updatePrefs({ reducedMotion });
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

      const muteBtn = el(
        "button",
        "pd-btn",
        audio.isMuted() ? "UNMUTE" : "MUTE",
      );
      muteBtn.type = "button";
      muteBtn.addEventListener("click", () => {
        audio.unlock();
        const muted = audio.toggleMute();
        store.updatePrefs({ muted });
        syncMuteIcons(muted);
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

      const chaptersBtn = el("button", "pd-btn", "CHAPTERS");
      chaptersBtn.type = "button";
      chaptersBtn.addEventListener("click", () => {
        audio.playUI("back");
        menuScreen = "campaign";
        sendV2({ type: "menu" });
      });

      actions.append(resumeBtn, muteBtn, retryBtn, chaptersBtn);
      panel.append(actions);
    }

    modalLayer.append(panel);
    closeBtn.focus({ preventScroll: true });
  }

  function renderResult(view: V2View): void {
    if (view.phase !== "result") {
      resultLayer.hidden = true;
      lastResultStamp = "";
      return;
    }

    const v2Outcome = isV2View(view) ? view.run.outcome : undefined;
    const treatment = v2Outcome
      ? v2Outcome.won
        ? resolveEndingTreatment(view.ending ?? "The Great Escape", view.left)
        : resolveEndingTreatment(
            view.ending ?? (view.left <= 0 ? "Too Late" : "The Prisoner"),
            view.left,
          )
      : resolveEndingTreatment(view.ending, view.left);

    const elapsedSec = v2Outcome
      ? v2Outcome.elapsed
      : Math.max(0, totalDuration - Math.max(0, view.left));

    // Persist win strictly ONCE per runId; never erase progress on loss
    if (treatment.kind === "victory" && recordedRun !== view.runId) {
      recordedRun = view.runId;
      store.recordWin(
        view.runId,
        activeRunChapter,
        activeRunDifficulty,
        elapsedSec,
      );
    }

    const clock = formatDeadlineClocks(view.left, totalDuration);

    if (
      activeRunChapter === "weekend" &&
      treatment.kind === "victory" &&
      !cancelGagVisible &&
      !cancelGagTimer
    ) {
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
      v2Outcome ?? null,
      cancelGagVisible,
    ]);
    if (stamp === lastResultStamp && !resultLayer.hidden) return;
    lastResultStamp = stamp;

    resultLayer.hidden = false;
    const focusedAction = resultLayer.contains(document.activeElement)
      ? document.activeElement?.textContent
      : null;
    resultLayer.replaceChildren();

    const dossier = el("div", `pd-result-dossier ${treatment.themeClass}`);
    dossier.setAttribute("role", "dialog");
    dossier.setAttribute("aria-label", treatment.badgeTitle);

    const statusBadge =
      treatment.kind === "victory"
        ? "WIN"
        : treatment.kind === "timeout"
          ? "LATE"
          : "CAUGHT";

    const hdr = el("div", "pd-result-header");
    const hdrText = el("div");
    hdrText.append(
      el("div", "pd-result-kicker", `${statusBadge} • ${treatment.headline}`),
      el("h2", "pd-result-ending", treatment.badgeTitle),
      el(
        "p",
        "pd-result-sub",
        v2Outcome?.cause
          ? v2Outcome.observer
            ? `${v2Outcome.observer}: ${v2Outcome.cause}`
            : v2Outcome.cause
          : treatment.subtitle,
      ),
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
      cell.append(
        el("div", "pd-stat-label", label),
        el("div", "pd-stat-value", val),
      );
      stats.append(cell);
    };
    addStat("ELAPSED", formatSecondsMMSS(elapsedSec));
    addStat("TIME LEFT", clock.countdown);
    addStat("PEAK ALERT", `${Math.ceil(view.peak)}%`);
    dossier.append(stats);

    // Optional v2 outcome details (only show distance when simulation computes it!)
    if (v2Outcome) {
      const meta = el("div", "pd-outcome-meta");
      if (v2Outcome.route)
        meta.append(el("div", "pd-outcome-chip", `ROUTE: ${v2Outcome.route}`));
      meta.append(el("div", "pd-outcome-chip", `LIES: ${v2Outcome.lies}`));
      meta.append(el("div", "pd-outcome-chip", `SPENT: ₹${v2Outcome.bribes}`));
      if (
        typeof v2Outcome.distance === "number" &&
        Number.isFinite(v2Outcome.distance)
      ) {
        meta.append(
          el(
            "div",
            "pd-outcome-chip",
            `DISTANCE: ${Math.round(v2Outcome.distance)} tiles`,
          ),
        );
      }
      dossier.append(meta);
    }

    const rawTip = view.tip?.trim() ?? "";
    const isCancelSpoiler =
      treatment.kind === "victory" && /cancel(led)?/i.test(rawTip);
    const debriefText =
      isCancelSpoiler || !rawTip
        ? treatment.kind === "victory"
          ? "Cleared the apartment gate before 5:45 PM."
          : "Try washing the lunchbox at the sink or taking the quieter route."
        : rawTip;
    const tipBox = el("div", "pd-result-tip");
    tipBox.append(
      el(
        "span",
        "pd-result-tip-label",
        treatment.kind === "victory" ? "DEBRIEF" : "COUNTERMEASURE",
      ),
      el("span", "", debriefText),
    );
    dossier.append(tipBox);

    if (treatment.kind === "victory" && cancelGagVisible) {
      const gag = el("div", "pd-cancel-gag");
      const gHdr = el("div", "pd-cancel-gag-header");
      gHdr.append(
        el("span", "", "ARJUN • JUST NOW"),
        el("span", "", "12% BATTERY"),
      );
      gag.append(
        gHdr,
        el(
          "p",
          "pd-cancel-gag-text",
          "“Bro sorry da, plan cancelled. Tomorrow?”",
        ),
      );
      dossier.append(gag);
    }

    // Retry FIRST, then New Run, then Chapters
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

    const chaptersBtn = el("button", "pd-btn", "CHAPTERS");
    chaptersBtn.type = "button";
    chaptersBtn.addEventListener("click", () => {
      audio.playUI("back");
      menuScreen = "campaign";
      sendV2({ type: "menu" });
    });

    actions.append(retryBtn, newBtn, chaptersBtn);
    dossier.append(actions);
    resultLayer.append(dossier);

    if (focusedAction) {
      const target =
        focusedAction === newBtn.textContent
          ? newBtn
          : focusedAction === chaptersBtn.textContent
            ? chaptersBtn
            : retryBtn;
      target.focus();
    }
  }

  // P3 Keyboard Ownership: dialogue choices 1–3 + menu screens when view === null
  const onKeyDown = (e: KeyboardEvent) => {
    if (disposed || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;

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

      if (menuScreen === "opening") {
        if (
          e.target instanceof HTMLButtonElement &&
          openingLayer.contains(e.target) &&
          e.key !== "Escape"
        )
          return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          commitStartFromOpening();
        } else if (e.key === "Escape") {
          e.preventDefault();
          audio.playUI("back");
          openCampaignSelect();
        }
        return;
      }

      if (menuScreen === "campaign") {
        if (e.key === "Escape") {
          e.preventDefault();
          audio.playUI("back");
          menuScreen = "title";
          campaignLayer.hidden = true;
          lastTitleStamp = "";
          renderTitleScreen();
        } else if (
          e.key === "Enter" &&
          !(
            e.target instanceof HTMLButtonElement &&
            campaignLayer.contains(e.target)
          )
        ) {
          e.preventDefault();
          openArjunIntro();
        }
        return;
      }

      // Title menu keyboard navigation
      if (
        e.key === "Enter" &&
        !(
          e.target instanceof HTMLButtonElement && titleLayer.contains(e.target)
        )
      ) {
        e.preventDefault();
        if (menuSelectionIndex === 0) {
          openCampaignSelect();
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
    if (
      !currentPaused &&
      currentView.phase === "choice" &&
      /^[123]$/.test(e.key)
    ) {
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

    const v2View = view;
    const prevRunId = currentRunId;
    currentView = v2View;
    currentPaused = paused;
    audio.setPaused(paused);

    if (!v2View) {
      if (prevRunId) {
        clearRunTransients();
        currentRunId = "";
      }
      hudLayer.hidden = true;
      dialogueLayer.hidden = true;
      resultLayer.hidden = true;
      audio.updateGameIntensity(true, 0, "relaxed", false);
      if (menuScreen === "campaign") {
        titleLayer.hidden = true;
        openingLayer.hidden = true;
        renderCampaignScreen();
      } else if (menuScreen === "opening") {
        titleLayer.hidden = true;
        campaignLayer.hidden = true;
        if (openingLayer.hidden) renderOpeningOverlay();
      } else {
        campaignLayer.hidden = true;
        openingLayer.hidden = true;
        renderTitleScreen();
      }
      renderModal();
      return;
    }

    // New run / retry detection -> full state, focus, queue & audio cleanup!
    if (v2View.runId !== currentRunId) {
      clearRunTransients();
      currentRunId = v2View.runId;
      totalDuration =
        v2View.left > 0
          ? v2View.left
          : DIFFICULTY_BY_ID[activeRunDifficulty].weekendSeconds;
      lastHudStamp = "";
      lastDialogStamp = "";
      lastResultStamp = "";
      menuModal = "none";
      menuScreen = "title";
      openingLayer.hidden = true;
      campaignLayer.hidden = true;
    }

    titleLayer.hidden = true;
    campaignLayer.hidden = true;
    openingLayer.hidden = true;

    const suspBand = resolveSuspicionBand(v2View.suspicion, lastSuspBand);
    lastSuspBand = suspBand;

    const householdVal = isV2View(v2View)
      ? v2View.run.household
      : v2View.suspicion;
    const householdBand = resolveHouseholdAlertBand(
      Math.ceil(householdVal),
      lastHouseholdBand,
      0,
    );
    lastHouseholdBand = householdBand;

    processAlerts(v2View);
    audio.updateGameIntensity(
      false,
      Math.max(v2View.suspicion, householdVal),
      suspBand,
      v2View.phase === "result",
    );

    if (v2View.phase === "result") {
      hudLayer.hidden = true;
      dialogueLayer.hidden = true;
      renderModal();
      renderResult(v2View);
      return;
    }

    resultLayer.hidden = true;
    renderHud(v2View, suspBand, householdBand);
    renderDialogue(v2View);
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
