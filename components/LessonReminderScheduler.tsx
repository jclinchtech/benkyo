"use client";

import { useEffect } from "react";
import {
  buildDailyReminderPayload,
  computeDelayUntilNextReminderMs,
  getLocalDateKey,
  readLessonReminderSettings,
  REMINDER_CHANGED_EVENT,
  shouldTriggerDailyReminder,
  syncSignedInResumeLesson,
  writeLessonReminderSettings,
} from "@/lib/notifications/lesson-reminder";

export async function dispatchBrowserReminderNotification(payload: {
  title: string;
  body: string;
  tag: string;
  url: string;
  icon: string;
  badge: string;
}): Promise<boolean> {
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return false;
  }
  if (Notification.permission !== "granted") {
    return false;
  }

  if ("serviceWorker" in navigator) {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration && typeof registration.showNotification === "function") {
        await registration.showNotification(payload.title, {
          body: payload.body,
          icon: payload.icon,
          badge: payload.badge,
          tag: payload.tag,
          data: { url: payload.url },
        });
        return true;
      }
    } catch {
      // Fall back to direct Notification constructor if SW showNotification is blocked
    }
  }

  try {
    const notification = new Notification(payload.title, {
      body: payload.body,
      icon: payload.icon,
      tag: payload.tag,
    });
    notification.onclick = () => {
      window.focus();
      window.location.assign(payload.url);
      notification.close();
    };
    return true;
  } catch {
    return false;
  }
}

/**
 * Background scheduler rendered once via PwaRegister. Checks on mount, on tab visibility/focus,
 * and via an exact timer + 60s safety heartbeat to trigger the user's daily lesson reminder.
 */
export function LessonReminderScheduler({
  activeLesson = null,
}: {
  activeLesson?: { dayNumber: number; title: string } | null;
}) {
  useEffect(() => {
    if (activeLesson && activeLesson.dayNumber >= 1) {
      syncSignedInResumeLesson(activeLesson.dayNumber, activeLesson.title);
    }
  }, [activeLesson]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof Notification === "undefined") return;

    let timerId: ReturnType<typeof setTimeout> | null = null;
    let intervalId: ReturnType<typeof setInterval> | null = null;
    let inFlight = false;

    async function checkAndNotify(): Promise<void> {
      if (inFlight) return;
      inFlight = true;
      try {
        const settings = readLessonReminderSettings();
        const decision = shouldTriggerDailyReminder({
          settings,
          permission: Notification.permission,
        });
        if (!decision.shouldFire) return;

        const todayKey = getLocalDateKey();
        writeLessonReminderSettings({ lastNotifiedDate: todayKey });
        const payload = buildDailyReminderPayload(
          activeLesson?.dayNumber ?? settings.preferredDay,
          new Date(),
          activeLesson?.title ?? settings.preferredLessonTitle
        );
        await dispatchBrowserReminderNotification(payload);
      } finally {
        inFlight = false;
      }
    }

    function scheduleExactTimer(): void {
      if (timerId) clearTimeout(timerId);
      const settings = readLessonReminderSettings();
      if (!settings.enabled || Notification.permission !== "granted") return;

      const delayMs = computeDelayUntilNextReminderMs(settings.time);
      // Clamp timeout to <= 12 hours to avoid 32-bit timer overflows or missed sleep wakeups
      const clampedDelay = Math.min(delayMs, 12 * 60 * 60 * 1000);
      timerId = setTimeout(() => {
        void checkAndNotify();
        scheduleExactTimer();
      }, clampedDelay);
    }

    function handleRefresh(): void {
      void checkAndNotify();
      scheduleExactTimer();
    }

    handleRefresh();
    intervalId = setInterval(() => {
      void checkAndNotify();
    }, 60 * 1000);

    window.addEventListener("focus", handleRefresh);
    window.addEventListener("storage", handleRefresh);
    window.addEventListener(REMINDER_CHANGED_EVENT, handleRefresh);
    document.addEventListener("visibilitychange", handleRefresh);

    return () => {
      if (timerId) clearTimeout(timerId);
      if (intervalId) clearInterval(intervalId);
      window.removeEventListener("focus", handleRefresh);
      window.removeEventListener("storage", handleRefresh);
      window.removeEventListener(REMINDER_CHANGED_EVENT, handleRefresh);
      document.removeEventListener("visibilitychange", handleRefresh);
    };
  }, [activeLesson?.dayNumber, activeLesson?.title]);

  return null;
}
