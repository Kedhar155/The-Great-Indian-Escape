import { describe, expect, it } from "vitest";
import { GameAudioManager } from "../../src/ui/audio";
import {
  formatDeadlineClocks,
  resolveActorProfile,
  resolveEndingTreatment,
  resolveItemMeta,
  resolveSuspicionBand,
} from "../../src/ui/contract";
import {
  PROGRESS_STORAGE_KEY,
  ProgressStore,
  type StorageLike,
} from "../../src/ui/storage";
import {
  CAMPAIGN_CHAPTERS,
  DIFFICULTY_BY_ID,
  isV2View,
  resolveHouseholdAlertBand,
} from "../../src/ui/v2";
import {
  W42_ALERT_61,
  W42_CAUGHT,
  W42_ENTRY,
  W42_SIDE_GATE_FAIL,
  W42_STAIRS,
  W42_TIMED_QUESTION,
  W42_WIN,
} from "./fixtures";

function createMemoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, v);
    },
  };
}

describe("P3 contract helpers", () => {
  it("resolves suspicion bands with downward hysteresis", () => {
    expect(resolveSuspicionBand(0, null)).toBe("relaxed");
    expect(resolveSuspicionBand(21, "relaxed")).toBe("noticeable");
    expect(resolveSuspicionBand(19, "noticeable")).toBe("noticeable");
    expect(resolveSuspicionBand(17, "noticeable")).toBe("relaxed");
    expect(resolveSuspicionBand(65, "investigating")).toBe("high");
    expect(resolveSuspicionBand(85, "high")).toBe("critical");
    expect(resolveSuspicionBand(100, "critical")).toBe("terminal");
  });

  it("keeps household alert bands separate from individual suspicion", () => {
    expect(resolveHouseholdAlertBand(0, null)).toBe("routine");
    expect(resolveHouseholdAlertBand(21, "routine")).toBe("investigate");
    expect(resolveHouseholdAlertBand(41, "investigate")).toBe("question");
    expect(resolveHouseholdAlertBand(61, "question")).toBe("search");
    expect(resolveHouseholdAlertBand(81, "search")).toBe("lockdown");
    expect(resolveHouseholdAlertBand(100, "lockdown")).toBe("busted");
    // Hysteresis prevents flicker at 61 -> 60
    expect(resolveHouseholdAlertBand(60, "search")).toBe("search");
    expect(resolveHouseholdAlertBand(57, "search")).toBe("question");
  });

  it("maps remaining seconds into real MM:SS and 5:30–5:45 PM fictional clock", () => {
    expect(formatDeadlineClocks(300, 300)).toMatchObject({
      countdown: "05:00",
      fictionalClock: "5:30 PM",
      urgency: "normal",
    });
    expect(formatDeadlineClocks(150, 300).fictionalClock).toBe("5:37 PM");
    expect(formatDeadlineClocks(15, 300)).toMatchObject({
      countdown: "00:15",
      urgency: "critical",
    });
    expect(formatDeadlineClocks(0, 300).fictionalClock).toBe("5:45 PM");
  });

  it("differentiates all 5 prototype endings and supports v2 items & actors", () => {
    expect(resolveEndingTreatment("The Ghost", 120).kind).toBe("victory");
    expect(resolveEndingTreatment("The Responsible Child", 90).kind).toBe("victory");
    expect(resolveEndingTreatment("The Great Escape", 60).kind).toBe("victory");
    expect(resolveEndingTreatment("The Prisoner", 45).kind).toBe("prisoner");
    expect(resolveEndingTreatment("Too Late", 0).kind).toBe("timeout");

    expect(resolveItemMeta("slippers").equippable).toBe(true);
    expect(resolveItemMeta("wallet").shortLabel).toBe("Wallet");
    expect(resolveItemMeta("spare_key").shortLabel).toBe("Spare Key");
    expect(resolveItemMeta("mystery_ladle").icon).toBe("/ui/icons/item-unknown.svg");

    expect(resolveActorProfile("watchman").name).toBe("Watchman");
    expect(resolveActorProfile("VeryLongRelativeNameFromCoimbatore").name).toContain(
      "VeryLongRelativeName",
    );
  });

  it("maps Normal to medium and Indian Parents to parents", () => {
    expect(DIFFICULTY_BY_ID.medium.label).toBe("Normal");
    expect(DIFFICULTY_BY_ID.medium.weekendSeconds).toBe(300);
    expect(DIFFICULTY_BY_ID.parents.label).toBe("Indian Parents");
    expect(DIFFICULTY_BY_ID.parents.weekendSeconds).toBe(210);
  });
});

describe("W42 v2 snapshot contract validation", () => {
  it("validates all W42 snapshots with isV2View type guard", () => {
    for (const snap of [
      W42_ENTRY,
      W42_STAIRS,
      W42_TIMED_QUESTION,
      W42_ALERT_61,
      W42_SIDE_GATE_FAIL,
      W42_CAUGHT,
      W42_WIN,
    ]) {
      expect(isV2View(snap)).toBe(true);
    }
    expect(W42_TIMED_QUESTION.choices.length).toBe(3);
    expect(W42_TIMED_QUESTION.run?.answerSeconds).toBe(6);
    expect(W42_ALERT_61.run?.household).toBe(61);
    expect(W42_ALERT_61.run?.hidden).toBe(true);
    expect(W42_CAUGHT.run?.outcome?.observer).toBe("Appa");
    expect(W42_CAUGHT.run?.outcome?.distance).toBeUndefined();
    expect(W42_WIN.run?.outcome?.distance).toBe(142);
  });
});

describe("Versioned local ProgressStore", () => {
  it("exposes Weekend directly in slice mode and unlocks all 7 chapters sequentially in complete mode", () => {
    const sliceStore = new ProgressStore({ storage: createMemoryStorage(), campaignMode: "slice" });
    expect(sliceStore.isChapterUnlocked("weekend")).toBe(true);
    expect(sliceStore.isChapterUnlocked("home")).toBe(false);

    const mem = createMemoryStorage();
    const store = new ProgressStore({ storage: mem, campaignMode: "complete" });
    expect(store.isChapterUnlocked("home")).toBe(true);
    expect(store.isChapterUnlocked("weekend")).toBe(false);

    // Win each chapter once to unlock all the way to final chapter 'wedding'
    CAMPAIGN_CHAPTERS.forEach((ch, idx) => {
      expect(store.isChapterUnlocked(ch.id)).toBe(true);
      expect(store.recordWin(`run-${idx}`, ch.id, "medium", 220 - idx * 10)).toBe(true);
      // Repeated result for same runId must be ignored
      expect(store.recordWin(`run-${idx}`, ch.id, "medium", 10)).toBe(false);
    });
    expect(store.isChapterUnlocked("wedding")).toBe(true);
    expect(store.getBestTime("home", "medium")).toBe(220);

    // Faster win on a new runId updates best time
    expect(store.recordWin("run-home-fast", "home", "medium", 145.4)).toBe(true);
    expect(store.getBestTime("home", "medium")).toBe(145.4);
  });

  it("handles malformed JSON, invalid IDs, and unavailable storage cleanly in memory", () => {
    const broken: StorageLike = {
      getItem: () => "{not-valid-json",
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    const store = new ProgressStore({ storage: broken, campaignMode: "complete" });
    expect(store.isChapterUnlocked("home")).toBe(true);
    expect(store.recordWin("run-mem-1", "home", "parents", 180)).toBe(true);
    expect(store.isChapterUnlocked("weekend")).toBe(true);

    // Malicious/invalid stored chapter & difficulty IDs are stripped on load
    const mem = createMemoryStorage();
    mem.setItem(
      PROGRESS_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        completedChapters: ["home", "bogus_chapter"],
        bestTimes: { "home:medium": 120, "fake:parents": 50, "home:medium_bad": 10 },
        recordedWinRunIds: ["r1"],
        prefs: { selectedChapter: "bogus", selectedDifficulty: "nightmare" },
      }),
    );
    const sanitized = new ProgressStore({ storage: mem, campaignMode: "complete" });
    expect(sanitized.getState().completedChapters).toEqual(["home"]);
    expect(sanitized.getBestTime("home", "medium")).toBe(120);
    expect(sanitized.getPrefs().selectedChapter).toBe("home");
    expect(sanitized.getPrefs().selectedDifficulty).toBe("medium");
  });
});

describe("GameAudioManager lifecycle, priority, and cue deduplication", () => {
  it("deduplicates cues strictly by (runId, alertId) across 10 retries and handles v2 cues", () => {
    const audio = new GameAudioManager();
    try {
      for (let i = 0; i < 10; i++) {
        const runId = `retry-run-${i}`;
        expect(audio.processAlertCue(runId, 1, "bark")).toBe(true);
        expect(audio.processAlertCue(runId, 1, "bark")).toBe(false);
        expect(audio.processAlertCue(runId, 2, "step")).toBe(true);
        expect(audio.processAlertCue(runId, 3, "ring")).toBe(true);
        expect(audio.processAlertCue(runId, 4, "travel")).toBe(true);
        expect(audio.processAlertCue(runId, 5, "report")).toBe(true);
        expect(audio.processAlertCue(runId, 6, "search")).toBe(true);
        audio.resetTransientAudio();
      }
      expect(audio.processAlertCue("retry-run-9", 99, "unknown_future_cue")).toBe(true);
    } finally {
      audio.dispose();
    }
  });

  it("clamps volume preferences and toggles mute cleanly", () => {
    const audio = new GameAudioManager();
    try {
      audio.setMasterVolume(1.8);
      audio.setMusicVolume(-0.4);
      audio.setSfxVolume(0.65);
      expect(audio.getPreferences()).toMatchObject({
        masterVolume: 1,
        musicVolume: 0,
        sfxVolume: 0.65,
      });

      const initialMute = audio.isMuted();
      expect(audio.toggleMute()).toBe(!initialMute);
      expect(audio.isMuted()).toBe(!initialMute);
      audio.setMuted(false);
      expect(audio.isMuted()).toBe(false);
    } finally {
      audio.dispose();
    }
  });
});
