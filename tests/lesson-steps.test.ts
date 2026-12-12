import { describe, expect, it } from "vitest";
import {
  canAdvanceToDay,
  getResumeStep,
  isStepUnlocked,
  normalizeSequentialProgress,
  validateSequentialOrder,
} from "../lib/curriculum/lesson-steps";

describe("sequential daily lesson step progression", () => {
  it("keeps Step 2 and Step 3 locked until prior steps complete", () => {
    const start = {
      voiceCompleted: false,
      textCompleted: false,
      qaCompleted: false,
      exitCheckPassed: false,
    };
    expect(isStepUnlocked("voice", start)).toBe(true);
    expect(isStepUnlocked("text", start)).toBe(false);
    expect(isStepUnlocked("qa", start)).toBe(false);
    expect(getResumeStep(start)).toBe("voice");

    const afterListen = normalizeSequentialProgress({ voiceCompleted: true }, start);
    expect(isStepUnlocked("text", afterListen)).toBe(true);
    expect(isStepUnlocked("qa", afterListen)).toBe(false);
    expect(getResumeStep(afterListen)).toBe("text");

    const afterText = normalizeSequentialProgress({ textCompleted: true }, afterListen);
    expect(isStepUnlocked("qa", afterText)).toBe(true);
    expect(getResumeStep(afterText)).toBe("qa");
    expect(afterText.exitCheckPassed).toBe(false);

    const finished = normalizeSequentialProgress({ qaCompleted: true }, afterText);
    expect(finished.exitCheckPassed).toBe(true);
    expect(getResumeStep(finished)).toBe("qa");
  });

  it("rejects out-of-order stage flags and derives exitCheckPassed strictly", () => {
    const empty = {
      voiceCompleted: false,
      textCompleted: false,
      qaCompleted: false,
      exitCheckPassed: false,
    };

    const jumpToText = validateSequentialOrder({ textCompleted: true }, empty);
    expect(jumpToText.valid).toBe(false);

    const jumpToQa = validateSequentialOrder({ voiceCompleted: true, qaCompleted: true }, empty);
    expect(jumpToQa.valid).toBe(false);

    const normalized = normalizeSequentialProgress(
      { textCompleted: true, qaCompleted: true, exitCheckPassed: true },
      empty
    );
    expect(normalized).toEqual(empty);
  });

  it("blocks advancing to Day N+1 until Day N completes unless placed ahead via onboarding", () => {
    const noneCompleted = new Set<number>();
    expect(canAdvanceToDay({ targetDay: 1, placementDay: 1, completedDays: noneCompleted })).toBe(
      true
    );
    expect(canAdvanceToDay({ targetDay: 2, placementDay: 1, completedDays: noneCompleted })).toBe(
      false
    );
    expect(
      canAdvanceToDay({ targetDay: 2, placementDay: 1, completedDays: new Set([1]) })
    ).toBe(true);
    expect(canAdvanceToDay({ targetDay: 7, placementDay: 7, completedDays: noneCompleted })).toBe(
      true
    );
    expect(canAdvanceToDay({ targetDay: 8, placementDay: 7, completedDays: noneCompleted })).toBe(
      false
    );
  });
});
