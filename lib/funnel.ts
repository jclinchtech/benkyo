import { and, eq, gte, or } from "drizzle-orm";
import { getDb, schema } from "@/db";

export const FUNNEL_EVENT_TYPES = [
  "guest_lesson_started",
  "preview_signup_completed",
  "direct_signup_completed",
  "unattributed_signup_completed",
  "post_preview_learning_started",
  "returning_signin",
] as const;

export type FunnelEventType = (typeof FUNNEL_EVENT_TYPES)[number];

/** Determine if an anonymous visitor cookie previously started a Day 1-2 guest lesson. */
export async function hasVisitorPreviewed(visitorHash: string): Promise<boolean | null> {
  if (!process.env.DATABASE_URL || !visitorHash) return null;
  try {
    const db = getDb();
    const [row] = await db
      .select({ id: schema.funnelEvents.id })
      .from(schema.funnelEvents)
      .where(
        and(
          eq(schema.funnelEvents.eventType, "guest_lesson_started"),
          eq(schema.funnelEvents.visitorHash, visitorHash)
        )
      )
      .limit(1);
    return Boolean(row);
  } catch {
    return null;
  }
}

/** Determine whether an authenticated user converted from a guest Day 1-2 preview. */
export async function hasUserConvertedFromPreview(
  userId: string,
  visitorHash?: string | null
): Promise<boolean> {
  if (!process.env.DATABASE_URL || !userId) return false;
  try {
    const db = getDb();
    const condition = visitorHash
      ? or(
          and(
            eq(schema.funnelEvents.eventType, "preview_signup_completed"),
            eq(schema.funnelEvents.userId, userId)
          ),
          and(
            eq(schema.funnelEvents.eventType, "guest_lesson_started"),
            eq(schema.funnelEvents.visitorHash, visitorHash)
          )
        )
      : and(
          eq(schema.funnelEvents.eventType, "preview_signup_completed"),
          eq(schema.funnelEvents.userId, userId)
        );

    const [row] = await db
      .select({ id: schema.funnelEvents.id })
      .from(schema.funnelEvents)
      .where(condition)
      .limit(1);
    return Boolean(row);
  } catch {
    return false;
  }
}

/** Record acquisition & preview-to-signup funnel analytics idempotently where appropriate. */
export async function recordFunnelEvent(params: {
  eventType: FunnelEventType;
  visitorHash?: string | null;
  userId?: string | null;
  dayNumber?: number | null;
}): Promise<boolean> {
  if (!process.env.DATABASE_URL) return false;

  try {
    const db = getDb();

    if (params.eventType === "guest_lesson_started" && params.visitorHash) {
      const [existing] = await db
        .select({ id: schema.funnelEvents.id })
        .from(schema.funnelEvents)
        .where(
          and(
            eq(schema.funnelEvents.eventType, "guest_lesson_started"),
            eq(schema.funnelEvents.visitorHash, params.visitorHash),
            params.dayNumber !== undefined && params.dayNumber !== null
              ? eq(schema.funnelEvents.dayNumber, params.dayNumber)
              : undefined
          )
        )
        .limit(1);
      if (existing) return false;
    }

    if (
      (params.eventType === "preview_signup_completed" ||
        params.eventType === "direct_signup_completed" ||
        params.eventType === "unattributed_signup_completed" ||
        params.eventType === "post_preview_learning_started") &&
      params.userId
    ) {
      const [existing] = await db
        .select({ id: schema.funnelEvents.id })
        .from(schema.funnelEvents)
        .where(
          and(
            eq(schema.funnelEvents.eventType, params.eventType),
            eq(schema.funnelEvents.userId, params.userId)
          )
        )
        .limit(1);
      if (existing) return false;
    }

    if (params.eventType === "returning_signin" && params.userId) {
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      const [recentSignin] = await db
        .select({ id: schema.funnelEvents.id })
        .from(schema.funnelEvents)
        .where(
          and(
            eq(schema.funnelEvents.eventType, "returning_signin"),
            eq(schema.funnelEvents.userId, params.userId),
            gte(schema.funnelEvents.createdAt, oneHourAgo)
          )
        )
        .limit(1);
      if (recentSignin) return false;
    }

    await db.insert(schema.funnelEvents).values({
      eventType: params.eventType,
      visitorHash: params.visitorHash ?? null,
      userId: params.userId ?? null,
      dayNumber: params.dayNumber ?? null,
    });
    return true;
  } catch {
    return false;
  }
}
