import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getBillingPolicy } from "@/db/queries";
import { getActiveUserSession } from "@/lib/auth/session";
import { canAccessCurriculumDay } from "@/lib/payments/verify";
import { checkRateLimit } from "@/lib/rate-limit";

const createThreadSchema = z.object({
  dayNumber: z.number().int().min(1).max(365),
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().min(5).max(800),
});

/**
 * Post a lesson-anchored learner question (authenticated active learners only).
 */
export async function POST(request: Request): Promise<NextResponse> {
  const session = await getActiveUserSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to post a lesson question" }, { status: 401 });
  }
  if (session.accountStatus !== "active") {
    return NextResponse.json({ error: "Account is inactive" }, { status: 403 });
  }

  const rate = await checkRateLimit(`qa:${session.userId}`, 15, 3600);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Question posting limit reached. Try again shortly." }, { status: 429 });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createThreadSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide a concise question title (3+ chars) and details (5+ chars)." },
      { status: 400 }
    );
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

  const threadId = `qa_${crypto.randomUUID()}`;
  const now = new Date();
  await db.transaction(async (tx) => {
    await tx.insert(schema.lessonQaThreads).values({
      id: threadId,
      lessonId: lesson.id,
      userId: session.userId,
      title: parsed.data.title,
      body: parsed.data.body,
      isPinnedFaq: false,
      status: "open",
      createdAt: now,
    });

    await tx.insert(schema.auditLogs).values({
      actorId: session.userId,
      action: "lesson.qa.posted",
      targetType: "lesson_qa_thread",
      targetId: threadId,
      metadata: { dayNumber: parsed.data.dayNumber },
    });
  });

  return NextResponse.json({
    thread: {
      id: threadId,
      title: parsed.data.title,
      body: parsed.data.body,
      authorName: session.name,
      isPinnedFaq: false,
      status: "open",
      createdAt: now.toISOString(),
    },
  });
}
