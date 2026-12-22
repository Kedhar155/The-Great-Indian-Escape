import { describe, expect, it } from "vitest";
import { GameAudioManager } from "../../src/ui/audio";
import {
  formatDeadlineClocks,
  resolveEndingTreatment,
  resolveItemMeta,
  resolveSuspicionBand,
} from "../../src/ui/contract";

describe("P3 contract helpers", () => {
  it("resolves suspicion bands with downward hysteresis", () => {
    expect(resolveSuspicionBand(0, null)).toBe("relaxed");
    expect(resolveSuspicionBand(21, "relaxed")).toBe("noticeable");
    // Stays noticeable when dipping slightly under 20 (hysteresis = 2.5)
    expect(resolveSuspicionBand(19, "noticeable")).toBe("noticeable");
    expect(resolveSuspicionBand(17, "noticeable")).toBe("relaxed");
    expect(resolveSuspicionBand(65, "investigating")).toBe("high");
    expect(resolveSuspicionBand(85, "high")).toBe("critical");
    expect(resolveSuspicionBand(100, "critical")).toBe("terminal");
  });

  it("maps remaining seconds into real MM:SS and 5:30–5:45 PM fictional clock", () => {
    expect(formatDeadlineClocks(180, 180)).toMatchObject({
      countdown: "03:00",
      fictionalClock: "5:30 PM",
      urgency: "normal",
    });
    expect(formatDeadlineClocks(90, 180).fictionalClock).toBe("5:37 PM");
    expect(formatDeadlineClocks(15, 180)).toMatchObject({
      countdown: "00:15",
      urgency: "critical",
    });
    expect(formatDeadlineClocks(0, 180).fictionalClock).toBe("5:45 PM");
  });

  it("differentiates all 5 prototype endings", () => {
    expect(resolveEndingTreatment("The Ghost", 120).kind).toBe("victory");
    expect(resolveEndingTreatment("The Responsible Child", 90).kind).toBe("victory");
    expect(resolveEndingTreatment("The Great Escape", 60).kind).toBe("victory");
    expect(resolveEndingTreatment("The Prisoner", 45).kind).toBe("prisoner");
    expect(resolveEndingTreatment("Too Late", 0).kind).toBe("timeout");
  });

  it("degrades safely for unknown item IDs", () => {
    const known = resolveItemMeta("slippers");
    expect(known.equippable).toBe(true);
    const unknown = resolveItemMeta("mystery_ladle");
    expect(unknown.icon).toBe("/ui/icons/item-unknown.svg");
    expect(unknown.equippable).toBe(false);
  });
});

describe("GameAudioManager lifecycle and cue deduplication", () => {
  it("deduplicates cues strictly by (runId, alertId) and resets cleanly across runs", () => {
    const audio = new GameAudioManager();
    try {
      expect(audio.processAlertCue("run-1", 1, "clatter")).toBe(true);
      expect(audio.processAlertCue("run-1", 1, "clatter")).toBe(false);
      expect(audio.hasProcessedAlert("run-1", 1)).toBe(true);

      // Same alertId on a new runId must fire once again
      expect(audio.processAlertCue("run-2", 1, "betrayal")).toBe(true);
      expect(audio.processAlertCue("run-2", 1, "betrayal")).toBe(false);

      // Unknown cue degrades safely without throwing
      expect(audio.processAlertCue("run-2", 2, "unknown_future_cue")).toBe(true);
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
