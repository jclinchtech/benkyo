import { sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { getEnv, type ServerEnv } from "@/lib/env";
import { dispatchQuotaAlerts, type QuotaScope, type QuotaThreshold } from "@/lib/alerts/notify";

export interface QuotaStatus {
  scope: QuotaScope;
  paused: boolean;
  pausedUntil: string | null;
  reason: string | null;
  usedCount: number;
  limitCount: number | null;
}

export function getUtcDateKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getNextUtcMidnight(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0));
}

export function getConfiguredDailyLimit(scope: QuotaScope, env: ServerEnv = getEnv()): number | null {
  return scope === "ai" ? (env.AI_DAILY_QUOTA_LIMIT ?? null) : (env.VOICE_DAILY_QUOTA_LIMIT ?? null);
}

/** Detect rate-limit / quota exhaustion responses across Gemini SDK and HTTP errors. */
export function isGeminiQuotaError(err: unknown): boolean {
  if (!err || typeof err !== "object") {
    const text = String(err ?? "").toLowerCase();
    return text.includes("429") || text.includes("resource_exhausted") || text.includes("quota");
  }
  const maybeErr = err as { status?: number; code?: number | string; message?: string };
  if (maybeErr.status === 429 || maybeErr.code === 429 || maybeErr.code === "RESOURCE_EXHAUSTED") {
    return true;
  }
  const msg = (maybeErr.message ?? "").toLowerCase();
  return (
    msg.includes("429") ||
    msg.includes("resource_exhausted") ||
    msg.includes("quota exceeded") ||
    msg.includes("ratelimitexceeded")
  );
}

async function upsertFixedCounter(key: string, resetAt: Date): Promise<number> {
  const db = getDb();
  const [row] = await db
    .insert(schema.rateLimits)
    .values({
      key,
      count: 1,
      resetAt,
    })
    .onConflictDoUpdate({
      target: schema.rateLimits.key,
      set: {
        count: sql`CASE WHEN ${schema.rateLimits.resetAt} <= now() THEN 1 ELSE ${schema.rateLimits.count} + 1 END`,
        resetAt: sql`CASE WHEN ${schema.rateLimits.resetAt} <= now() THEN ${resetAt} ELSE ${schema.rateLimits.resetAt} END`,
      },
    })
    .returning({ count: schema.rateLimits.count });

  return row?.count ?? 1;
}

/** Read whether a quota scope is currently paused or near its daily allowance. */
export async function getQuotaStatus(
  scope: QuotaScope,
  env: ServerEnv = getEnv(),
  now: Date = new Date()
): Promise<QuotaStatus> {
  const limitCount = getConfiguredDailyLimit(scope, env);
  const dateKey = getUtcDateKey(now);
  const pauseKey = `quota:paused:${scope}:${dateKey}`;
  const usageKey = `quota:usage:${scope}:${dateKey}`;

  if (!env.DATABASE_URL) {
    return {
      scope,
      paused: false,
      pausedUntil: null,
      reason: null,
      usedCount: 0,
      limitCount,
    };
  }

  try {
    const db = getDb();
    const rows = await db
      .select({
        key: schema.rateLimits.key,
        count: schema.rateLimits.count,
        resetAt: schema.rateLimits.resetAt,
      })
      .from(schema.rateLimits)
      .where(sql`${schema.rateLimits.key} IN (${pauseKey}, ${usageKey})`);

    const pauseRow = rows.find((r) => r.key === pauseKey && r.resetAt.getTime() > now.getTime());
    const usageRow = rows.find((r) => r.key === usageKey && r.resetAt.getTime() > now.getTime());
    const usedCount = usageRow?.count ?? 0;
    const pausedByLimit = limitCount !== null && usedCount >= limitCount;
    const paused = Boolean(pauseRow && pauseRow.count >= 1) || pausedByLimit;

    return {
      scope,
      paused,
      pausedUntil: paused
        ? (pauseRow?.resetAt ?? getNextUtcMidnight(now)).toISOString()
        : null,
      reason: paused
        ? `${scope === "ai" ? "AI tutor" : "Voice & audio"} allowance exhausted for ${dateKey}`
        : null,
      usedCount,
      limitCount,
    };
  } catch {
    // Fail open for quota telemetry lookups so transient DB issues don't hide normal feature routing.
    return {
      scope,
      paused: false,
      pausedUntil: null,
      reason: null,
      usedCount: 0,
      limitCount,
    };
  }
}

async function emitDeduplicatedQuotaAlert(params: {
  scope: QuotaScope;
  threshold: QuotaThreshold;
  dateKey: string;
  usedCount: number;
  limitCount: number | null;
  pausedUntil: Date | null;
  reason: string;
  env: ServerEnv;
}): Promise<boolean> {
  if (!params.env.DATABASE_URL) return false;

  const dedupKey = `quota:alert:${params.scope}:${params.threshold}:${params.dateKey}`;
  const resetAt = getNextUtcMidnight();

  try {
    const claimCount = await upsertFixedCounter(dedupKey, resetAt);
    if (claimCount > 1) {
      return false;
    }

    const pausedIso = params.pausedUntil ? params.pausedUntil.toISOString() : null;
    const delivery = await dispatchQuotaAlerts({
      scope: params.scope,
      threshold: params.threshold,
      dateKey: params.dateKey,
      usedCount: params.usedCount,
      limitCount: params.limitCount,
      pausedUntil: pausedIso,
      reason: params.reason,
      env: params.env,
    });

    const db = getDb();
    await db.insert(schema.auditLogs).values({
      actorId: "system:quota-monitor",
      action: params.threshold === "100%" ? "quota.exhausted.100" : "quota.warning.80",
      targetType: "quota",
      targetId: `${params.scope}:${params.dateKey}`,
      metadata: {
        scope: params.scope,
        threshold: params.threshold,
        dateKey: params.dateKey,
        usedCount: params.usedCount,
        limitCount: params.limitCount,
        pausedUntil: pausedIso,
        reason: params.reason,
        channels: delivery,
      },
    });

    return true;
  } catch {
    return false;
  }
}

/**
 * Increment daily usage for `scope`, emit a deduplicated 80% early warning when a limit
 * is configured, and pause + emit a deduplicated 100% exhaustion alert once exhausted.
 */
export async function recordQuotaUsage(
  scope: QuotaScope,
  env: ServerEnv = getEnv(),
  now: Date = new Date()
): Promise<QuotaStatus & { thresholdCrossed: QuotaThreshold | null }> {
  const limitCount = getConfiguredDailyLimit(scope, env);
  const dateKey = getUtcDateKey(now);
  const nextMidnight = getNextUtcMidnight(now);

  if (!env.DATABASE_URL) {
    return {
      scope,
      paused: false,
      pausedUntil: null,
      reason: null,
      usedCount: 0,
      limitCount,
      thresholdCrossed: null,
    };
  }

  try {
    const usedCount = await upsertFixedCounter(`quota:usage:${scope}:${dateKey}`, nextMidnight);
    if (limitCount === null) {
      return {
        scope,
        paused: false,
        pausedUntil: null,
        reason: null,
        usedCount,
        limitCount: null,
        thresholdCrossed: null,
      };
    }

    const ratio = usedCount / limitCount;
    if (ratio >= 1) {
      await upsertFixedCounter(`quota:paused:${scope}:${dateKey}`, nextMidnight);
      await emitDeduplicatedQuotaAlert({
        scope,
        threshold: "100%",
        dateKey,
        usedCount,
        limitCount,
        pausedUntil: nextMidnight,
        reason: `Configured daily limit (${usedCount}/${limitCount}) reached`,
        env,
      });

      return {
        scope,
        paused: true,
        pausedUntil: nextMidnight.toISOString(),
        reason: `Daily quota (${usedCount}/${limitCount}) reached`,
        usedCount,
        limitCount,
        thresholdCrossed: "100%",
      };
    }

    if (ratio >= 0.8) {
      await emitDeduplicatedQuotaAlert({
        scope,
        threshold: "80%",
        dateKey,
        usedCount,
        limitCount,
        pausedUntil: null,
        reason: `Usage crossed 80% threshold (${usedCount}/${limitCount})`,
        env,
      });

      return {
        scope,
        paused: false,
        pausedUntil: null,
        reason: null,
        usedCount,
        limitCount,
        thresholdCrossed: "80%",
      };
    }

    return {
      scope,
      paused: false,
      pausedUntil: null,
      reason: null,
      usedCount,
      limitCount,
      thresholdCrossed: null,
    };
  } catch {
    return {
      scope,
      paused: false,
      pausedUntil: null,
      reason: null,
      usedCount: 0,
      limitCount,
      thresholdCrossed: null,
    };
  }
}

/**
 * Trigger an immediate feature pause and deduplicated 100% exhaustion alert when an
 * upstream provider rejects requests with HTTP 429 / RESOURCE_EXHAUSTED.
 */
export async function triggerProviderQuotaExhaustion(
  scope: QuotaScope,
  detail: string,
  env: ServerEnv = getEnv(),
  now: Date = new Date()
): Promise<{ pausedUntil: string; alerted: boolean }> {
  const limitCount = getConfiguredDailyLimit(scope, env);
  const dateKey = getUtcDateKey(now);
  const nextMidnight = getNextUtcMidnight(now);
  const cooldownUntil = limitCount
    ? nextMidnight
    : new Date(Math.min(nextMidnight.getTime(), now.getTime() + 60 * 60 * 1000));

  if (env.DATABASE_URL) {
    try {
      await upsertFixedCounter(`quota:paused:${scope}:${dateKey}`, cooldownUntil);
    } catch {
      // Non-fatal fallback
    }
  }

  const alerted = await emitDeduplicatedQuotaAlert({
    scope,
    threshold: "100%",
    dateKey,
    usedCount: limitCount ?? 0,
    limitCount,
    pausedUntil: cooldownUntil,
    reason: detail.slice(0, 180),
    env,
  });

  return {
    pausedUntil: cooldownUntil.toISOString(),
    alerted,
  };
}

/** Build user-facing paused payload and preserved learning alternatives. */
export function buildQuotaPausedPayload(scope: QuotaScope, resetAt: string | null) {
  if (scope === "ai") {
    return {
      quotaPaused: true,
      pausedFeature: "ai_tutor" as const,
      error:
        "Guren live AI conversation is temporarily paused because today's AI allowance has been reached. You can still complete Listen, Model Dialogue, Kana & Writing practice, the Quick Check Quiz, and Lesson Q&A.",
      alternatives: [
        "Play Listen & Model Dialogue tracks",
        "Complete Kana & Writing Stroke Lab",
        "Pass the Quick Check Quiz & Lesson Q&A",
      ],
      resetAt,
    };
  }

  return {
    quotaPaused: true,
    pausedFeature: "voice" as const,
    error:
      "AI voice quota is temporarily paused because today's voice allowance has been reached. Use the 'No mic? Self-check' option, browser speech playback, and written kana/romaji notes to keep learning.",
    alternatives: [
      "Use the No-Mic Self-Check option to complete Step 1",
      "Use built-in device speech & written kana/romaji dialogue",
      "Continue to Step 2 (Read & Write) and Step 3 (Practice)",
    ],
    resetAt,
  };
}
