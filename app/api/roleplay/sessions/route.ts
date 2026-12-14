import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getBillingPolicy, getBoundedCurriculumContext } from "@/db/queries";
import { getActiveUserSession } from "@/lib/auth/session";
import { canAccessLearningDay } from "@/lib/learning-access";

const createSessionSchema = z.object({
  dayNumber: z.number().int().min(1).max(365),
});

/**
 * Initialize a Phase 1 AI Roleplay session bounded strictly to unlocked Day 1..N curriculum.
 * Persists to ai_roleplay_sessions when signed in; returns ephemeral preview session otherwise.
 */
export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid day number" }, { status: 400 });
  }

  const [session, policy] = await Promise.all([getActiveUserSession(), getBillingPolicy()]);
  if (session && session.accountStatus !== "active") {
    return NextResponse.json({ error: "Account is inactive" }, { status: 403 });
  }
  if (
    !canAccessLearningDay(
      parsed.data.dayNumber,
      Boolean(session),
      Boolean(session?.hasActiveEntitlement),
      policy.paywallEnabled
    )
  ) {
    return NextResponse.json({ error: "Upgrade required for this day" }, { status: 403 });
  }

  const ctx = await getBoundedCurriculumContext(parsed.data.dayNumber, parsed.data.dayNumber);
  if (!ctx.lessonId) {
    return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
  }

  if (session && session.accountStatus === "active") {
    const db = getDb();
    const sessionId = `rps_${crypto.randomUUID()}`;
    await db.transaction(async (tx) => {
      await tx.insert(schema.aiRoleplaySessions).values({
        id: sessionId,
        userId: session.userId,
        lessonId: ctx.lessonId!,
        unlockedDayCap: parsed.data.dayNumber,
        status: "active",
        turnCount: 1,
      });

      await tx.insert(schema.aiRoleplayTurns).values({
        sessionId,
        turnNumber: 1,
        role: "assistant",
        japaneseText: ctx.starterJa,
        kanaText: ctx.starterKana,
        englishHint: ctx.starterEn,
      });
    });

    return NextResponse.json({
      sessionId,
      persisted: true,
      unlockedDayCap: parsed.data.dayNumber,
      aiPersona: ctx.aiPersona,
      scenarioGoal: ctx.scenarioGoal,
      starterTurn: {
        replyJa: ctx.starterJa,
        replyKana: ctx.starterKana,
        englishHint: ctx.starterEn,
      },
    });
  }

  return NextResponse.json({
    sessionId: null,
    persisted: false,
    unlockedDayCap: parsed.data.dayNumber,
    aiPersona: ctx.aiPersona,
    scenarioGoal: ctx.scenarioGoal,
    starterTurn: {
      replyJa: ctx.starterJa,
      replyKana: ctx.starterKana,
      englishHint: ctx.starterEn,
    },
  });
}
