import { describe, expect, it } from "vitest";
import { computeRecommendedDay, onboardingSurveySchema } from "@/lib/onboarding";

describe("lib/onboarding", () => {
  it("computes personalized recommended start day from experience level", () => {
    expect(computeRecommendedDay("complete_beginner")).toBe(1);
    expect(computeRecommendedDay("know_some_phrases")).toBe(3);
    expect(computeRecommendedDay("read_hiragana")).toBe(7);
    expect(computeRecommendedDay("basic_grammar")).toBe(15);
  });

  it("validates structured onboarding survey payloads via Zod", () => {
    const valid = onboardingSurveySchema.safeParse({
      primaryGoal: "travel_japan",
      reasonNote: "Visiting Tokyo and Kyoto later this year",
      experienceLevel: "know_some_phrases",
      scriptComfort: "learning_kana",
      preferredFocus: "ai_roleplay",
      dailyMinutesTarget: 15,
      discoverySource: "x_twitter",
    });
    expect(valid.success).toBe(true);

    const invalid = onboardingSurveySchema.safeParse({
      primaryGoal: "unknown_goal",
      dailyMinutesTarget: 99,
    });
    expect(invalid.success).toBe(false);
  });
});
