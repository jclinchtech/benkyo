import { describe, expect, it } from "vitest";
import { buildBoundedRoleplaySystemPrompt, roleplayTurnResponseSchema } from "@/lib/ai/roleplay";

describe("lib/ai/roleplay", () => {
  it("injects only unlocked Day 1..N vocab/grammar and delimiter safety instructions", () => {
    const prompt = buildBoundedRoleplaySystemPrompt({
      unlockedDayCap: 3,
      aiPersona: "Tanaka",
      scenarioGoal: "Greet and share where you are from",
      allowedVocabulary: ["こんにちは", "ナイジェリア", "来ました"],
      allowedGrammar: ["A は B です", "N から来ました"],
    });

    expect(prompt).toContain("Guren");
    expect(prompt).toContain("Day 1 to Day 3");
    expect(prompt).toContain("ナイジェリア");
    expect(prompt).toContain("<learner_utterance>");
  });

  it("validates structured AI tutor JSON responses via Zod", () => {
    const valid = roleplayTurnResponseSchema.safeParse({
      replyJa: "こんにちは！どちらから来ましたか。",
      replyKana: "こんにちは！どちらからきましたか。",
      replyRomaji: "Konnichiwa! Dochira kara kimashita ka.",
      hintEn: "Reply with your country + から来ました。",
      rubric: { relevance: 5, vocabulary: 4, grammar: 4, continuity: 5 },
      scenarioCompleted: false,
    });
    expect(valid.success).toBe(true);

    const invalid = roleplayTurnResponseSchema.safeParse({
      replyJa: "",
      rubric: { relevance: 9, vocabulary: 4, grammar: 4, continuity: 5 },
    });
    expect(invalid.success).toBe(false);
  });
});
