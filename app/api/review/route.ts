import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getActiveUserSession } from "@/lib/auth/session";
import { isLeechCard, scheduleFsrsReview, type CardState, type ReviewRating } from "@/lib/fsrs";

const reviewSubmitSchema = z.object({
  cardId: z.number().int().positive(),
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
});

/**
 * Submit a ts-fsrs v6 spaced-repetition review rating (1=Again..4=Easy) for a learner's card.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const session = await getActiveUserSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to persist FSRS review progress" }, { status: 401 });
  }
  if (session.accountStatus !== "active") {
    return NextResponse.json({ error: "Account is inactive" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = reviewSubmitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review rating payload" }, { status: 400 });
  }

  const db = getDb();
  const [card] = await db
    .select()
    .from(schema.fsrsCards)
    .where(
      and(eq(schema.fsrsCards.id, parsed.data.cardId), eq(schema.fsrsCards.userId, session.userId))
    )
    .limit(1);

  if (!card) {
    return NextResponse.json({ error: "Review card not found" }, { status: 404 });
  }

  const state: CardState =
    card.state === "learning" || card.state === "review" || card.state === "relearning"
      ? card.state
      : "new";

  const scheduled = scheduleFsrsReview(
    {
      stability: card.stability,
      difficulty: card.difficulty,
      scheduledDays: card.scheduledDays,
      learningSteps: card.learningSteps,
      reps: card.reps,
      lapses: card.lapses,
      state,
      schedulerVersion: card.schedulerVersion,
      lastReviewedAt: card.lastReviewedAt,
      dueAt: card.dueAt,
    },
    parsed.data.rating as ReviewRating
  );

  await db
    .update(schema.fsrsCards)
    .set({
      stability: scheduled.next.stability,
      difficulty: scheduled.next.difficulty,
      scheduledDays: scheduled.next.scheduledDays,
      learningSteps: scheduled.next.learningSteps,
      reps: scheduled.next.reps,
      lapses: scheduled.next.lapses,
      state: scheduled.next.state,
      schedulerVersion: scheduled.next.schedulerVersion,
      lastReviewedAt: scheduled.next.lastReviewedAt,
      dueAt: scheduled.next.dueAt,
    })
    .where(eq(schema.fsrsCards.id, card.id));

  return NextResponse.json({
    ok: true,
    scheduledDays: scheduled.scheduledDays,
    intervalMinutes: scheduled.intervalMinutes,
    isLeech: isLeechCard(scheduled.next),
    nextDueAt: scheduled.next.dueAt.toISOString(),
  });
}
