import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getBillingPolicy } from "@/db/queries";
import { getActiveUserSession } from "@/lib/auth/session";
import {
  normalizeSequentialProgress,
  validateSequentialOrder,
} from "@/lib/curriculum/lesson-steps";
import { canAccessCurriculumDay } from "@/lib/payments/verify";

const progressUpdateSchema = z.object({
  dayNumber: z.number().int().min(1).max(365),
  voiceCompleted: z.boolean().optional(),
  textCompleted: z.boolean().optional(),
  qaCompleted: z.boolean().optional(),
  exitCheckPassed: z.boolean().optional(),
});

/**
 * Persist multimodal stage progress for authenticated active learners.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const session = await getActiveUserSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to save lesson progress" }, { status: 401 });
  }
  if (session.accountStatus !== "active") {
    return NextResponse.json({ error: "Account inactive" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = progressUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid progress payload" }, { status: 400 });
  }

  const policy = await getBillingPolicy();
  if (
    !canAccessCurriculumDay(
      parsed.data.dayNumber,
      session.hasActiveEntitlement,
      policy.paywallEnabled
    )
  ) {
    return NextResponse.json({ error: "Upgrade required for this day" }, { status: 403 });
  }

  const db = getDb();
  const [lesson] = await db
    .select({ id: schema.lessons.id })
    .from(schema.lessons)
    .where(and(eq(schema.lessons.dayNumber, parsed.data.dayNumber), eq(schema.lessons.publishStatus, "published")))
    .limit(1);

  if (!lesson) {
    return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
  }

  const [existing] = await db
    .select({
      voiceCompleted: schema.userLessonProgress.voiceCompleted,
      textCompleted: schema.userLessonProgress.textCompleted,
      qaCompleted: schema.userLessonProgress.qaCompleted,
      exitCheckPassed: schema.userLessonProgress.exitCheckPassed,
    })
    .from(schema.userLessonProgress)
    .where(
      and(
        eq(schema.userLessonProgress.userId, session.userId),
        eq(schema.userLessonProgress.lessonId, lesson.id)
      )
    )
    .limit(1);

  const existingFlags = {
    voiceCompleted: existing?.voiceCompleted ?? false,
    textCompleted: existing?.textCompleted ?? false,
    qaCompleted: existing?.qaCompleted ?? false,
    exitCheckPassed: existing?.exitCheckPassed ?? false,
  };

  const orderCheck = validateSequentialOrder(parsed.data, existingFlags);
  if (!orderCheck.valid) {
    return NextResponse.json({ error: orderCheck.error }, { status: 400 });
  }

  const normalized = normalizeSequentialProgress(parsed.data, existingFlags);
  const { voiceCompleted, textCompleted, qaCompleted, exitCheckPassed } = normalized;
  const status = exitCheckPassed
    ? "completed"
    : voiceCompleted || textCompleted || qaCompleted
      ? "in_progress"
      : "not_started";

  await db
    .insert(schema.userLessonProgress)
    .values({
      userId: session.userId,
      lessonId: lesson.id,
      status,
      voiceCompleted,
      textCompleted,
      qaCompleted,
      exitCheckPassed,
      lastActivityAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [schema.userLessonProgress.userId, schema.userLessonProgress.lessonId],
      set: {
        status,
        voiceCompleted,
        textCompleted,
        qaCompleted,
        exitCheckPassed,
        lastActivityAt: new Date(),
      },
    });

  return NextResponse.json({
    dayNumber: parsed.data.dayNumber,
    status,
    voiceCompleted,
    textCompleted,
    qaCompleted,
    exitCheckPassed,
  });
}
