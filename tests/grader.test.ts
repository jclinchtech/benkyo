import { describe, expect, it } from "vitest";
import { gradeExerciseSubmission } from "@/lib/grader/evaluate";

describe("lib/grader/evaluate", () => {
  it("grades exact MCQ choice IDs with diagnostic explanation", () => {
    const res = gradeExerciseSubmission("a", {
      canonicalAnswer: "a",
      acceptedAlternatives: [],
      explanation: "おはようございます is used in the morning.",
    });
    expect(res.correct).toBe(true);
    expect(res.explanation).toContain("morning");

    const wrong = gradeExerciseSubmission("b", {
      canonicalAnswer: "a",
      acceptedAlternatives: [],
      explanation: "おはようございます is used in the morning.",
    });
    expect(wrong.correct).toBe(false);
  });

  it("accepts Japanese text, romaji IME equivalents, and listed alternatives", () => {
    const key = {
      canonicalAnswer: "こんにちは",
      acceptedAlternatives: ["こんにちわ"],
      explanation: "こんにちは is written with は.",
    };

    expect(gradeExerciseSubmission("こんにちは。", key).correct).toBe(true);
    expect(gradeExerciseSubmission("konnichiha", key).correct).toBe(true);
    expect(gradeExerciseSubmission("konnichiwa", key).correct).toBe(true);
    expect(gradeExerciseSubmission("konbanwa", key).correct).toBe(false);
  });
});
