import { z } from "zod";
import { normalizeSequentialProgress } from "@/lib/curriculum/lesson-steps";

const guestProgressSchema = z.object({
  voiceCompleted: z.boolean(),
  textCompleted: z.boolean(),
  qaCompleted: z.boolean(),
  exitCheckPassed: z.boolean(),
});

export type GuestProgress = z.infer<typeof guestProgressSchema>;
const keyForDay = (day: number) => `benkyo:guest-progress:${day}`;

/** Keep only the two preview lessons on this browser, without audio or answers. */
export function readGuestProgress(day: number): GuestProgress | null {
  if (typeof window === "undefined" || day < 1 || day > 2) return null;
  try {
    const raw = window.localStorage.getItem(keyForDay(day));
    if (!raw) return null;
    const parsed = guestProgressSchema.safeParse(JSON.parse(raw) as unknown);
    return parsed.success ? normalizeSequentialProgress(parsed.data) : null;
  } catch {
    return null;
  }
}

/** Browser storage can be unavailable; the lesson remains usable in memory. */
export function saveGuestProgress(day: number, progress: GuestProgress): boolean {
  if (typeof window === "undefined" || day < 1 || day > 2) return false;
  try {
    const normalized = normalizeSequentialProgress(progress);
    window.localStorage.setItem(keyForDay(day), JSON.stringify(normalized));
    window.localStorage.setItem("benkyo:guest-last-day", String(day));
    return true;
  } catch {
    return false;
  }
}

/** Move self-reported activity after authentication without claiming mastery. */
export async function transferGuestProgress(): Promise<{ ok: boolean; lastDay: number | null }> {
  if (typeof window === "undefined") return { ok: true, lastDay: null };
  let lastDay: number | null = null;
  try {
    const storedDay = Number(window.localStorage.getItem("benkyo:guest-last-day"));
    if (storedDay === 1 || storedDay === 2) lastDay = storedDay;
    for (const day of [1, 2]) {
      const progress = readGuestProgress(day);
      if (!progress) continue;
      const response = await fetch("/api/lessons/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dayNumber: day,
          ...(progress.voiceCompleted ? { voiceCompleted: true } : {}),
          ...(progress.textCompleted ? { textCompleted: true } : {}),
          ...(progress.qaCompleted ? { qaCompleted: true } : {}),
        }),
      });
      if (!response.ok) return { ok: false, lastDay };
      window.localStorage.removeItem(keyForDay(day));
    }
    return { ok: true, lastDay };
  } catch {
    return { ok: false, lastDay };
  }
}
