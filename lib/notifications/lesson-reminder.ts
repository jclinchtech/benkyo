import { z } from "zod";

export const DEFAULT_REMINDER_TIME = "10:00";
export const REMINDER_SETTINGS_STORAGE_KEY = "benkyo:lesson-reminder-v1";
export const REMINDER_CHANGED_EVENT = "benkyo-reminder-settings-changed";

export const lessonReminderSettingsSchema = z.object({
  enabled: z.boolean().default(false),
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Use 24-hour HH:mm format")
    .default(DEFAULT_REMINDER_TIME),
  onlyWhenIncomplete: z.boolean().default(true),
  quietWeekends: z.boolean().default(false),
  preferredDay: z.number().int().min(1).max(365).optional(),
  preferredLessonTitle: z.string().max(160).optional(),
  lastNotifiedDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .default(null),
  completedTodayDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .default(null),
});

export type LessonReminderSettings = z.infer<typeof lessonReminderSettingsSchema>;

export const DEFAULT_REMINDER_SETTINGS: LessonReminderSettings = {
  enabled: false,
  time: DEFAULT_REMINDER_TIME,
  onlyWhenIncomplete: true,
  quietWeekends: false,
  preferredDay: undefined,
  preferredLessonTitle: undefined,
  lastNotifiedDate: null,
  completedTodayDate: null,
};

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseReminderTime(time: string): { hour: number; minute: number } {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time.trim());
  if (!match?.[1] || !match[2]) return { hour: 10, minute: 0 };
  return {
    hour: Number.parseInt(match[1], 10),
    minute: Number.parseInt(match[2], 10),
  };
}

export function formatReminderTimeLabel(time: string): string {
  const { hour, minute } = parseReminderTime(time);
  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:${String(minute).padStart(2, "0")} ${period}`;
}

export function computeDelayUntilNextReminderMs(time: string, now: Date = new Date()): number {
  const { hour, minute } = parseReminderTime(time);
  const target = new Date(now);
  target.setHours(hour, minute, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  return Math.max(1000, target.getTime() - now.getTime());
}

export function shouldTriggerDailyReminder(input: {
  settings: LessonReminderSettings;
  permission: NotificationPermission | "unsupported";
  now?: Date;
}): {
  shouldFire: boolean;
  reason:
    | "disabled"
    | "permission_not_granted"
    | "quiet_weekend"
    | "already_completed_today"
    | "already_notified_today"
    | "before_scheduled_time"
    | "due";
} {
  const now = input.now ?? new Date();
  if (!input.settings.enabled) {
    return { shouldFire: false, reason: "disabled" };
  }
  if (input.permission !== "granted") {
    return { shouldFire: false, reason: "permission_not_granted" };
  }

  const dayOfWeek = now.getDay();
  if (input.settings.quietWeekends && (dayOfWeek === 0 || dayOfWeek === 6)) {
    return { shouldFire: false, reason: "quiet_weekend" };
  }

  const todayKey = getLocalDateKey(now);
  if (input.settings.onlyWhenIncomplete && input.settings.completedTodayDate === todayKey) {
    return { shouldFire: false, reason: "already_completed_today" };
  }
  if (input.settings.lastNotifiedDate === todayKey) {
    return { shouldFire: false, reason: "already_notified_today" };
  }

  const { hour, minute } = parseReminderTime(input.settings.time);
  const currentTotalMinutes = now.getHours() * 60 + now.getMinutes();
  const targetTotalMinutes = hour * 60 + minute;
  if (currentTotalMinutes < targetTotalMinutes) {
    return { shouldFire: false, reason: "before_scheduled_time" };
  }

  return { shouldFire: true, reason: "due" };
}

export function buildDailyReminderPayload(
  preferredDay?: number,
  now: Date = new Date(),
  preferredLessonTitle?: string
): {
  title: string;
  body: string;
  tag: string;
  url: string;
  icon: string;
  badge: string;
} {
  const todayKey = getLocalDateKey(now);
  const validDay =
    typeof preferredDay === "number" && Number.isInteger(preferredDay) && preferredDay >= 1
      ? preferredDay
      : null;
  const cleanTitle = preferredLessonTitle?.trim();

  return {
    title: validDay
      ? cleanTitle
        ? `Day ${validDay}: ${cleanTitle}`
        : `Day ${validDay} Japanese lesson is ready`
      : "Time for today's Japanese lesson",
    body: validDay
      ? `Spend 15 focused minutes with BENKYO Shimatsu and Guren on Day ${validDay}${
          cleanTitle ? ` (${cleanTitle})` : ""
        }.`
      : "Take 15 focused minutes with BENKYO Shimatsu and Guren to complete today's 3 daily steps.",
    tag: `benkyo-daily-lesson-${todayKey}`,
    url: validDay ? `/learn/${validDay}` : "/learn",
    icon: "/images/benkyo-sun-mark.png",
    badge: "/images/benkyo-sun-mark.png",
  };
}

let cachedRawSnapshot: string | null = null;
let cachedParsedSnapshot: LessonReminderSettings = DEFAULT_REMINDER_SETTINGS;

export function readLessonReminderSettings(): LessonReminderSettings {
  if (typeof window === "undefined") {
    return DEFAULT_REMINDER_SETTINGS;
  }
  try {
    const raw = window.localStorage.getItem(REMINDER_SETTINGS_STORAGE_KEY);
    if (!raw) {
      cachedRawSnapshot = null;
      cachedParsedSnapshot = DEFAULT_REMINDER_SETTINGS;
      return DEFAULT_REMINDER_SETTINGS;
    }
    if (raw === cachedRawSnapshot) {
      return cachedParsedSnapshot;
    }
    const parsed = lessonReminderSettingsSchema.safeParse(JSON.parse(raw));
    cachedRawSnapshot = raw;
    cachedParsedSnapshot = parsed.success ? parsed.data : DEFAULT_REMINDER_SETTINGS;
    return cachedParsedSnapshot;
  } catch {
    return DEFAULT_REMINDER_SETTINGS;
  }
}

export function writeLessonReminderSettings(
  next: Partial<LessonReminderSettings>
): LessonReminderSettings {
  const current = readLessonReminderSettings();
  const merged = lessonReminderSettingsSchema.parse({ ...current, ...next });
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(REMINDER_SETTINGS_STORAGE_KEY, JSON.stringify(merged));
      window.dispatchEvent(new CustomEvent(REMINDER_CHANGED_EVENT, { detail: merged }));
    } catch {
      // Ignore storage quota errors in restricted browsing modes
    }
  }
  return merged;
}

export function markLessonCompletedToday(
  dayNumber: number,
  completedAt: Date = new Date(),
  nextLessonTitle?: string
): void {
  const current = readLessonReminderSettings();
  const todayKey = getLocalDateKey(completedAt);
  const nextPreferred = Math.min(365, Math.max(1, dayNumber + 1));
  if (
    current.completedTodayDate === todayKey &&
    current.preferredDay === nextPreferred &&
    (!nextLessonTitle || current.preferredLessonTitle === nextLessonTitle)
  ) {
    return;
  }
  writeLessonReminderSettings({
    completedTodayDate: todayKey,
    preferredDay: nextPreferred,
    preferredLessonTitle:
      nextLessonTitle ??
      (current.preferredDay === nextPreferred ? current.preferredLessonTitle : undefined),
  });
}

export function updateReminderTargetDay(dayNumber: number, lessonTitle?: string): void {
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 365) return;
  const current = readLessonReminderSettings();
  const nextTitle = lessonTitle?.trim() || undefined;
  if (
    current.preferredDay === dayNumber &&
    (!nextTitle || current.preferredLessonTitle === nextTitle)
  ) {
    return;
  }
  writeLessonReminderSettings({
    preferredDay: dayNumber,
    preferredLessonTitle: nextTitle,
  });
}

export function syncSignedInResumeLesson(dayNumber: number, lessonTitle?: string): void {
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 365) return;
  const current = readLessonReminderSettings();
  const cleanTitle = lessonTitle?.trim() || undefined;
  if (current.preferredDay === dayNumber && current.preferredLessonTitle === cleanTitle) {
    return;
  }
  writeLessonReminderSettings({
    preferredDay: dayNumber,
    preferredLessonTitle: cleanTitle,
  });
}
