import { describe, expect, it } from "vitest";
import { formatFsrsIntervalLabel, isLeechCard, scheduleFsrsReview, toTsFsrsCard } from "@/lib/fsrs";

describe("lib/fsrs (ts-fsrs v6)", () => {
  it("schedules new card intervals strictly through ts-fsrs", () => {
    const now = new Date("2026-12-01T09:00:00Z");
    const newCard = {
      stability: 0,
      difficulty: 0,
      reps: 0,
      lapses: 0,
      state: "new" as const,
      lastReviewedAt: null,
      dueAt: now,
    };

    const good = scheduleFsrsReview(newCard, 3, now);
    expect(good.next.reps).toBe(1);
    expect(good.next.state).toBe("learning");
    expect(good.next.schedulerVersion).toBe("ts-fsrs-v6");
    expect(good.next.dueAt.getTime()).toBeGreaterThan(now.getTime());

    const easy = scheduleFsrsReview(newCard, 4, now);
    expect(easy.next.state).toBe("review");
    expect(easy.scheduledDays).toBeGreaterThanOrEqual(1);
    expect(easy.next.stability).toBeGreaterThan(good.next.stability);
  });

  it("preserves existing review card due dates and transitions safely without losing lapses", () => {
    const reviewedAt = new Date("2026-12-01T00:00:00Z");
    const reviewTime = new Date("2026-12-05T00:00:00Z");
    const legacyReviewCard = {
      stability: 4,
      difficulty: 5.5,
      reps: 2,
      lapses: 1,
      state: "review" as const,
      lastReviewedAt: reviewedAt,
      dueAt: reviewTime,
    };

    const adapted = toTsFsrsCard(legacyReviewCard, reviewTime);
    expect(adapted.reps).toBe(2);
    expect(adapted.lapses).toBe(1);
    expect(adapted.due.toISOString()).toBe(reviewTime.toISOString());

    const again = scheduleFsrsReview(legacyReviewCard, 1, reviewTime);
    expect(again.next.lapses).toBe(2);
    expect(again.next.state).toBe("relearning");
  });

  it("identifies leech cards and formats sub-day vs multi-day intervals cleanly", () => {
    expect(isLeechCard({ lapses: 3, difficulty: 5 })).toBe(true);
    expect(isLeechCard({ lapses: 0, difficulty: 8.6 })).toBe(true);
    expect(isLeechCard({ lapses: 1, difficulty: 6 })).toBe(false);

    expect(formatFsrsIntervalLabel(0, 10)).toBe("10m");
    expect(formatFsrsIntervalLabel(0, 120)).toBe("2h");
    expect(formatFsrsIntervalLabel(4, 5760)).toBe("4d");
  });
});
