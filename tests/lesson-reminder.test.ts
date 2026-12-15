import { describe, expect, it } from "vitest";
import {
  buildDailyReminderPayload,
  computeDelayUntilNextReminderMs,
  DEFAULT_REMINDER_SETTINGS,
  DEFAULT_REMINDER_TIME,
  formatReminderTimeLabel,
  getLocalDateKey,
  parseReminderTime,
  shouldTriggerDailyReminder,
} from "@/lib/notifications/lesson-reminder";

describe("Daily lesson browser reminder scheduler", () => {
  it("defaults reminder time to 10:00 AM and formats times cleanly", () => {
    expect(DEFAULT_REMINDER_TIME).toBe("10:00");
    expect(DEFAULT_REMINDER_SETTINGS.time).toBe("10:00");
    expect(parseReminderTime("10:00")).toEqual({ hour: 10, minute: 0 });
    expect(formatReminderTimeLabel("10:00")).toBe("10:00 AM");
    expect(formatReminderTimeLabel("18:30")).toBe("6:30 PM");
    expect(formatReminderTimeLabel("00:15")).toBe("12:15 AM");
  });

  it("triggers once at or after the scheduled time when enabled and permission is granted", () => {
    const wednesday959 = new Date(2026, 11, 16, 9, 59, 0);
    const wednesday1000 = new Date(2026, 11, 16, 10, 0, 0);
    const todayKey = getLocalDateKey(wednesday1000);

    const enabledSettings = {
      ...DEFAULT_REMINDER_SETTINGS,
      enabled: true,
      time: "10:00",
    };

    expect(
      shouldTriggerDailyReminder({
        settings: enabledSettings,
        permission: "granted",
        now: wednesday959,
      })
    ).toEqual({ shouldFire: false, reason: "before_scheduled_time" });

    expect(
      shouldTriggerDailyReminder({
        settings: enabledSettings,
        permission: "granted",
        now: wednesday1000,
      })
    ).toEqual({ shouldFire: true, reason: "due" });

    expect(
      shouldTriggerDailyReminder({
        settings: { ...enabledSettings, lastNotifiedDate: todayKey },
        permission: "granted",
        now: wednesday1000,
      })
    ).toEqual({ shouldFire: false, reason: "already_notified_today" });
  });

  it("respects permission denial, completed-today skip, and quiet weekends", () => {
    const wednesday1015 = new Date(2026, 11, 16, 10, 15, 0);
    const sunday1015 = new Date(2026, 11, 20, 10, 15, 0);
    const enabledSettings = {
      ...DEFAULT_REMINDER_SETTINGS,
      enabled: true,
      time: "10:00",
    };

    expect(
      shouldTriggerDailyReminder({
        settings: enabledSettings,
        permission: "denied",
        now: wednesday1015,
      })
    ).toEqual({ shouldFire: false, reason: "permission_not_granted" });

    expect(
      shouldTriggerDailyReminder({
        settings: {
          ...enabledSettings,
          onlyWhenIncomplete: true,
          completedTodayDate: getLocalDateKey(wednesday1015),
        },
        permission: "granted",
        now: wednesday1015,
      })
    ).toEqual({ shouldFire: false, reason: "already_completed_today" });

    expect(
      shouldTriggerDailyReminder({
        settings: { ...enabledSettings, quietWeekends: true },
        permission: "granted",
        now: sunday1015,
      })
    ).toEqual({ shouldFire: false, reason: "quiet_weekend" });
  });

  it("computes delay until next reminder and builds lesson target payloads cleanly", () => {
    const at930 = new Date(2026, 11, 16, 9, 30, 0);
    expect(computeDelayUntilNextReminderMs("10:00", at930)).toBe(30 * 60 * 1000);

    const at1030 = new Date(2026, 11, 16, 10, 30, 0);
    expect(computeDelayUntilNextReminderMs("10:00", at1030)).toBe(23.5 * 60 * 60 * 1000);

    const payload = buildDailyReminderPayload(4, at930);
    expect(payload.title).toContain("Day 4");
    expect(payload.url).toBe("/learn/4");
    expect(payload.tag).toBe("benkyo-daily-lesson-2026-12-16");
  });
});
