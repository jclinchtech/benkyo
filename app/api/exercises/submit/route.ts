import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getBillingPolicy } from "@/db/queries";
import { getActiveUserSession } from "@/lib/auth/session";
import { gradeExerciseSubmission } from "@/lib/grader/evaluate";
import { canAccessLearningDay } from "@/lib/learning-access";

const submitSchema = z.object({
  exerciseId: z.string().min(1).max(120),
  answer: z.string().min(1).max(300),
});

/**
 * Server-side exercise grader.
 * Enforces day-level entitlement before querying isolated exercise_answer_keys.
 */
export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = submitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid submission payload" }, { status: 400 });
  }

  const db = getDb();
  const [exerciseRow] = await db
    .select({
      id: schema.exercises.id,
      dayNumber: schema.lessons.dayNumber,
    })
    .from(schema.exercises)
    .innerJoin(schema.lessons, eq(schema.exercises.lessonId, schema.lessons.id))
    .where(and(eq(schema.exercises.id, parsed.data.exerciseId), eq(schema.lessons.publishStatus, "published")))
    .limit(1);

  if (!exerciseRow) {
    return NextResponse.json({ error: "Exercise not found" }, { status: 404 });
  }

  const [session, policy] = await Promise.all([getActiveUserSession(), getBillingPolicy()]);
  if (session && session.accountStatus !== "active") {
    return NextResponse.json({ error: "Account is inactive" }, { status: 403 });
  }
  if (
    !canAccessLearningDay(
      exerciseRow.dayNumber,
      Boolean(session),
      Boolean(session?.hasActiveEntitlement),
      policy.paywallEnabled
    )
  ) {
    return NextResponse.json({ error: "Upgrade required for this day" }, { status: 403 });
  }

  const [answerKey] = await db
    .select({
      canonicalAnswer: schema.exerciseAnswerKeys.canonicalAnswer,
      acceptedAlternativesJson: schema.exerciseAnswerKeys.acceptedAlternativesJson,
      explanation: schema.exerciseAnswerKeys.explanation,
      commonMistakeFeedbackJson: schema.exerciseAnswerKeys.commonMistakeFeedbackJson,
    })
    .from(schema.exerciseAnswerKeys)
    .where(eq(schema.exerciseAnswerKeys.exerciseId, exerciseRow.id))
    .limit(1);

  if (!answerKey) {
    return NextResponse.json({ error: "Answer key unavailable" }, { status: 500 });
  }

  const result = gradeExerciseSubmission(parsed.data.answer, {
    canonicalAnswer: answerKey.canonicalAnswer,
    acceptedAlternatives: answerKey.acceptedAlternativesJson,
    explanation: answerKey.explanation,
    commonMistakeFeedback: answerKey.commonMistakeFeedbackJson,
  });

  return NextResponse.json(result);
}
