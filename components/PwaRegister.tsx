"use client";

import { useEffect } from "react";
import { LessonReminderScheduler } from "@/components/LessonReminderScheduler";

interface PwaRegisterProps {
  activeLesson?: { dayNumber: number; title: string } | null;
}

/** Registers the BENKYO Shimatsu PWA Service Worker cleanly and schedules daily reminders. */
export function PwaRegister({ activeLesson = null }: PwaRegisterProps) {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Non-fatal in private browsing or localhost HTTP environments.
    });
  }, []);

  return <LessonReminderScheduler activeLesson={activeLesson} />;
}
