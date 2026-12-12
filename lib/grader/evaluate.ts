import { normalizeJapaneseAnswer, romajiToHiragana } from "@/lib/ime";

export interface AnswerKeyRecord {
  canonicalAnswer: string;
  acceptedAlternatives: string[];
  explanation: string;
  commonMistakeFeedback?: Record<string, string>;
}

export interface GradeResult {
  correct: boolean;
  explanation: string;
  feedback?: string;
}

/**
 * Evaluate a learner's MCQ choice ID or Japanese/romaji text submission
 * against a server-only answer key record.
 */
export function gradeExerciseSubmission(
  submittedRaw: string,
  key: AnswerKeyRecord
): GradeResult {
  const trimmed = submittedRaw.trim();
  if (!trimmed) {
    return {
      correct: false,
      explanation: key.explanation,
      feedback: "Please enter or select an answer before submitting.",
    };
  }

  // Exact choice ID match (e.g. "a" | "b" | "c") or normalized Japanese/IME match
  const normalizedSubmitted = normalizeJapaneseAnswer(trimmed);
  const imeSubmitted = normalizeJapaneseAnswer(romajiToHiragana(trimmed));

  const validTargets = [key.canonicalAnswer, ...key.acceptedAlternatives].map((v) =>
    normalizeJapaneseAnswer(v)
  );

  const isCorrect =
    validTargets.includes(normalizedSubmitted) || validTargets.includes(imeSubmitted);

  if (isCorrect) {
    return {
      correct: true,
      explanation: key.explanation,
    };
  }

  const customFeedback =
    key.commonMistakeFeedback?.[trimmed] ??
    key.commonMistakeFeedback?.[normalizedSubmitted];

  return {
    correct: false,
    explanation: key.explanation,
    feedback: customFeedback,
  };
}
