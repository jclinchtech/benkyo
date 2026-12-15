import Link from "next/link";
import { CheckCircle2, Lock, Unlock } from "lucide-react";
import {
  getModulesAndFreeLessons,
  getUserLessonProgressList,
} from "@/db/queries";
import { getActiveUserSession } from "@/lib/auth/session";
import { MODULE_ONE_DAYS, MODULE_SUMMARIES } from "@/lib/curriculum/sample-lessons";
import { buildPageMetadata } from "@/lib/seo/site";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "60-Day Japanese Study Path (12 Modules)",
  description:
    "Browse BENKYO Shimatsu's 12 sequential Japanese beginner modules across Days 1-60. Start Days 1 and 2 as a free guest with zero sign-up.",
  path: "/learn",
});

export default async function LearnPathPage() {
  const session = await getActiveUserSession();

  let modulesList: Array<{
    moduleNumber: number;
    title: string;
    theme: string;
    startDay: number;
    endDay: number;
  }> = MODULE_SUMMARIES.map((m) => {
    const [startStr, endStr] = m.days.split("-");
    return {
      moduleNumber: m.moduleNumber,
      title: m.title,
      theme: m.outcome,
      startDay: Number(startStr),
      endDay: Number(endStr),
    };
  });

  let freeLessonsList = MODULE_ONE_DAYS.map((d) => ({
    dayNumber: d.dayNumber,
    title: d.title,
    objectivesJson: [d.objective],
    isCheckpoint: d.isCheckpoint,
    estimatedMinutes: d.estimatedMinutes,
  }));

  if (process.env.DATABASE_URL) {
    try {
      const live = await getModulesAndFreeLessons();
      if (live.modules.length > 0) modulesList = live.modules;
      if (live.freeLessons.length > 0) freeLessonsList = live.freeLessons;
    } catch {
      // Fallback to static preview if DB connection is temporarily unavailable
    }
  }

  const activeSession = session?.accountStatus === "active" ? session : null;
  const progressList = activeSession ? await getUserLessonProgressList(activeSession.userId) : [];
  const passedDays = new Set(progressList.filter((p) => p.exitCheckPassed).map((p) => p.dayNumber));
  const fullOpen = Boolean(activeSession);

  const maxModuleNumber = modulesList.reduce((acc, m) => Math.max(acc, m.moduleNumber), 12);
  const maxDayNumber = modulesList.reduce((acc, m) => Math.max(acc, m.endDay), 60);

  return (
    <div className="space-y-8">
      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold text-[var(--text)]">{maxDayNumber}-Day Learning Path</h1>
          <span
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-semibold ${
              fullOpen
                ? "bg-[var(--success)]/10 text-[var(--success)]"
                : "bg-[var(--surface-muted)] text-[var(--primary)]"
            }`}
          >
            {!session ? (
              <span>First two lessons available as a guest</span>
            ) : fullOpen ? (
              <>
                <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Free access to all lessons</span>
              </>
            ) : (
              <span>Account unavailable</span>
            )}
          </span>
        </div>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {!session
            ? "Try Days 1 and 2, then create a free account to continue learning."
            : fullOpen
            ? `All ${modulesList.length} modules (Days 1-${maxDayNumber}) are currently open so you can study the entire Japanese progression seamlessly.`
            : "Sign in with an active account to continue learning."}
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[var(--text)]">
          Module 1: First Contact (Days 1-6)
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {freeLessonsList.map((day) => {
            const passed = passedDays.has(day.dayNumber);
            const guestLocked = !session && day.dayNumber > 2;
            return (
              <Link
                key={day.dayNumber}
                href={`/learn/${day.dayNumber}`}
                className="block rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--primary)]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--primary)]">
                    Day {day.dayNumber} ({day.estimatedMinutes} min)
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--success)]">
                    {guestLocked ? <Lock className="h-3.5 w-3.5" aria-hidden="true" /> : <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                    {guestLocked ? "Sign up to continue" : passed ? "Completed" : "Open"}
                  </span>
                </div>
                <h3 className="mt-2 text-sm font-bold text-[var(--text)]">{day.title}</h3>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {day.objectivesJson[0] ?? ""}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[var(--text)]">
          Modules 2-{maxModuleNumber} (Days 7-{maxDayNumber})
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {modulesList
            .filter((m) => m.moduleNumber > 1)
            .map((mod) => (
              <Link
                key={mod.moduleNumber}
                href={fullOpen ? `/learn/${mod.startDay}` : "/auth?mode=signup"}
                className="block rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[var(--primary)]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--primary)]">
                    Module {mod.moduleNumber} (Days {mod.startDay}-{mod.endDay})
                  </span>
                  {fullOpen ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--success)]">
                      <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                      Open
                    </span>
                  ) : (
                    <Lock className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                  )}
                </div>
                <h3 className="mt-2 text-sm font-bold text-[var(--text)]">{mod.title}</h3>
                <p className="mt-1 text-xs text-[var(--text-muted)]">{mod.theme}</p>
              </Link>
            ))}
        </div>
      </section>
    </div>
  );
}
