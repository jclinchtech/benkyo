export type LessonStepId = "voice" | "text" | "qa";

export interface LessonProgressFlags {
  voiceCompleted: boolean;
  textCompleted: boolean;
  qaCompleted: boolean;
  exitCheckPassed: boolean;
}

const DEFAULT_FLAGS: LessonProgressFlags = {
  voiceCompleted: false,
  textCompleted: false,
  qaCompleted: false,
  exitCheckPassed: false,
};

/** Return whether a learner can open the requested daily step given completed prior steps. */
export function isStepUnlocked(step: LessonStepId, progress: LessonProgressFlags): boolean {
  if (step === "voice") return true;
  if (step === "text") return Boolean(progress.voiceCompleted);
  return Boolean(progress.voiceCompleted && progress.textCompleted);
}

/** Resume a daily lesson on the first incomplete step (or Practice when completed). */
export function getResumeStep(progress: LessonProgressFlags): LessonStepId {
  if (!progress.voiceCompleted) return "voice";
  if (!progress.textCompleted) return "text";
  return "qa";
}

/**
 * Enforce strict sequential progression for partial progress updates:
 * Step 2 (`textCompleted`) requires Step 1 (`voiceCompleted`), and
 * Step 3 (`qaCompleted`) requires Steps 1 and 2.
 */
export function validateSequentialOrder(
  patch: Partial<LessonProgressFlags>,
  existing: LessonProgressFlags = DEFAULT_FLAGS
): { valid: true } | { valid: false; error: string } {
  const effectiveVoice = patch.voiceCompleted ?? existing.voiceCompleted;
  const effectiveText = patch.textCompleted ?? existing.textCompleted;

  if (patch.textCompleted === true && !effectiveVoice) {
    return { valid: false, error: "Complete Step 1 (Listen) before Step 2 (Read & write)." };
  }
  if (patch.qaCompleted === true && (!effectiveVoice || !effectiveText)) {
    return {
      valid: false,
      error: "Complete Steps 1 and 2 (Listen and Read & write) before Step 3 (Practice).",
    };
  }
  return { valid: true };
}

/**
 * Determine whether a signed-in learner can open `targetDay` directly.
 * Day 1 and onboarding-placed days (`targetDay <= placementDay`) are open;
 * later days require the immediately preceding day's exit check to pass.
 */
export function canAdvanceToDay(params: {
  targetDay: number;
  placementDay: number;
  completedDays: ReadonlySet<number>;
}): boolean {
  if (params.targetDay <= 1) return true;
  if (params.targetDay <= Math.max(1, params.placementDay)) return true;
  return params.completedDays.has(params.targetDay - 1);
}

/**
 * Compute monotonic, consistent stage progress where exitCheckPassed is strictly
 * derived from completing all three daily steps in sequence.
 */
export function normalizeSequentialProgress(
  patch: Partial<LessonProgressFlags>,
  existing: LessonProgressFlags = DEFAULT_FLAGS
): LessonProgressFlags {
  const voiceCompleted = Boolean(patch.voiceCompleted ?? existing.voiceCompleted);
  const textCompleted = voiceCompleted
    ? Boolean(patch.textCompleted ?? existing.textCompleted)
    : false;
  const qaCompleted =
    voiceCompleted && textCompleted ? Boolean(patch.qaCompleted ?? existing.qaCompleted) : false;
  const exitCheckPassed = voiceCompleted && textCompleted && qaCompleted;

  return {
    voiceCompleted,
    textCompleted,
    qaCompleted,
    exitCheckPassed,
  };
}
