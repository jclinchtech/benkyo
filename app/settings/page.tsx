import Link from "next/link";
import { ArrowRight, Compass, LayoutDashboard, UserCheck } from "lucide-react";
import { NotificationSettingsClient } from "@/components/NotificationSettingsClient";
import { resolveUserResumeLesson } from "@/db/queries";
import { getActiveUserSession } from "@/lib/auth/session";
import { getDayPreview } from "@/lib/curriculum/sample-lessons";
import { buildPageMetadata } from "@/lib/seo/site";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "Settings & Daily Lesson Notifications",
  description:
    "Manage your daily 10:00 AM browser study reminder and share preferences on BENKYO Shimatsu.",
  path: "/settings",
  noIndex: true,
});

export default async function SettingsPage() {
  const session = await getActiveUserSession();
  let initialDay = session?.placementDay ?? 1;
  let initialLessonTitle =
    getDayPreview(initialDay)?.title ?? "Greetings and First Encounters";

  if (session?.accountStatus === "active") {
    try {
      const resume = await resolveUserResumeLesson(session.userId, session.placementDay ?? 1);
      initialDay = resume.dayNumber;
      initialLessonTitle = resume.title;
    } catch {
      // Keep placementDay preview fallback cleanly
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 py-2">
      <section className="rounded-2xl p-6 sm:p-8 washi-card">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary)]/10 px-3 py-1 text-xs font-semibold text-[var(--primary)]">
          Settings
        </span>
        <h1 className="mt-3 font-serif text-3xl font-bold text-[var(--text)]">
          Manage your study workspace
        </h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Configure daily browser reminders to keep your Japanese study habit consistent, or manage
          progress sharing preferences.
        </p>
      </section>

      <NotificationSettingsClient
        initialDay={initialDay}
        initialLessonTitle={initialLessonTitle}
        isSignedIn={Boolean(session?.accountStatus === "active")}
      />

      <section className="grid gap-4 md:grid-cols-3">
        <Link href="/onboarding" className="rounded-xl p-5 washi-card washi-interactive">
          <Compass className="h-5 w-5 text-[var(--primary)]" aria-hidden="true" />
          <h2 className="mt-3 font-serif text-base font-bold text-[var(--text)]">
            Study Pace &amp; Goals
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Update your daily study minute target and focus areas.
          </p>
        </Link>

        <Link href="/dashboard" className="rounded-xl p-5 washi-card washi-interactive">
          <LayoutDashboard className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="mt-3 font-serif text-base font-bold text-[var(--text)]">
            Learner Dashboard
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Check due review cards, progress, and Guren&apos;s daily brief.
          </p>
        </Link>

        <Link href="/auth" className="rounded-xl p-5 washi-card washi-interactive">
          <UserCheck className="h-5 w-5 text-[var(--success)]" aria-hidden="true" />
          <h2 className="mt-3 font-serif text-base font-bold text-[var(--text)]">
            {session ? "Account Status" : "Sign In or Register"}
          </h2>
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
            <span>{session ? `Signed in as ${session.name}` : "Unlock all 60 days free"}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </p>
        </Link>
      </section>
    </div>
  );
}
