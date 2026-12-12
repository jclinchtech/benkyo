import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * BENKYO Shimatsu Neon Lakebase Postgres Schema (Drizzle ORM).
 * Security boundaries:
 * - Auth sessions/accounts live in Neon Auth's managed `neon_auth` schema;
 *   `public.users` holds durable app profiles, RBAC, and account lifecycle state.
 * - No hard account deletes: users track explicit lifecycle & retention states.
 * - exerciseAnswerKeys is isolated in its own server-only table.
 * - paymentTransactions & webhookEvents enforce idempotency and replay protection.
 */

export const users = pgTable("users", {
  id: text("id").primaryKey(), // Matches neon_auth.user.id
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: text("role").notNull().default("learner"), // learner | content_author | admin | superadmin
  placementDay: integer("placement_day").notNull().default(1),
  accountStatus: text("account_status").notNull().default("active"), // active | suspended | locked | deactivated | closed | restricted_retention | anonymized | purged
  visibilityStatus: text("visibility_status").notNull().default("visible"),
  deactivatedAt: timestamp("deactivated_at", { withTimezone: true }),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  restrictedAt: timestamp("restricted_at", { withTimezone: true }),
  anonymizedAt: timestamp("anonymized_at", { withTimezone: true }),
  retentionUntil: timestamp("retention_until", { withTimezone: true }),
  legalHoldUntil: timestamp("legal_hold_until", { withTimezone: true }),
  deactivationReason: text("deactivation_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const accountLifecycleEvents = pgTable("account_lifecycle_events", {
  id: serial("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  previousStatus: text("previous_status").notNull(),
  nextStatus: text("next_status").notNull(),
  actorId: text("actor_id").notNull(),
  reason: text("reason").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    actorId: text("actor_id").notNull(),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("audit_logs_actor_idx").on(table.actorId)]
);

/** Server-authoritative product catalog for Paystack & Flutterwave unlocks. */
export const products = pgTable("products", {
  id: text("id").primaryKey(), // e.g. "full_course_60d"
  title: text("title").notNull(),
  priceNgnKobo: integer("price_ngn_kobo").notNull(),
  priceUsdCents: integer("price_usd_cents").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Server-authoritative feature flags & launch promo policy managed via Admin Dashboard. */
export const platformSettings = pgTable("platform_settings", {
  key: text("key").primaryKey(), // e.g. "billing_policy"
  paywallEnabled: boolean("paywall_enabled").notNull().default(false),
  launchPromoLabel: text("launch_promo_label")
    .notNull()
    .default("Launch Open Access - First 3 Months Free (Days 1-60)"),
  updatedByUserId: text("updated_by_user_id"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const paymentTransactions = pgTable(
  "payment_transactions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    provider: text("provider").notNull(), // paystack | flutterwave
    reference: text("reference").notNull().unique(),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    amountMinor: integer("amount_minor").notNull(),
    currency: text("currency").notNull(),
    status: text("status").notNull().default("pending"), // pending | verified | failed | refunded
    providerPayload: jsonb("provider_payload").$type<Record<string, unknown>>(),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("payment_tx_user_idx").on(table.userId)]
);

export const webhookEvents = pgTable(
  "webhook_events",
  {
    id: serial("id").primaryKey(),
    provider: text("provider").notNull(),
    providerEventId: text("provider_event_id").notNull(),
    signatureValid: boolean("signature_valid").notNull(),
    payloadHash: text("payload_hash").notNull(),
    processedAt: timestamp("processed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("webhook_provider_event_uidx").on(table.provider, table.providerEventId)]
);

export const userEntitlements = pgTable(
  "user_entitlements",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    scope: text("scope").notNull(), // full_programme
    sourceTransactionId: text("source_transaction_id").references(() => paymentTransactions.id),
    status: text("status").notNull().default("active"), // active | revoked
    grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
  },
  (table) => [index("entitlement_user_idx").on(table.userId)]
);

export const modules = pgTable("modules", {
  id: serial("id").primaryKey(),
  moduleNumber: integer("module_number").notNull().unique(),
  title: text("title").notNull(),
  theme: text("theme").notNull(),
  startDay: integer("start_day").notNull(),
  endDay: integer("end_day").notNull(),
});

export const lessons = pgTable("lessons", {
  id: serial("id").primaryKey(),
  moduleId: integer("module_id")
    .notNull()
    .references(() => modules.id),
  dayNumber: integer("day_number").notNull().unique(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  isFreeTier: boolean("is_free_tier").notNull().default(false),
  isCheckpoint: boolean("is_checkpoint").notNull().default(false),
  estimatedMinutes: integer("estimated_minutes").notNull().default(20),
  objectivesJson: jsonb("objectives_json").$type<string[]>().notNull().default([]),
  scriptFocusJson: jsonb("script_focus_json").$type<Record<string, unknown>>().notNull().default({}),
  corePatternJson: jsonb("core_pattern_json").$type<Record<string, unknown>>().notNull().default({}),
  roleplayJson: jsonb("roleplay_json").$type<Record<string, unknown>>().notNull().default({}),
  pronunciationFocus: text("pronunciation_focus").notNull().default(""),
  voiceoverScript: text("voiceover_script").notNull().default(""),
  tagsJson: jsonb("tags_json").$type<string[]>().notNull().default([]),
  contentVersion: integer("content_version").notNull().default(1),
  publishStatus: text("publish_status").notNull().default("draft"),
});

export const scriptItems = pgTable("script_items", {
  id: text("id").primaryKey(),
  scriptType: text("script_type").notNull(), // hiragana | katakana | kanji
  character: text("character").notNull(),
  romaji: text("romaji").notNull(),
  rowLabel: text("row_label").notNull(),
  introducedDay: integer("introduced_day").notNull(),
  strokeCount: integer("stroke_count").notNull().default(1),
  mnemonics: text("mnemonics").notNull().default(""),
});

export const vocabularyItems = pgTable("vocabulary_items", {
  id: text("id").primaryKey(),
  lessonId: integer("lesson_id")
    .notNull()
    .references(() => lessons.id),
  sortOrder: integer("sort_order").notNull().default(0),
  japanese: text("japanese").notNull(),
  kana: text("kana").notNull(),
  romaji: text("romaji").notNull(),
  english: text("english").notNull(),
  partOfSpeech: text("part_of_speech").notNull().default("expression"),
  pitchAccent: text("pitch_accent").notNull().default(""),
});

export const grammarPatterns = pgTable("grammar_patterns", {
  id: text("id").primaryKey(),
  lessonId: integer("lesson_id")
    .notNull()
    .references(() => lessons.id),
  pattern: text("pattern").notNull(),
  functionSummary: text("function_summary").notNull(),
  explanation: text("explanation").notNull(),
  formality: text("formality").notNull().default("polite"),
  commonMistake: text("common_mistake").notNull().default(""),
});

export const dialogueTurns = pgTable("dialogue_turns", {
  id: text("id").primaryKey(),
  lessonId: integer("lesson_id")
    .notNull()
    .references(() => lessons.id),
  sequenceNumber: integer("sequence_number").notNull(),
  speaker: text("speaker").notNull(),
  japaneseText: text("japanese_text").notNull(),
  kanaText: text("kana_text").notNull(),
  romajiText: text("romaji_text").notNull(),
  englishText: text("english_text").notNull(),
});

export const exercises = pgTable("exercises", {
  id: text("id").primaryKey(),
  lessonId: integer("lesson_id")
    .notNull()
    .references(() => lessons.id),
  exerciseType: text("exercise_type").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  prompt: text("prompt").notNull(),
  choicesJson: jsonb("choices_json").$type<Array<{ id: string; label: string }>>(),
  configJson: jsonb("config_json").$type<Record<string, unknown>>().notNull().default({}),
});

/** Isolated server-only answer keys: never joined into client lesson queries. */
export const exerciseAnswerKeys = pgTable("exercise_answer_keys", {
  exerciseId: text("exercise_id")
    .primaryKey()
    .references(() => exercises.id),
  canonicalAnswer: text("canonical_answer").notNull(),
  acceptedAlternativesJson: jsonb("accepted_alternatives_json").$type<string[]>().notNull().default([]),
  explanation: text("explanation").notNull(),
  commonMistakeFeedbackJson: jsonb("common_mistake_feedback_json")
    .$type<Record<string, string>>()
    .notNull()
    .default({}),
});

export const audioAssets = pgTable("audio_assets", {
  id: text("id").primaryKey(),
  lessonId: integer("lesson_id")
    .notNull()
    .references(() => lessons.id),
  assetType: text("asset_type").notNull(),
  itemKey: text("item_key").notNull(),
  languageCode: text("language_code").notNull(),
  voiceProvider: text("voice_provider").notNull(),
  voiceId: text("voice_id").notNull(),
  r2Key: text("r2_key").notNull(),
  durationMs: integer("duration_ms").notNull().default(0),
  contentHash: text("content_hash").notNull(),
  contentVersion: integer("content_version").notNull().default(1),
  qaStatus: text("qa_status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userLessonProgress = pgTable(
  "user_lesson_progress",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    lessonId: integer("lesson_id")
      .notNull()
      .references(() => lessons.id),
    status: text("status").notNull().default("not_started"),
    voiceCompleted: boolean("voice_completed").notNull().default(false),
    textCompleted: boolean("text_completed").notNull().default(false),
    qaCompleted: boolean("qa_completed").notNull().default(false),
    exitCheckPassed: boolean("exit_check_passed").notNull().default(false),
    lastActivityAt: timestamp("last_activity_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("user_lesson_uidx").on(table.userId, table.lessonId)]
);

export const fsrsCards = pgTable(
  "fsrs_cards",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    itemType: text("item_type").notNull(), // vocab | grammar | script
    itemId: text("item_id").notNull(),
    skillAxis: text("skill_axis").notNull(), // listening | reading | recall | speaking
    stability: doublePrecision("stability").notNull().default(0),
    difficulty: doublePrecision("difficulty").notNull().default(0),
    scheduledDays: integer("scheduled_days").notNull().default(0),
    learningSteps: integer("learning_steps").notNull().default(0),
    reps: integer("reps").notNull().default(0),
    lapses: integer("lapses").notNull().default(0),
    state: text("state").notNull().default("new"),
    schedulerVersion: text("scheduler_version").notNull().default("ts-fsrs-v6"),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull().defaultNow(),
    lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("fsrs_user_item_axis_uidx").on(
      table.userId,
      table.itemType,
      table.itemId,
      table.skillAxis
    ),
    index("fsrs_due_idx").on(table.userId, table.dueAt),
  ]
);

export const speakingAttempts = pgTable("speaking_attempts", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  lessonId: integer("lesson_id")
    .notNull()
    .references(() => lessons.id),
  promptKey: text("prompt_key").notNull(),
  r2ObjectKey: text("r2_object_key").notNull(),
  transcript: text("transcript"),
  rubricScoresJson: jsonb("rubric_scores_json").$type<Record<string, number>>(),
  selfReviewed: boolean("self_reviewed").notNull().default(false),
  retentionExpiresAt: timestamp("retention_expires_at", { withTimezone: true }).notNull(),
  purgedAt: timestamp("purged_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const aiRoleplaySessions = pgTable("ai_roleplay_sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  lessonId: integer("lesson_id")
    .notNull()
    .references(() => lessons.id),
  unlockedDayCap: integer("unlocked_day_cap").notNull(),
  status: text("status").notNull().default("active"),
  turnCount: integer("turn_count").notNull().default(0),
  finalRubricJson: jsonb("final_rubric_json").$type<Record<string, number>>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const aiRoleplayTurns = pgTable("ai_roleplay_turns", {
  id: serial("id").primaryKey(),
  sessionId: text("session_id")
    .notNull()
    .references(() => aiRoleplaySessions.id),
  turnNumber: integer("turn_number").notNull(),
  role: text("role").notNull(), // assistant | user
  japaneseText: text("japanese_text").notNull(),
  kanaText: text("kana_text"),
  englishHint: text("english_hint"),
  correctionNote: text("correction_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const lessonQaThreads = pgTable("lesson_qa_threads", {
  id: text("id").primaryKey(),
  lessonId: integer("lesson_id")
    .notNull()
    .references(() => lessons.id),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  title: text("title").notNull(),
  body: text("body").notNull(),
  isPinnedFaq: boolean("is_pinned_faq").notNull().default(false),
  status: text("status").notNull().default("open"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const lessonQaReplies = pgTable("lesson_qa_replies", {
  id: text("id").primaryKey(),
  threadId: text("thread_id")
    .notNull()
    .references(() => lessonQaThreads.id),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  isVerifiedAnswer: boolean("is_verified_answer").notNull().default(false),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Product-direction & learner personalization survey answers collected during
 * auth/onboarding (linked to userId upon sign-up/sign-in or anonymousToken beforehand).
 */
export const userOnboardingProfiles = pgTable(
  "user_onboarding_profiles",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .unique()
      .references(() => users.id, { onDelete: "restrict" }),
    anonymousToken: text("anonymous_token").unique(),
    primaryGoal: text("primary_goal").notNull(),
    reasonNote: text("reason_note").notNull().default(""),
    experienceLevel: text("experience_level").notNull(),
    scriptComfort: text("script_comfort").notNull(),
    preferredFocus: text("preferred_focus").notNull(),
    dailyMinutesTarget: integer("daily_minutes_target").notNull().default(15),
    discoverySource: text("discovery_source").notNull().default("direct_other"),
    recommendedDay: integer("recommended_day").notNull().default(1),
    completedAt: timestamp("completed_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("onboarding_goal_idx").on(table.primaryGoal)]
);

/** Shared database-backed fixed-window rate limits (serverless-safe fallback when Redis unavailable). */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
});

/** Acquisition & preview-to-signup funnel analytics events for /admin telemetry. */
export const funnelEvents = pgTable(
  "funnel_events",
  {
    id: serial("id").primaryKey(),
    eventType: text("event_type").notNull(),
    visitorHash: text("visitor_hash"),
    userId: text("user_id").references(() => users.id, { onDelete: "restrict" }),
    dayNumber: integer("day_number"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("funnel_type_created_idx").on(table.eventType, table.createdAt),
    index("funnel_visitor_type_idx").on(table.visitorHash, table.eventType),
  ]
);
