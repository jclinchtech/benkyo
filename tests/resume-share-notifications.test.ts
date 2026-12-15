import { describe, expect, it } from "vitest";
import { pickResumeDayFromProgress } from "@/lib/curriculum/resume";
import { buildDailyReminderPayload } from "@/lib/notifications/lesson-reminder";
import {
  buildProgressShareText,
  buildReviewCardShareText,
  buildSocialShareTargets,
  DEFAULT_SHARE_PROMPT_SETTINGS,
  shouldShowSharePrompt,
} from "@/lib/share/progress-share";

describe("Resume destination, active-day notifications, and progress sharing", () => {
  it("resumes on the exact unfinished or next uncompleted day instead of resetting to Day 1", () => {
    const publishedLessons = [
      { dayNumber: 1, title: "Greetings" },
      { dayNumber: 2, title: "Self-Introduction" },
      { dayNumber: 3, title: "People & Objects" },
      { dayNumber: 4, title: "Places & Directions" },
    ];

    const midLesson = pickResumeDayFromProgress({
      placementDay: 1,
      publishedLessons,
      progressRows: [
        {
          dayNumber: 1,
          status: "completed",
          voiceCompleted: true,
          textCompleted: true,
          qaCompleted: true,
          exitCheckPassed: true,
        },
        {
          dayNumber: 2,
          status: "in_progress",
          voiceCompleted: true,
          textCompleted: false,
          qaCompleted: false,
          exitCheckPassed: false,
        },
      ],
    });
    expect(midLesson).toEqual({
      dayNumber: 2,
      title: "Self-Introduction",
      completedCount: 1,
    });

    const nextAfterPassed = pickResumeDayFromProgress({
      placementDay: 1,
      publishedLessons,
      progressRows: [
        {
          dayNumber: 1,
          status: "completed",
          voiceCompleted: true,
          textCompleted: true,
          qaCompleted: true,
          exitCheckPassed: true,
        },
        {
          dayNumber: 2,
          status: "completed",
          voiceCompleted: true,
          textCompleted: true,
          qaCompleted: true,
          exitCheckPassed: true,
        },
      ],
    });
    expect(nextAfterPassed).toEqual({
      dayNumber: 3,
      title: "People & Objects",
      completedCount: 2,
    });
  });

  it("includes the specific lesson day and title in daily browser notifications", () => {
    const payload = buildDailyReminderPayload(
      4,
      new Date(2026, 11, 15, 10, 0, 0),
      "Places & Directions"
    );
    expect(payload.title).toBe("Day 4: Places & Directions");
    expect(payload.body).toContain("Day 4 (Places & Directions)");
    expect(payload.url).toBe("/learn/4");
  });

  it("evaluates share prompt visibility for Share Now, Share Later snooze, and Never Share", () => {
    const now = new Date("2026-12-15T12:00:00.000Z");
    expect(shouldShowSharePrompt(DEFAULT_SHARE_PROMPT_SETTINGS, "lesson:day-3", now)).toBe(true);

    expect(
      shouldShowSharePrompt(
        { preference: "never", snoozedUntil: null, lastPromptedKey: null },
        "lesson:day-3",
        now
      )
    ).toBe(false);

    expect(
      shouldShowSharePrompt(
        {
          preference: "ask",
          snoozedUntil: "2026-12-16T12:00:00.000Z",
          lastPromptedKey: "lesson:day-2",
        },
        "lesson:day-3",
        now
      )
    ).toBe(false);

    const progressShare = buildProgressShareText({
      completedCount: 5,
      currentDay: 6,
      lessonTitle: "Checkpoint Dialogue",
      reviewCardCount: 18,
    });
    expect(progressShare.text).toContain("5 of 60 beginner Japanese days");
    expect(progressShare.text).toContain("Day 6 - Checkpoint Dialogue");

    const cardShare = buildReviewCardShareText({
      frontJapanese: "はじめまして",
      frontRomaji: "hajimemashite",
      backEnglish: "Nice to meet you",
    });
    expect(cardShare.text).toContain("はじめまして");
    expect(cardShare.text).toContain("Nice to meet you");

    const targets = buildSocialShareTargets(cardShare);
    const ids = targets.map((t) => t.id);
    expect(ids).toEqual([
      "tiktok",
      "instagram",
      "whatsapp",
      "x",
      "facebook",
      "linkedin",
      "telegram",
    ]);
    expect(targets.find((t) => t.id === "tiktok")?.url).toContain("tiktok.com");
    expect(targets.find((t) => t.id === "whatsapp")?.url).toContain(
      encodeURIComponent(cardShare.text)
    );
  });
});
