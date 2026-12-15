import { describe, expect, it } from "vitest";
import {
  buildBoundedChoiceExplanation,
  buildDashboardPacingNudge,
  buildPhonemeCoachChips,
  buildPreRecallReviewHint,
  getStrokeCoachCue,
} from "@/lib/ai/guren-coach";

describe("Guren platform-wide learning coaches", () => {
  it("produces phoneme & mora coaching chips for Step 1 speech targets", () => {
    const chips = buildPhonemeCoachChips({
      japanese: "おはようございます。こんにちは。",
      kana: "おはようございます。こんにちは。",
      romaji: "Ohayou gozaimasu. Konnichiwa.",
      moraTimingScore: 3,
    });
    const labels = chips.map((c) => c.label).join(" ");
    expect(chips.length).toBeGreaterThanOrEqual(2);
    expect(chips.length).toBeLessThanOrEqual(3);
    expect(labels).toContain("Long Vowel Beat");
    expect(labels).toContain("は sounds like 'wa'");
  });

  it("returns character-specific Step 2 stroke cues and safe general fallback", () => {
    const aCue = getStrokeCoachCue("あ", 3);
    expect(aCue.startQuadrant).toBe("Top-left");
    expect(aCue.tip.toLowerCase()).toContain("horizontal");

    const customCue = getStrokeCoachCue("語", 14);
    expect(customCue.startQuadrant).toBe("Top-left");
    expect(customCue.tip).toContain("14 clean strokes");
  });

  it("builds Day-bounded quiz mistake explanations and pre-recall hints without leaking answers", () => {
    const explanation = buildBoundedChoiceExplanation({
      dayNumber: 1,
      selectedLabel: "Konbanwa (Evening)",
      canonicalAnswer: "a",
      baseExplanation: "Konnichiwa is used for daytime greetings.",
      coreJapanese: "こんにちは。",
      coreRomaji: "konnichiwa",
    });
    expect(explanation).toContain("Konbanwa");
    expect(explanation).toContain("Day 1");
    expect(explanation).not.toContain("\u2014");

    const hint = buildPreRecallReviewHint({
      frontJapanese: "はじめまして",
      frontKana: "はじめまして",
      frontRomaji: "hajimemashite",
      skillAxis: "speaking",
    });
    expect(hint).toContain("ha");
    expect(hint).not.toContain("Nice to meet you");
  });

  it("adapts dashboard pacing nudges to review backlog and elapsed gap", () => {
    const now = new Date(2026, 11, 15, 10, 0, 0);
    const threeDaysAgo = new Date(2026, 11, 12, 10, 0, 0);

    const catchUp = buildDashboardPacingNudge({
      dueCount: 6,
      completedCount: 3,
      nextSuggestedDay: 4,
      dailyMinutesTarget: 15,
      lastStudiedAt: threeDaysAgo,
      now,
    });
    expect(catchUp.badge).toBe("Light 5-Min Catch-Up");
    expect(catchUp.actionHref).toBe("/review");

    const clearQueue = buildDashboardPacingNudge({
      dueCount: 0,
      completedCount: 3,
      nextSuggestedDay: 4,
      dailyMinutesTarget: 20,
      now,
    });
    expect(clearQueue.badge).toBe("On Track (20 min/day)");
    expect(clearQueue.actionHref).toBe("/learn/4");
  });
});
