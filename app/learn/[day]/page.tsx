import Link from "next/link";
import { Lock } from "lucide-react";
import { LessonPlayerClient } from "@/components/LessonPlayerClient";
import {
  getBillingPolicy,
  getLessonQaThreads,
  getLessonViewByDay,
  getModulesAndFreeLessons,
  getUserLessonProgressList,
  type FullLessonView,
} from "@/db/queries";
import { getActiveUserSession } from "@/lib/auth/session";
import { canAdvanceToDay } from "@/lib/curriculum/lesson-steps";
import { getDayPreview } from "@/lib/curriculum/sample-lessons";
import { canAccessLearningDay } from "@/lib/learning-access";

export const dynamic = "force-dynamic";

interface LessonDayPageProps {
  params: Promise<{ day: string }>;
  searchParams: Promise<{ romaji?: string }>;
}

/**
 * Server-gated Lesson Player route.
 * Checks canAccessCurriculumDay(day, entitlement, policy.paywallEnabled) on the server
 * before loading lesson content, and never queries exercise_answer_keys.
 */
export default async function LessonDayPage({ params, searchParams }: LessonDayPageProps) {
  const [{ day }, query] = await Promise.all([params, searchParams]);
  const dayNumber = Number.parseInt(day, 10);

  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 365) {
    return (
      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
        <h1 className="text-xl font-bold text-[var(--text)]">Lesson Not Found</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Choose an available curriculum day from the learning path.
        </p>
        <Link
          href="/learn"
          className="mt-4 inline-flex min-h-[44px] items-center rounded-md bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white"
        >
          Back to Learning Path
        </Link>
      </section>
    );
  }

  const [session, policy] = await Promise.all([
    getActiveUserSession(),
    getBillingPolicy(),
  ]);

  if (session && session.accountStatus !== "active") {
    return (
      <section className="mx-auto max-w-xl rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 text-center">
        <h1 className="text-xl font-bold text-[var(--text)]">Account Inactive</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Your account status is currently <strong>{session.accountStatus}</strong>. Course lessons
          are disabled until your account is active.
        </p>
      </section>
    );
  }

  const activeSession = session?.accountStatus === "active" ? session : null;

  const hasAccess = canAccessLearningDay(
    dayNumber,
    Boolean(activeSession),
    Boolean(activeSession?.hasActiveEntitlement),
    policy.paywallEnabled
  );

  if (!hasAccess) {
    if (!session) {
      return (
        <section className="mx-auto max-w-xl rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 text-center">
          <h1 className="text-xl font-bold text-[var(--text)]">Continue your learning</h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">Create a free account to continue beyond the first two lessons.</p>
          <Link href="/auth?mode=signup" className="mt-5 inline-flex min-h-[44px] items-center rounded-md bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-white">Create a free account</Link>
        </section>
      );
    }
    return <section role="alert">This lesson is unavailable. Please return to the <Link href="/learn">learning path</Link>.</section>;
  }

  const progressList = activeSession ? await getUserLessonProgressList(activeSession.userId) : [];
  if (activeSession) {
    const completedDays = new Set(
      progressList.filter((p) => p.exitCheckPassed).map((p) => p.dayNumber)
    );
    if (
      !canAdvanceToDay({
        targetDay: dayNumber,
        placementDay: activeSession.placementDay,
        completedDays,
      })
    ) {
      return (
        <section className="mx-auto max-w-xl rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 text-center">
          <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--danger)]/10 text-[var(--danger)]">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-[var(--text)]">
            Complete Day {dayNumber - 1} First
          </h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            Finish all 3 daily steps (1. Listen, 2. Read &amp; write, 3. Practice) in Day{" "}
            {dayNumber - 1} before moving forward to Day {dayNumber}.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link
              href={`/learn/${dayNumber - 1}`}
              className="inline-flex min-h-[44px] items-center rounded-md bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-white"
            >
              Go to Day {dayNumber - 1}
            </Link>
            <Link
              href="/learn"
              className="inline-flex min-h-[44px] items-center rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text)]"
            >
              Back to 60-Day Path
            </Link>
          </div>
        </section>
      );
    }
  }

  let lessonView: FullLessonView | null = null;
  let totalDays = 60;
  let dbConnected = false;
  if (process.env.DATABASE_URL) {
    try {
      const [fetchedLesson, catalog] = await Promise.all([
        getLessonViewByDay(dayNumber),
        getModulesAndFreeLessons(),
      ]);
      dbConnected = true;
      lessonView = fetchedLesson;
      if (catalog.modules.length > 0) {
        totalDays = catalog.modules.reduce((acc, m) => Math.max(acc, m.endDay), 60);
      }
    } catch {
      lessonView = null;
    }
  }

  if (!lessonView && (dbConnected || dayNumber > 60)) {
    return (
      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
        <h1 className="text-xl font-bold text-[var(--text)]">Lesson Not Found</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Day {dayNumber} has not been published yet.
        </p>
        <Link
          href="/learn"
          className="mt-4 inline-flex min-h-[44px] items-center rounded-md bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white"
        >
          Back to Learning Path
        </Link>
      </section>
    );
  }

  const preview = lessonView ? null : getDayPreview(dayNumber);
  const resolvedLesson: FullLessonView = lessonView ?? {
    dayNumber: preview!.dayNumber,
    moduleNumber: preview!.moduleNumber,
    title: preview!.title,
    isFreeTier: preview!.isFreeTier,
    isCheckpoint: preview!.isCheckpoint,
    estimatedMinutes: preview!.estimatedMinutes,
    objectives: [preview!.objective],
    scriptFocus: { track: "hiragana", characters: preview!.scriptTrack.characters },
    corePattern: preview!.corePattern,
    roleplay: {
      aiPersona: preview!.roleplayStarter.aiPersona,
      scenarioGoal: preview!.roleplayStarter.goal,
      starterJa: preview!.roleplayStarter.starterJa,
      starterKana: preview!.roleplayStarter.starterKana,
      starterEn: preview!.roleplayStarter.starterEn,
    },
    pronunciationFocus: "",
    vocabulary: preview!.vocabulary.map((v) => ({
      id: v.key,
      japanese: v.japanese,
      kana: v.kana,
      romaji: v.romaji,
      english: v.english,
      partOfSpeech: v.partOfSpeech,
    })),
    dialogue: preview!.dialogue.map((t) => ({
      sequenceNumber: t.sequence,
      speaker: t.speaker,
      japaneseText: t.japanese,
      kanaText: t.kana,
      romajiText: t.romaji,
      englishText: t.english,
    })),
    exercises: [
      {
        id: preview!.sampleQuestion.id,
        exerciseType: "diagnostic_mcq",
        sortOrder: 1,
        prompt: preview!.sampleQuestion.prompt,
        choices: preview!.sampleQuestion.choices,
      },
    ],
  };

  let initialProgress = {
    voiceCompleted: false,
    textCompleted: false,
    qaCompleted: false,
    exitCheckPassed: false,
  };
  let qaThreads = [] as Awaited<ReturnType<typeof getLessonQaThreads>>;
  qaThreads = await getLessonQaThreads(dayNumber);
  if (activeSession) {
    const match = progressList.find((p) => p.dayNumber === dayNumber);
    if (match) {
      initialProgress = {
        voiceCompleted: match.voiceCompleted,
        textCompleted: match.textCompleted,
        qaCompleted: match.qaCompleted,
        exitCheckPassed: match.exitCheckPassed,
      };
    }
  }

  const romajiParam =
    query.romaji === "0" ? false : query.romaji === "1" ? true : undefined;

  return (
    <LessonPlayerClient
      lesson={resolvedLesson}
      totalDays={totalDays}
      initialProgress={initialProgress}
      initialQaThreads={qaThreads}
      defaultRomajiVisible={romajiParam}
      isSignedIn={Boolean(activeSession)}
      launchPromoActive={false}
    />
  );
}
