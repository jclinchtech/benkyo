import { describe, expect, it } from "vitest";
import { FUNNEL_EVENT_TYPES } from "../lib/funnel";
import { isLeechCard, scheduleFsrsReview } from "../lib/fsrs";
import {
  GUEST_AI_ALLOWANCE_LIMIT,
  GUEST_VOICE_ALLOWANCE_LIMIT,
  hashVisitorId,
  signVisitorId,
  verifySignedVisitorCookieValue,
} from "../lib/guest-allowance";
import { canAccessLearningDay } from "../lib/learning-access";

describe("guest allowance & visitor cookie verification", () => {
  it("verifies signed visitor cookies and rejects tampered values", () => {
    const visitorId = "123e4567-e89b-12d3-a456-426614174000";
    const signed = `${visitorId}.${signVisitorId(visitorId)}`;

    const verified = verifySignedVisitorCookieValue(signed);
    expect(verified).not.toBeNull();
    expect(verified?.visitorId).toBe(visitorId);
    expect(verified?.visitorHash).toBe(hashVisitorId(visitorId));

    expect(verifySignedVisitorCookieValue(`${visitorId}.tampered0000000000000000000000`)).toBeNull();
    expect(verifySignedVisitorCookieValue(`${signed}.extra`)).toBeNull();
    expect(verifySignedVisitorCookieValue(`not-a-uuid.${signVisitorId("not-a-uuid")}`)).toBeNull();
    expect(verifySignedVisitorCookieValue("not-a-signed-cookie")).toBeNull();
    expect(GUEST_AI_ALLOWANCE_LIMIT).toBe(3);
    expect(GUEST_VOICE_ALLOWANCE_LIMIT).toBe(3);
  });

  it("enforces two-day guest curriculum boundaries regardless of launch open access", () => {
    expect(canAccessLearningDay(1, false, false, false)).toBe(true);
    expect(canAccessLearningDay(2, false, false, false)).toBe(true);
    expect(canAccessLearningDay(3, false, false, false)).toBe(false);
    expect(canAccessLearningDay(7, false, true, false)).toBe(false);

    // Signed-in learners get all days regardless of legacy payment settings.
    expect(canAccessLearningDay(3, true, false, false)).toBe(true);
    expect(canAccessLearningDay(7, true, false, false)).toBe(true);
    expect(canAccessLearningDay(7, true, false, true)).toBe(true);
    expect(canAccessLearningDay(7, true, true, true)).toBe(true);
  });
});

describe("funnel events & FSRS edge cases", () => {
  it("defines acquisition and preview funnel event types", () => {
    expect(FUNNEL_EVENT_TYPES).toEqual([
      "guest_lesson_started",
      "preview_signup_completed",
      "direct_signup_completed",
      "unattributed_signup_completed",
      "post_preview_learning_started",
      "returning_signin",
    ]);
  });

  it("transitions FSRS cards cleanly across review and lapse into relearning", () => {
    const now = new Date("2026-12-07T08:00:00.000Z");
    const firstEasy = scheduleFsrsReview(
      {
        stability: 0,
        difficulty: 0,
        scheduledDays: 0,
        learningSteps: 0,
        reps: 0,
        lapses: 0,
        state: "new",
        lastReviewedAt: null,
        dueAt: now,
      },
      4,
      now
    );

    expect(firstEasy.next.state).toBe("review");
    expect(firstEasy.next.reps).toBe(1);
    expect(firstEasy.scheduledDays).toBeGreaterThanOrEqual(1);

    const later = new Date(firstEasy.next.dueAt.getTime() + 24 * 60 * 60 * 1000);
    const lapsed = scheduleFsrsReview(
      {
        stability: firstEasy.next.stability,
        difficulty: firstEasy.next.difficulty,
        scheduledDays: firstEasy.next.scheduledDays,
        learningSteps: firstEasy.next.learningSteps,
        reps: firstEasy.next.reps,
        lapses: firstEasy.next.lapses,
        state: firstEasy.next.state,
        lastReviewedAt: firstEasy.next.lastReviewedAt,
        dueAt: firstEasy.next.dueAt,
      },
      1,
      later
    );

    expect(lapsed.next.state).toBe("relearning");
    expect(lapsed.next.lapses).toBe(1);
    expect(isLeechCard({ lapses: 3, difficulty: 5 })).toBe(true);
    expect(isLeechCard({ lapses: 2, difficulty: 5 })).toBe(false);
    expect(isLeechCard({ lapses: 0, difficulty: 8.5 })).toBe(true);
  });
});
