import { describe, expect, it } from "vitest";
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
