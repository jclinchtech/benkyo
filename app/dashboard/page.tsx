import Link from "next/link";
import { eq } from "drizzle-orm";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  CreditCard,
  Grid3X3,
  Lock,
  Repeat,
  Unlock,
} from "lucide-react";
import { getDb, schema } from "@/db";
import { GurenEmblem } from "@/components/GurenEmblem";
import { ShareProgressButton } from "@/components/ShareProgressModal";
import {
  getBillingPolicy,
  getReviewQueueForSession,
  getUserLessonProgressList,
  resolveUserResumeLesson,
} from "@/db/queries";
import { buildDashboardPacingNudge } from "@/lib/ai/guren-coach";
import { getActiveUserSession } from "@/lib/auth/session";
import { canAccessLearningDay } from "@/lib/learning-access";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [session, policy] = await Promise.all([getActiveUserSession(), getBillingPolicy()]);

  if (session && session.accountStatus !== "active") {
    return (
      <section className="mx-auto max-w-xl rounded-2xl p-6 washi-card">
        <h1 className="font-serif text-2xl font-bold text-[var(--text)]">Account Inactive</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Your account status is currently <strong>{session.accountStatus}</strong>. Contact support
          to reactivate access before viewing your learner dashboard.
        </p>
      </section>
    );
  }

  if (!session) {
    return (
      <div className="space-y-6">
        <section className="rounded-2xl p-6 sm:p-8 washi-card">
          <div className="max-w-2xl space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary)]/10 px-3 py-1 text-xs font-semibold text-[var(--primary)]">
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              Learner Workspace
            </span>
            <h1 className="font-serif text-3xl font-bold text-[var(--text)]">
              Sign in to unlock your study dashboard
            </h1>
            <p className="text-sm leading-relaxed text-[var(--text-muted)]">
              Try the first lessons, then create an account when you are ready to save your progress
              and continue learning.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/auth"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 btn-tactile"
              >
                <span>Sign In or Create Free Account</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/learn/1"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text)] hover:border-[var(--primary)] btn-tactile"
              >
                <span>Try Day 1 Preview</span>
              </Link>
              <Link
                href="/kana"
                className="text-sm font-semibold text-[var(--primary)] hover:underline"
              >
                Explore Kana Lab (Days 1-2)
              </Link>
              <Link
                href="/settings#notifications"
                className="text-sm font-semibold text-[var(--primary)] hover:underline"
              >
                Daily 10:00 AM Reminder
              </Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const db = process.env.DATABASE_URL ? getDb() : null;
  const [progressRows, reviewQueue, onboardingRows, resumeTarget] = await Promise.all([
    getUserLessonProgressList(session.userId),
    getReviewQueueForSession(session.userId),
    db
      ? db
          .select({
            primaryGoal: schema.userOnboardingProfiles.primaryGoal,
            preferredFocus: schema.userOnboardingProfiles.preferredFocus,
            dailyMinutesTarget: schema.userOnboardingProfiles.dailyMinutesTarget,
            recommendedDay: schema.userOnboardingProfiles.recommendedDay,
          })
          .from(schema.userOnboardingProfiles)
          .where(eq(schema.userOnboardingProfiles.userId, session.userId))
          .limit(1)
      : Promise.resolve([]),
    resolveUserResumeLesson(session.userId, session.placementDay ?? 1),
  ]);

  const onboarding = onboardingRows[0] ?? null;
  const completedCount = resumeTarget.completedCount;
  const startedCount = progressRows.length;
  const dueCount = reviewQueue.dueCount;

  const nextSuggestedDay = resumeTarget.dayNumber;
  const nextAllowed = canAccessLearningDay(
    nextSuggestedDay,
    true,
    session.hasActiveEntitlement,
    policy.paywallEnabled
  );

  const accessLabel = "Free access to Days 1-60";
  const lastStudiedAt = reviewQueue.cards.reduce<Date | null>((latest, card) => {
    if (!card.lastReviewedAt) return latest;
    const candidate = new Date(card.lastReviewedAt);
    return !latest || candidate > latest ? candidate : latest;
  }, null);
  const gurenNudge = buildDashboardPacingNudge({
    dueCount,
    completedCount,
    nextSuggestedDay,
    dailyMinutesTarget: onboarding?.dailyMinutesTarget ?? 15,
    lastStudiedAt,
  });

  return (
    <div className="space-y-6">
      {/* Learner Hero Strip */}
      <section className="rounded-2xl p-6 sm:p-8 washi-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--success)]/10 px-3 py-1 font-semibold text-[var(--success)]">
                <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                {accessLabel}
              </span>
              {!session.hasCompletedOnboarding && (
                <Link
                  href="/onboarding"
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-3 py-1 font-semibold text-[var(--accent)] hover:underline"
                >
                  Complete 45s Onboarding
                </Link>
              )}
            </div>

            <h1 className="font-serif text-3xl font-bold text-[var(--text)]">
              Welcome back, {session.name}
            </h1>
            <p className="max-w-xl text-sm text-[var(--text-muted)]">
              Continue your next lesson or revisit what you have learned.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {nextAllowed ? (
              <Link
                href={`/learn/${nextSuggestedDay}`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:opacity-95 btn-tactile"
              >
                <span>Continue Day {nextSuggestedDay}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <Link
                href="/learn"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:opacity-95 btn-tactile"
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
                <span>View learning path</span>
              </Link>
            )}
            <Link
              href="/review"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text)] hover:border-[var(--primary)] btn-tactile"
            >
              <Repeat className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              <span>Review Due ({dueCount})</span>
            </Link>
            <Link
              href="/settings#notifications"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text)] hover:border-[var(--primary)] btn-tactile"
            >
              <span>Daily 10:00 AM Reminder</span>
            </Link>
            <ShareProgressButton
              target={{
                kind: "progress",
                completedCount,
                currentDay: nextSuggestedDay,
                lessonTitle: resumeTarget.title,
                reviewCardCount: reviewQueue.cards.length,
              }}
              className="min-h-[44px] text-sm"
            />
          </div>
        </div>
      </section>

      {/* Guren Platform AI Briefing */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/70 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <GurenEmblem size="md" state="idle" label="Guren AI daily briefing" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-bold uppercase tracking-wide text-[var(--primary)]">
                  Guren Study Guide - Day {nextSuggestedDay} Focus
                </p>
                <span className="rounded-full bg-[var(--accent)]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent)]">
                  {gurenNudge.badge}
                </span>
              </div>
              <p className="text-sm font-medium text-[var(--text)]">{gurenNudge.headline}</p>
            </div>
          </div>
          <Link
            href={gurenNudge.actionHref}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)] btn-tactile"
          >
            <span>{gurenNudge.actionLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Progress & Study Telemetry KPIs */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl p-4 washi-card">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
            <span>DAYS COMPLETED</span>
            <CheckCircle2 className="h-4 w-4 text-[var(--success)]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-serif text-3xl font-bold text-[var(--text)]">
            {completedCount} <span className="text-base font-normal text-[var(--text-muted)]">/ 60</span>
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {startedCount} day{startedCount === 1 ? "" : "s"} touched so far
          </p>
        </div>

        <div className="rounded-xl p-4 washi-card">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
            <span>WORDS DUE TO REVIEW</span>
            <Repeat className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-serif text-3xl font-bold text-[var(--text)]">{dueCount}</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {reviewQueue.cards.length} active memory card{reviewQueue.cards.length === 1 ? "" : "s"}
          </p>
        </div>

        <div className="rounded-xl p-4 washi-card">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
            <span>STARTING DAY</span>
            <Compass className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-serif text-3xl font-bold text-[var(--text)]">
            Day {session.placementDay}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {onboarding
              ? `${onboarding.dailyMinutesTarget} min/day (${onboarding.dailyMinutesTarget >= 20 ? "steady pace" : "light daily habit"})`
              : "Set via 45-second study plan"}
          </p>
        </div>

        <div className="rounded-xl p-4 washi-card">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
            <span>ACCESS TIER</span>
            <CreditCard className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-serif text-lg font-bold text-[var(--text)]">
            Free
          </p>
          <Link
            href="/learn"
            className="mt-1 inline-block text-xs font-semibold text-[var(--primary)] hover:underline"
          >
            View learning path
          </Link>
        </div>
      </section>

      {/* Quick Study Surfaces */}
      <section className="grid gap-4 md:grid-cols-3">
        <Link href="/learn" className="rounded-xl p-5 washi-card washi-interactive">
          <BookOpen className="h-5 w-5 text-[var(--primary)]" aria-hidden="true" />
          <h2 className="mt-3 font-serif text-lg font-bold text-[var(--text)]">60-Day Study Path</h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
            Browse all 12 sequential modules and inspect stage completion across Days 1-60.
          </p>
        </Link>

        <Link href="/kana" className="rounded-xl p-5 washi-card washi-interactive">
          <Grid3X3 className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="mt-3 font-serif text-lg font-bold text-[var(--text)]">Kana & Script Lab</h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
            Practice Japanese letters (Hiragana &amp; Katakana), everyday Kanji, stroke order, and
            typing with English letters.
          </p>
        </Link>

        <Link href="/onboarding" className="rounded-xl p-5 washi-card washi-interactive">
          <Compass className="h-5 w-5 text-[var(--success)]" aria-hidden="true" />
          <h2 className="mt-3 font-serif text-lg font-bold text-[var(--text)]">Study Preferences</h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
            {onboarding
              ? `Goal: ${onboarding.primaryGoal} / Focus: ${onboarding.preferredFocus}. Update your pace anytime.`
              : "Set your daily pace, motivation, and starting day in 45 seconds."}
          </p>
        </Link>
      </section>
    </div>
  );
}
