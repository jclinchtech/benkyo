import { describe, expect, it } from "vitest";
import { ALL_LESSONS, MODULE_SEEDS, SCRIPT_SEED_ITEMS } from "@/db/seed/curriculum";

describe("db/seed/curriculum", () => {
  it("contains all 12 modules and 60 unique days in order", () => {
    expect(MODULE_SEEDS).toHaveLength(12);
    expect(ALL_LESSONS).toHaveLength(60);

    const days = ALL_LESSONS.map((l) => l.dayNumber);
    expect(days).toEqual(Array.from({ length: 60 }, (_, i) => i + 1));
  });

  it("enforces Days 1-6 free tier and Days 7-60 paid tier", () => {
    expect(ALL_LESSONS.slice(0, 6).every((l) => l.isFreeTier)).toBe(true);
    expect(ALL_LESSONS.slice(6).every((l) => l.isFreeTier === false)).toBe(true);
  });

  it("covers all 46 basic hiragana and 46 basic katakana in the parallel script track", () => {
    const hiraganaCount = SCRIPT_SEED_ITEMS.filter((s) => s.scriptType === "hiragana").length;
    const katakanaCount = SCRIPT_SEED_ITEMS.filter((s) => s.scriptType === "katakana").length;
    const kanjiCount = SCRIPT_SEED_ITEMS.filter((s) => s.scriptType === "kanji").length;

    expect(hiraganaCount).toBeGreaterThanOrEqual(46);
    expect(katakanaCount).toBeGreaterThanOrEqual(46);
    expect(kanjiCount).toBeGreaterThanOrEqual(10);
  });

  it("includes isolated answer keys for every exercise across all 60 days", () => {
    for (const lesson of ALL_LESSONS) {
      expect(lesson.exercises.length).toBeGreaterThanOrEqual(2);
      for (const ex of lesson.exercises) {
        expect(ex.serverAnswerKey.canonicalAnswer.length).toBeGreaterThan(0);
        expect(ex.serverAnswerKey.explanation.length).toBeGreaterThan(0);
      }
    }
  });
});
