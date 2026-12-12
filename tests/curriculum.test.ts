import { describe, expect, it } from "vitest";
import { getDayPreview, MODULE_ONE_DAYS, MODULE_SUMMARIES } from "@/lib/curriculum/sample-lessons";

describe("lib/curriculum/sample-lessons", () => {
  it("defines 12 modules covering Days 1-60 with Module 1 as free tier", () => {
    expect(MODULE_SUMMARIES).toHaveLength(12);
    expect(MODULE_SUMMARIES[0]?.free).toBe(true);
    expect(MODULE_SUMMARIES.slice(1).every((m) => m.free === false)).toBe(true);
  });

  it("omits server answer keys from client lesson preview objects", () => {
    for (const day of MODULE_ONE_DAYS) {
      expect("serverAnswerKey" in day.sampleQuestion).toBe(false);
      expect(day.isFreeTier).toBe(true);
      expect(day.scriptTrack.characters.length).toBeGreaterThan(0);
    }
  });

  it("marks Days 7-60 as non-free in getDayPreview", () => {
    const day7 = getDayPreview(7);
    expect(day7.dayNumber).toBe(7);
    expect(day7.isFreeTier).toBe(false);
  });
});
