import { asc, desc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";

export interface BillingPolicyView {
  paywallEnabled: boolean;
  launchPromoLabel: string;
  updatedAt: string | null;
}

export interface ProductCatalogView {
  id: string;
  title: string;
  priceNgnKobo: number;
  priceUsdCents: number;
  isActive: boolean;
}

export interface LessonProgressView {
  dayNumber: number;
  status: string;
  voiceCompleted: boolean;
  textCompleted: boolean;
  qaCompleted: boolean;
  exitCheckPassed: boolean;
}

export interface LessonExercisePublic {
  id: string;
  exerciseType: string;
  sortOrder: number;
  prompt: string;
  choices: Array<{ id: string; label: string }> | null;
}

export interface FullLessonView {
  dayNumber: number;
  moduleNumber: number;
  title: string;
  isFreeTier: boolean;
  isCheckpoint: boolean;
  estimatedMinutes: number;
  objectives: string[];
  scriptFocus: {
    track: string;
    characters: Array<{ char: string; romaji: string; strokes: number }>;
  };
  corePattern: {
    japanese: string;
    kana: string;
    romaji: string;
    english: string;
    usageNote: string;
  };
  roleplay: {
    aiPersona: string;
    scenarioGoal: string;
    starterJa: string;
    starterKana: string;
    starterEn: string;
  };
  pronunciationFocus: string;
  vocabulary: Array<{
    id: string;
    japanese: string;
    kana: string;
    romaji: string;
    english: string;
    partOfSpeech: string;
  }>;
  dialogue: Array<{
    sequenceNumber: number;
    speaker: "A" | "B";
    japaneseText: string;
    kanaText: string;
    romajiText: string;
    englishText: string;
  }>;
  exercises: LessonExercisePublic[];
}

/** Query all 12 modules and Module 1 free lessons from Neon PostgreSQL. */
export async function getModulesAndFreeLessons() {
  const db = getDb();
  const [mods, freeLessons] = await Promise.all([
    db
      .select({
        moduleNumber: schema.modules.moduleNumber,
        title: schema.modules.title,
        theme: schema.modules.theme,
        startDay: schema.modules.startDay,
        endDay: schema.modules.endDay,
      })
      .from(schema.modules)
      .orderBy(asc(schema.modules.moduleNumber)),
    db
      .select({
        dayNumber: schema.lessons.dayNumber,
        title: schema.lessons.title,
        objectivesJson: schema.lessons.objectivesJson,
        isCheckpoint: schema.lessons.isCheckpoint,
        estimatedMinutes: schema.lessons.estimatedMinutes,
      })
      .from(schema.lessons)
      .where(eq(schema.lessons.isFreeTier, true))
      .orderBy(asc(schema.lessons.dayNumber)),
  ]);

  return { modules: mods, freeLessons };
}

/**
 * Fetch a single curriculum day without ever querying exercise_answer_keys.
 */
export async function getLessonViewByDay(dayNumber: number): Promise<FullLessonView | null> {
  const db = getDb();
  const [lesson] = await db
    .select({
      id: schema.lessons.id,
      dayNumber: schema.lessons.dayNumber,
      moduleId: schema.lessons.moduleId,
      title: schema.lessons.title,
      isFreeTier: schema.lessons.isFreeTier,
      isCheckpoint: schema.lessons.isCheckpoint,
      estimatedMinutes: schema.lessons.estimatedMinutes,
      objectivesJson: schema.lessons.objectivesJson,
      scriptFocusJson: schema.lessons.scriptFocusJson,
      corePatternJson: schema.lessons.corePatternJson,
      roleplayJson: schema.lessons.roleplayJson,
      pronunciationFocus: schema.lessons.pronunciationFocus,
    })
    .from(schema.lessons)
    .where(eq(schema.lessons.dayNumber, dayNumber))
    .limit(1);

  if (!lesson) return null;

  const [[mod], vocab, turns, exs] = await Promise.all([
    db
      .select({ moduleNumber: schema.modules.moduleNumber })
      .from(schema.modules)
      .where(eq(schema.modules.id, lesson.moduleId))
      .limit(1),
    db
      .select({
        id: schema.vocabularyItems.id,
        japanese: schema.vocabularyItems.japanese,
        kana: schema.vocabularyItems.kana,
        romaji: schema.vocabularyItems.romaji,
        english: schema.vocabularyItems.english,
        partOfSpeech: schema.vocabularyItems.partOfSpeech,
      })
      .from(schema.vocabularyItems)
      .where(eq(schema.vocabularyItems.lessonId, lesson.id))
      .orderBy(asc(schema.vocabularyItems.sortOrder)),
    db
      .select({
        sequenceNumber: schema.dialogueTurns.sequenceNumber,
        speaker: schema.dialogueTurns.speaker,
        japaneseText: schema.dialogueTurns.japaneseText,
        kanaText: schema.dialogueTurns.kanaText,
        romajiText: schema.dialogueTurns.romajiText,
        englishText: schema.dialogueTurns.englishText,
      })
      .from(schema.dialogueTurns)
      .where(eq(schema.dialogueTurns.lessonId, lesson.id))
      .orderBy(asc(schema.dialogueTurns.sequenceNumber)),
    db
      .select({
        id: schema.exercises.id,
        exerciseType: schema.exercises.exerciseType,
        sortOrder: schema.exercises.sortOrder,
        prompt: schema.exercises.prompt,
        choicesJson: schema.exercises.choicesJson,
      })
      .from(schema.exercises)
      .where(eq(schema.exercises.lessonId, lesson.id))
      .orderBy(asc(schema.exercises.sortOrder)),
  ]);

  const scriptFocus = lesson.scriptFocusJson as FullLessonView["scriptFocus"];
  const corePattern = lesson.corePatternJson as FullLessonView["corePattern"];
  const roleplay = lesson.roleplayJson as FullLessonView["roleplay"];

  return {
    dayNumber: lesson.dayNumber,
    moduleNumber: mod?.moduleNumber ?? 1,
    title: lesson.title,
    isFreeTier: lesson.isFreeTier,
    isCheckpoint: lesson.isCheckpoint,
    estimatedMinutes: lesson.estimatedMinutes,
    objectives: lesson.objectivesJson,
    scriptFocus: {
      track: scriptFocus?.track ?? "hiragana",
      characters: Array.isArray(scriptFocus?.characters) ? scriptFocus.characters : [],
    },
    corePattern,
    roleplay,
    pronunciationFocus: lesson.pronunciationFocus,
    vocabulary: vocab,
    dialogue: turns.map((t) => ({
      ...t,
      speaker: t.speaker === "B" ? "B" : "A",
    })),
    exercises: exs.map((e) => ({
      id: e.id,
      exerciseType: e.exerciseType,
      sortOrder: e.sortOrder,
      prompt: e.prompt,
      choices: e.choicesJson ?? null,
    })),
  };
}

/** Fetch all script items (Hiragana, Katakana, Kanji) for Kana Lab. */
export async function getAllScriptItems() {
  const db = getDb();
  return db
    .select({
      id: schema.scriptItems.id,
      scriptType: schema.scriptItems.scriptType,
      character: schema.scriptItems.character,
      romaji: schema.scriptItems.romaji,
      rowLabel: schema.scriptItems.rowLabel,
      introducedDay: schema.scriptItems.introducedDay,
      strokeCount: schema.scriptItems.strokeCount,
      mnemonics: schema.scriptItems.mnemonics,
    })
    .from(schema.scriptItems)
    .orderBy(asc(schema.scriptItems.introducedDay), asc(schema.scriptItems.id));
}

/**
 * Fetch the live server billing/paywall feature flag.
 * Fails closed (`paywallEnabled: true`) on unexpected DB query errors when DATABASE_URL is configured.
 */
export async function getBillingPolicy(): Promise<BillingPolicyView> {
  if (!process.env.DATABASE_URL) {
    return {
      paywallEnabled: false,
      launchPromoLabel: "Launch Open Access - First 3 Months Free (Days 1-60)",
      updatedAt: null,
    };
  }

  try {
    const db = getDb();
    const [row] = await db
      .select({
        paywallEnabled: schema.platformSettings.paywallEnabled,
        launchPromoLabel: schema.platformSettings.launchPromoLabel,
        updatedAt: schema.platformSettings.updatedAt,
      })
      .from(schema.platformSettings)
      .where(eq(schema.platformSettings.key, "billing_policy"))
      .limit(1);

    if (!row) {
      return {
        paywallEnabled: false,
        launchPromoLabel: "Launch Open Access - First 3 Months Free (Days 1-60)",
        updatedAt: null,
      };
    }

    return {
      paywallEnabled: row.paywallEnabled,
      launchPromoLabel: row.launchPromoLabel,
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch {
    return {
      paywallEnabled: true,
      launchPromoLabel: "Standard Freemium Mode",
      updatedAt: null,
    };
  }
}

/** Fetch the authoritative NGN product pricing row from Neon. */
export async function getFullCourseProduct(): Promise<ProductCatalogView> {
  if (!process.env.DATABASE_URL) {
    return {
      id: "full_course_60d",
      title: "BENKYO Shimatsu - Full 60-Day Japanese Programme (Days 7-60)",
      priceNgnKobo: 1500000,
      priceUsdCents: 0,
      isActive: true,
    };
  }

  try {
    const db = getDb();
    const [product] = await db
      .select({
        id: schema.products.id,
        title: schema.products.title,
        priceNgnKobo: schema.products.priceNgnKobo,
        priceUsdCents: schema.products.priceUsdCents,
        isActive: schema.products.isActive,
      })
      .from(schema.products)
      .where(eq(schema.products.id, "full_course_60d"))
      .limit(1);

    if (product) return product;
  } catch {
    // Fall back to default catalog preview on transient error.
  }

  return {
    id: "full_course_60d",
    title: "BENKYO Shimatsu - Full 60-Day Japanese Programme (Days 7-60)",
    priceNgnKobo: 1500000,
    priceUsdCents: 0,
    isActive: true,
  };
}

/** Fetch learner's saved per-day stage completion indexed by dayNumber. */
export async function getUserLessonProgressList(userId: string): Promise<LessonProgressView[]> {
  if (!process.env.DATABASE_URL) return [];

  const db = getDb();
  const rows = await db
    .select({
      dayNumber: schema.lessons.dayNumber,
      status: schema.userLessonProgress.status,
      voiceCompleted: schema.userLessonProgress.voiceCompleted,
      textCompleted: schema.userLessonProgress.textCompleted,
      qaCompleted: schema.userLessonProgress.qaCompleted,
      exitCheckPassed: schema.userLessonProgress.exitCheckPassed,
    })
    .from(schema.userLessonProgress)
    .innerJoin(schema.lessons, eq(schema.userLessonProgress.lessonId, schema.lessons.id))
    .where(eq(schema.userLessonProgress.userId, userId))
    .orderBy(asc(schema.lessons.dayNumber));

  return rows;
}

/** Fetch bounded curriculum vocabulary and grammar allowed for Day 1..unlockedDayCap. */
export async function getBoundedCurriculumContext(unlockedDayCap: number, targetDay: number) {
  const db = getDb();
  const [targetLesson, vocabRows, grammarRows] = await Promise.all([
    db
      .select({
        id: schema.lessons.id,
        dayNumber: schema.lessons.dayNumber,
        roleplayJson: schema.lessons.roleplayJson,
      })
      .from(schema.lessons)
      .where(eq(schema.lessons.dayNumber, targetDay))
      .limit(1),
    db
      .select({
        japanese: schema.vocabularyItems.japanese,
        kana: schema.vocabularyItems.kana,
        english: schema.vocabularyItems.english,
      })
      .from(schema.vocabularyItems)
      .innerJoin(schema.lessons, eq(schema.vocabularyItems.lessonId, schema.lessons.id))
      .where(sql`${schema.lessons.dayNumber} <= ${unlockedDayCap}`),
    db
      .select({
        pattern: schema.grammarPatterns.pattern,
      })
      .from(schema.grammarPatterns)
      .innerJoin(schema.lessons, eq(schema.grammarPatterns.lessonId, schema.lessons.id))
      .where(sql`${schema.lessons.dayNumber} <= ${unlockedDayCap}`),
  ]);

  const lesson = targetLesson[0];
  const roleplay = (lesson?.roleplayJson ?? {}) as FullLessonView["roleplay"];
  return {
    lessonId: lesson?.id ?? null,
    aiPersona: roleplay.aiPersona ?? "Tanaka",
    scenarioGoal: roleplay.scenarioGoal ?? "Practice polite Day 1 Japanese greetings.",
    starterJa: roleplay.starterJa ?? "こんにちは。",
    starterKana: roleplay.starterKana ?? "こんにちは。",
    starterEn: roleplay.starterEn ?? "Hello.",
    allowedVocabulary: vocabRows.slice(0, 60).map((v) => `${v.japanese} (${v.kana}: ${v.english})`),
    allowedGrammar: grammarRows.map((g) => g.pattern),
  };
}

export interface LessonQaThreadView {
  id: string;
  title: string;
  body: string;
  authorName: string;
  isPinnedFaq: boolean;
  status: string;
  createdAt: string;
}

/** Fetch public lesson-anchored Q&A discussions without exposing user email PII. */
export async function getLessonQaThreads(dayNumber: number): Promise<LessonQaThreadView[]> {
  if (!process.env.DATABASE_URL) return [];

  try {
    const db = getDb();
    const rows = await db
      .select({
        id: schema.lessonQaThreads.id,
        title: schema.lessonQaThreads.title,
        body: schema.lessonQaThreads.body,
        authorName: schema.users.name,
        isPinnedFaq: schema.lessonQaThreads.isPinnedFaq,
        status: schema.lessonQaThreads.status,
        createdAt: schema.lessonQaThreads.createdAt,
      })
      .from(schema.lessonQaThreads)
      .innerJoin(schema.lessons, eq(schema.lessonQaThreads.lessonId, schema.lessons.id))
      .innerJoin(schema.users, eq(schema.lessonQaThreads.userId, schema.users.id))
      .where(eq(schema.lessons.dayNumber, dayNumber))
      .orderBy(desc(schema.lessonQaThreads.isPinnedFaq), desc(schema.lessonQaThreads.createdAt))
      .limit(20);

    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      authorName: r.authorName,
      isPinnedFaq: r.isPinnedFaq,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
    }));
  } catch {
    return [];
  }
}

export interface ReviewCardView {
  id: number;
  itemType: string;
  itemId: string;
  skillAxis: "listening" | "reading" | "recall" | "speaking";
  frontJapanese: string;
  frontKana: string;
  frontRomaji: string;
  backEnglish: string;
  stability: number;
  difficulty: number;
  scheduledDays: number;
  learningSteps: number;
  reps: number;
  lapses: number;
  state: "new" | "learning" | "review" | "relearning";
  schedulerVersion: string;
  dueAt: string;
  lastReviewedAt: string | null;
}

/**
 * Load due ts-fsrs cards for a signed-in user (auto-seeding initial Day 1-6 vocab deck if empty),
 * or return a non-persisted Day 1-2 starter preview deck for unauthenticated guests.
 */
export async function getReviewQueueForSession(userId: string | null): Promise<{
  persisted: boolean;
  dueCount: number;
  cards: ReviewCardView[];
}> {
  if (!process.env.DATABASE_URL) {
    return { persisted: false, dueCount: 0, cards: [] };
  }

  const db = getDb();
  const starterVocab = await db
    .select({
      id: schema.vocabularyItems.id,
      japanese: schema.vocabularyItems.japanese,
      kana: schema.vocabularyItems.kana,
      romaji: schema.vocabularyItems.romaji,
      english: schema.vocabularyItems.english,
    })
    .from(schema.vocabularyItems)
    .innerJoin(schema.lessons, eq(schema.vocabularyItems.lessonId, schema.lessons.id))
    .where(sql`${schema.lessons.dayNumber} <= ${userId ? 6 : 2}`)
    .orderBy(asc(schema.lessons.dayNumber), asc(schema.vocabularyItems.sortOrder))
    .limit(12);

  if (!userId) {
    const nowIso = new Date().toISOString();
    const guestCards = starterVocab.slice(0, 8).map((v, idx) => ({
      id: idx + 1,
      itemType: "vocab",
      itemId: v.id,
      skillAxis: (idx % 2 === 0 ? "recall" : "reading") as "recall" | "reading",
      frontJapanese: v.japanese,
      frontKana: v.kana,
      frontRomaji: v.romaji,
      backEnglish: v.english,
      stability: 0,
      difficulty: 0,
      scheduledDays: 0,
      learningSteps: 0,
      reps: 0,
      lapses: 0,
      state: "new" as const,
      schedulerVersion: "ts-fsrs-v6",
      dueAt: nowIso,
      lastReviewedAt: null,
    }));
    return {
      persisted: false,
      dueCount: guestCards.length,
      cards: guestCards,
    };
  }

  const existingCards = await db
    .select({
      id: schema.fsrsCards.id,
      itemType: schema.fsrsCards.itemType,
      itemId: schema.fsrsCards.itemId,
      skillAxis: schema.fsrsCards.skillAxis,
      stability: schema.fsrsCards.stability,
      difficulty: schema.fsrsCards.difficulty,
      scheduledDays: schema.fsrsCards.scheduledDays,
      learningSteps: schema.fsrsCards.learningSteps,
      reps: schema.fsrsCards.reps,
      lapses: schema.fsrsCards.lapses,
      state: schema.fsrsCards.state,
      schedulerVersion: schema.fsrsCards.schedulerVersion,
      dueAt: schema.fsrsCards.dueAt,
      lastReviewedAt: schema.fsrsCards.lastReviewedAt,
    })
    .from(schema.fsrsCards)
    .where(eq(schema.fsrsCards.userId, userId))
    .orderBy(asc(schema.fsrsCards.dueAt))
    .limit(20);

  let cards = existingCards;
  if (cards.length === 0 && starterVocab.length > 0) {
    const seedRows = starterVocab.slice(0, 8).map((v, idx) => ({
      userId,
      itemType: "vocab",
      itemId: v.id,
      skillAxis: idx % 2 === 0 ? "recall" : "reading",
      stability: 0,
      difficulty: 0,
      scheduledDays: 0,
      learningSteps: 0,
      reps: 0,
      lapses: 0,
      state: "new",
      schedulerVersion: "ts-fsrs-v6",
      dueAt: new Date(),
    }));
    await db.insert(schema.fsrsCards).values(seedRows).onConflictDoNothing();
    cards = await db
      .select({
        id: schema.fsrsCards.id,
        itemType: schema.fsrsCards.itemType,
        itemId: schema.fsrsCards.itemId,
        skillAxis: schema.fsrsCards.skillAxis,
        stability: schema.fsrsCards.stability,
        difficulty: schema.fsrsCards.difficulty,
        scheduledDays: schema.fsrsCards.scheduledDays,
        learningSteps: schema.fsrsCards.learningSteps,
        reps: schema.fsrsCards.reps,
        lapses: schema.fsrsCards.lapses,
        state: schema.fsrsCards.state,
        schedulerVersion: schema.fsrsCards.schedulerVersion,
        dueAt: schema.fsrsCards.dueAt,
        lastReviewedAt: schema.fsrsCards.lastReviewedAt,
      })
      .from(schema.fsrsCards)
      .where(eq(schema.fsrsCards.userId, userId))
      .orderBy(asc(schema.fsrsCards.dueAt))
      .limit(20);
  }

  const vocabById = new Map(starterVocab.map((v) => [v.id, v]));
  const allItemIds = cards.filter((c) => !vocabById.has(c.itemId)).map((c) => c.itemId);
  if (allItemIds.length > 0) {
    const extraVocab = await db
      .select({
        id: schema.vocabularyItems.id,
        japanese: schema.vocabularyItems.japanese,
        kana: schema.vocabularyItems.kana,
        romaji: schema.vocabularyItems.romaji,
        english: schema.vocabularyItems.english,
      })
      .from(schema.vocabularyItems);
    for (const row of extraVocab) {
      vocabById.set(row.id, row);
    }
  }

  const nowMs = Date.now();
  const dueCount = cards.filter((c) => c.dueAt.getTime() <= nowMs).length;

  return {
    persisted: true,
    dueCount,
    cards: cards.map((c) => {
      const v = vocabById.get(c.itemId);
      const axis =
        c.skillAxis === "listening" ||
        c.skillAxis === "reading" ||
        c.skillAxis === "speaking"
          ? c.skillAxis
          : "recall";
      const state =
        c.state === "learning" || c.state === "review" || c.state === "relearning"
          ? c.state
          : "new";
      return {
        id: c.id,
        itemType: c.itemType,
        itemId: c.itemId,
        skillAxis: axis,
        frontJapanese: v?.japanese ?? c.itemId,
        frontKana: v?.kana ?? "",
        frontRomaji: v?.romaji ?? "",
        backEnglish: v?.english ?? "Japanese vocabulary card",
        stability: c.stability,
        difficulty: c.difficulty,
        scheduledDays: c.scheduledDays,
        learningSteps: c.learningSteps,
        reps: c.reps,
        lapses: c.lapses,
        state,
        schedulerVersion: c.schedulerVersion,
        dueAt: c.dueAt.toISOString(),
        lastReviewedAt: c.lastReviewedAt ? c.lastReviewedAt.toISOString() : null,
      };
    }),
  };
}

/** Admin telemetry, 60-day QA counts, feature flag state, pricing, onboarding insights, and audit logs. */
export async function getAdminDashboardData() {
  const db = getDb();
  const [
    policy,
    product,
    countsResult,
    funnelResult,
    curriculumRows,
    recentLogs,
    userRows,
    onboardingRows,
  ] = await Promise.all([
    getBillingPolicy(),
    getFullCourseProduct(),
    db.execute(sql`
      SELECT
        (SELECT count(*)::int FROM public.users) AS users_count,
        (SELECT count(*)::int FROM public.user_entitlements WHERE status = 'active') AS active_entitlements_count,
        (SELECT count(*)::int FROM public.user_lesson_progress WHERE exit_check_passed = true) AS completed_lessons_count,
        (SELECT count(*)::int FROM public.ai_roleplay_sessions) AS roleplay_sessions_count,
        (SELECT count(*)::int FROM public.payment_transactions WHERE status = 'verified') AS verified_payments_count,
        (SELECT count(*)::int FROM public.user_onboarding_profiles) AS onboarding_profiles_count
    `),
    db.execute(sql`
      SELECT
        count(DISTINCT CASE WHEN event_type = 'guest_lesson_started' THEN COALESCE(visitor_hash, id::text) END)::int AS guest_lesson_visitors,
        count(DISTINCT CASE WHEN event_type = 'preview_signup_completed' THEN COALESCE(user_id, visitor_hash, id::text) END)::int AS preview_signups,
        count(DISTINCT CASE WHEN event_type = 'post_preview_learning_started' THEN COALESCE(user_id, visitor_hash, id::text) END)::int AS post_preview_learners,
        count(DISTINCT CASE WHEN event_type = 'direct_signup_completed' THEN COALESCE(user_id, id::text) END)::int AS direct_signups,
        count(CASE WHEN event_type = 'returning_signin' THEN 1 END)::int AS returning_signins
      FROM public.funnel_events
    `),
    db.execute(sql`
      SELECT
        l.id,
        l.day_number,
        m.module_number,
        l.title,
        l.publish_status,
        l.is_free_tier,
        l.is_checkpoint,
        (SELECT count(*)::int FROM public.vocabulary_items v WHERE v.lesson_id = l.id) AS vocab_count,
        (SELECT count(*)::int FROM public.dialogue_turns dt WHERE dt.lesson_id = l.id) AS turn_count,
        (SELECT count(*)::int FROM public.exercises ex WHERE ex.lesson_id = l.id) AS exercise_count,
        (SELECT count(*)::int FROM public.exercise_answer_keys ak JOIN public.exercises ex2 ON ex2.id = ak.exercise_id WHERE ex2.lesson_id = l.id) AS answer_key_count,
        (SELECT count(*)::int FROM public.audio_assets aa WHERE aa.lesson_id = l.id) AS audio_count
      FROM public.lessons l
      JOIN public.modules m ON m.id = l.module_id
      ORDER BY l.day_number ASC
    `),
    db
      .select({
        id: schema.auditLogs.id,
        actorId: schema.auditLogs.actorId,
        action: schema.auditLogs.action,
        targetType: schema.auditLogs.targetType,
        targetId: schema.auditLogs.targetId,
        metadata: schema.auditLogs.metadata,
        createdAt: schema.auditLogs.createdAt,
      })
      .from(schema.auditLogs)
      .orderBy(desc(schema.auditLogs.createdAt))
      .limit(20),
    db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        role: schema.users.role,
        accountStatus: schema.users.accountStatus,
        createdAt: schema.users.createdAt,
      })
      .from(schema.users)
      .orderBy(desc(schema.users.createdAt))
      .limit(25),
    db
      .select({
        id: schema.userOnboardingProfiles.id,
        primaryGoal: schema.userOnboardingProfiles.primaryGoal,
        reasonNote: schema.userOnboardingProfiles.reasonNote,
        experienceLevel: schema.userOnboardingProfiles.experienceLevel,
        scriptComfort: schema.userOnboardingProfiles.scriptComfort,
        preferredFocus: schema.userOnboardingProfiles.preferredFocus,
        dailyMinutesTarget: schema.userOnboardingProfiles.dailyMinutesTarget,
        discoverySource: schema.userOnboardingProfiles.discoverySource,
        recommendedDay: schema.userOnboardingProfiles.recommendedDay,
        completedAt: schema.userOnboardingProfiles.completedAt,
      })
      .from(schema.userOnboardingProfiles)
      .orderBy(desc(schema.userOnboardingProfiles.completedAt))
      .limit(200),
  ]);

  const rawCounts = (countsResult.rows[0] ?? {}) as Record<string, unknown>;
  const telemetry = {
    usersCount: Number(rawCounts.users_count ?? 0),
    activeEntitlementsCount: Number(rawCounts.active_entitlements_count ?? 0),
    completedLessonsCount: Number(rawCounts.completed_lessons_count ?? 0),
    roleplaySessionsCount: Number(rawCounts.roleplay_sessions_count ?? 0),
    verifiedPaymentsCount: Number(rawCounts.verified_payments_count ?? 0),
    onboardingCount: Number(rawCounts.onboarding_profiles_count ?? 0),
  };

  function tallyBy(extractor: (row: (typeof onboardingRows)[number]) => string) {
    const counts = new Map<string, number>();
    for (const row of onboardingRows) {
      const k = extractor(row);
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count);
  }

  const avgDailyMinutes =
    onboardingRows.length > 0
      ? Math.round(
          onboardingRows.reduce((sum, r) => sum + r.dailyMinutesTarget, 0) / onboardingRows.length
        )
      : 0;

  const onboardingInsights = {
    totalResponses: onboardingRows.length,
    avgDailyMinutes,
    byGoal: tallyBy((r) => r.primaryGoal),
    byExperience: tallyBy((r) => r.experienceLevel),
    byFocus: tallyBy((r) => r.preferredFocus),
    byDiscovery: tallyBy((r) => r.discoverySource),
    recentNotes: onboardingRows
      .filter((r) => r.reasonNote.trim().length > 0)
      .slice(0, 8)
      .map((r) => ({
        id: r.id,
        goal: r.primaryGoal,
        note: r.reasonNote,
        recommendedDay: r.recommendedDay,
        completedAt: r.completedAt.toISOString(),
      })),
  };

  const curriculum = curriculumRows.rows.map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: Number(r.id),
      dayNumber: Number(r.day_number),
      moduleNumber: Number(r.module_number),
      title: String(r.title),
      publishStatus: String(r.publish_status),
      isFreeTier: Boolean(r.is_free_tier),
      isCheckpoint: Boolean(r.is_checkpoint),
      vocabCount: Number(r.vocab_count ?? 0),
      turnCount: Number(r.turn_count ?? 0),
      exerciseCount: Number(r.exercise_count ?? 0),
      answerKeyCount: Number(r.answer_key_count ?? 0),
      audioCount: Number(r.audio_count ?? 0),
    };
  });

  const rawFunnel = (funnelResult.rows[0] ?? {}) as Record<string, unknown>;
  const guestLessonVisitors = Number(rawFunnel.guest_lesson_visitors ?? 0);
  const previewSignups = Number(rawFunnel.preview_signups ?? 0);
  const postPreviewLearners = Number(rawFunnel.post_preview_learners ?? 0);
  const directSignups = Number(rawFunnel.direct_signups ?? 0);
  const returningSignins = Number(rawFunnel.returning_signins ?? 0);
  const previewConversionPct =
    guestLessonVisitors > 0 ? Math.round((previewSignups / guestLessonVisitors) * 100) : 0;

  const funnel = {
    guestLessonVisitors,
    previewSignups,
    postPreviewLearners,
    directSignups,
    returningSignins,
    previewConversionPct,
  };

  return {
    policy,
    product,
    telemetry,
    funnel,
    onboardingInsights,
    curriculum,
    recentLogs: recentLogs.map((l) => ({
      ...l,
      createdAt: l.createdAt.toISOString(),
    })),
    users: userRows.map((u) => ({
      ...u,
      createdAt: u.createdAt.toISOString(),
    })),
  };
}
