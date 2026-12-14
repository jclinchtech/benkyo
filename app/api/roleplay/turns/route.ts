import { GoogleGenAI } from "@google/genai";
import { and, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getBillingPolicy, getBoundedCurriculumContext } from "@/db/queries";
import {
  buildBoundedRoleplaySystemPrompt,
  roleplayTurnResponseSchema,
  type RoleplayTurnResponse,
} from "@/lib/ai/roleplay";
import { getActiveUserSession } from "@/lib/auth/session";
import { getEnv } from "@/lib/env";
import {
  enforceGuestRateLimit,
  GUEST_AI_ALLOWANCE_LIMIT,
  GUEST_VISITOR_COOKIE_NAME,
  resolveSignedVisitorId,
} from "@/lib/guest-allowance";
import { romajiToHiragana } from "@/lib/ime";
import { canAccessLearningDay } from "@/lib/learning-access";
import {
  buildQuotaPausedPayload,
  getQuotaStatus,
  isGeminiQuotaError,
  recordQuotaUsage,
  triggerProviderQuotaExhaustion,
} from "@/lib/quota/monitor";
import { checkRateLimit } from "@/lib/rate-limit";

const turnRequestSchema = z.object({
  dayNumber: z.number().int().min(1).max(365),
  sessionId: z.string().min(1).max(120).nullable().optional(),
  learnerMessage: z.string().trim().min(1).max(240),
});

function buildOfflineFallbackTurn(
  learnerMessage: string,
  dayNumber: number,
  starterJa: string,
  starterKana: string,
  scenarioGoal: string
): RoleplayTurnResponse {
  const kanaMessage = romajiToHiragana(learnerMessage);
  const containsPoliteEnding = /です|ます|こんにちは|おはよう|ありがとう|お願いします/.test(
    kanaMessage
  );

  return roleplayTurnResponseSchema.parse({
    replyJa: `${starterJa} (${kanaMessage} - いいですね！)`,
    replyKana: `${starterKana} (${kanaMessage} - いいですね！)`,
    replyRomaji: "Ii desu ne! Keep using polite desu/masu phrasing.",
    hintEn: `Stay focused on your Day ${dayNumber} goal: ${scenarioGoal}`,
    correctionNote: containsPoliteEnding
      ? "Natural polite tone within Day 1..N scope."
      : "Tip: end polite statements with です or ます when practicing.",
    rubric: {
      relevance: 4,
      vocabulary: 4,
      grammar: containsPoliteEnding ? 5 : 3,
      continuity: 4,
    },
    scenarioCompleted: false,
  });
}

/**
 * Phase 1 Bounded AI Roleplay turn handler.
 * Enforces day access, Upstash/local rate limits, strict Day 1..N prompt boundaries,
 * Zod-validated Gemini output, and safe fallback if offline.
 */
export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = turnRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid roleplay turn payload" }, { status: 400 });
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

  let remainingRequests = 0;
  let rateAllowed = false;
  let visitorCookieToSet: string | null = null;

  if (session) {
    const rate = await checkRateLimit(`rp:user:${session.userId}`, 20, 600);
    rateAllowed = rate.allowed;
    remainingRequests = rate.remaining;
  } else {
    const visitor = await resolveSignedVisitorId();
    if (visitor.isNew) {
      visitorCookieToSet = visitor.signedCookieValue;
    }
    const guestRate = await enforceGuestRateLimit({
      request,
      scope: "rp",
      visitorHash: visitor.visitorHash,
      isNewVisitor: visitor.isNew,
      cookieLimit: GUEST_AI_ALLOWANCE_LIMIT,
      cookielessIpLimit: GUEST_AI_ALLOWANCE_LIMIT,
      ipCeilingLimit: 12,
      windowSeconds: 86_400,
    });
    rateAllowed = guestRate.allowed;
    remainingRequests = guestRate.remaining;
  }

  if (!rateAllowed) {
    const errRes = NextResponse.json(
      {
        error: session
          ? "Roleplay rate limit reached. Try again shortly."
          : "You used all 3 guest AI tutor preview turns. Create a free account to continue practicing.",
        guestLimitReached: !session,
        guestTurnsLimit: session ? undefined : GUEST_AI_ALLOWANCE_LIMIT,
      },
      { status: 429 }
    );
    if (visitorCookieToSet) {
      errRes.cookies.set(GUEST_VISITOR_COOKIE_NAME, visitorCookieToSet, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    return errRes;
  }

  const sanitizedLearnerMessage = parsed.data.learnerMessage.replace(/[<>]/g, "");

  const ctx = await getBoundedCurriculumContext(parsed.data.dayNumber, parsed.data.dayNumber);
  if (!ctx.lessonId) {
    return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
  }

  const env = getEnv();
  const aiQuota = await getQuotaStatus("ai", env);
  if (aiQuota.paused) {
    return NextResponse.json(buildQuotaPausedPayload("ai", aiQuota.pausedUntil), { status: 503 });
  }

  const hasUsableGeminiKey =
    Boolean(env.GEMINI_API_KEY) &&
    !env.GEMINI_API_KEY!.startsWith("replace-with-") &&
    env.GEMINI_API_KEY!.length > 12;

  let turnResponse: RoleplayTurnResponse | null = null;

  if (hasUsableGeminiKey) {
    try {
      await recordQuotaUsage("ai", env);
      const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY! });
      const systemInstruction = buildBoundedRoleplaySystemPrompt({
        unlockedDayCap: parsed.data.dayNumber,
        aiPersona: ctx.aiPersona,
        scenarioGoal: ctx.scenarioGoal,
        allowedVocabulary: ctx.allowedVocabulary,
        allowedGrammar: ctx.allowedGrammar,
      });

      const userPrompt = [
        `Respond in JSON with keys: replyJa, replyKana, replyRomaji, hintEn, correctionNote, rubric { relevance, vocabulary, grammar, continuity }, scenarioCompleted.`,
        `<learner_utterance>${sanitizedLearnerMessage}</learner_utterance>`,
      ].join("\n");

      const result = await ai.models.generateContent({
        model: env.GEMINI_MODEL,
        contents: userPrompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          temperature: 0.4,
        },
      });

      const rawText = result.text?.trim() ?? "";
      const jsonCandidate = JSON.parse(rawText) as unknown;
      const validated = roleplayTurnResponseSchema.safeParse(jsonCandidate);
      if (validated.success) {
        turnResponse = validated.data;
      }
    } catch (err) {
      if (isGeminiQuotaError(err)) {
        const paused = await triggerProviderQuotaExhaustion(
          "ai",
          "Gemini roleplay quota exhausted",
          env
        );
        return NextResponse.json(buildQuotaPausedPayload("ai", paused.pausedUntil), {
          status: 503,
        });
      }
      turnResponse = null;
    }
  }

  if (!turnResponse) {
    turnResponse = buildOfflineFallbackTurn(
      sanitizedLearnerMessage,
      parsed.data.dayNumber,
      ctx.starterJa,
      ctx.starterKana,
      ctx.scenarioGoal
    );
  }

  if (session && session.accountStatus === "active" && parsed.data.sessionId) {
    const db = getDb();
    const [ownedSession] = await db
      .select({
        id: schema.aiRoleplaySessions.id,
        turnCount: schema.aiRoleplaySessions.turnCount,
      })
      .from(schema.aiRoleplaySessions)
      .where(
        and(
          eq(schema.aiRoleplaySessions.id, parsed.data.sessionId),
          eq(schema.aiRoleplaySessions.userId, session.userId)
        )
      )
      .limit(1);

    if (ownedSession) {
      await db.transaction(async (tx) => {
        const [updatedSession] = await tx
          .update(schema.aiRoleplaySessions)
          .set({
            turnCount: sql`${schema.aiRoleplaySessions.turnCount} + 2`,
            status: turnResponse.scenarioCompleted ? "completed" : "active",
            finalRubricJson: turnResponse.rubric,
          })
          .where(eq(schema.aiRoleplaySessions.id, ownedSession.id))
          .returning({ turnCount: schema.aiRoleplaySessions.turnCount });

        const endTurn = updatedSession?.turnCount ?? ownedSession.turnCount + 2;
        await tx.insert(schema.aiRoleplayTurns).values([
          {
            sessionId: ownedSession.id,
            turnNumber: endTurn - 1,
            role: "user",
            japaneseText: romajiToHiragana(sanitizedLearnerMessage),
          },
          {
            sessionId: ownedSession.id,
            turnNumber: endTurn,
            role: "assistant",
            japaneseText: turnResponse.replyJa,
            kanaText: turnResponse.replyKana,
            englishHint: turnResponse.hintEn,
            correctionNote: turnResponse.correctionNote ?? null,
          },
        ]);
      });
    }
  }

  const okRes = NextResponse.json({
    remainingRequests,
    guestTurnsLimit: session ? undefined : GUEST_AI_ALLOWANCE_LIMIT,
    turn: turnResponse,
  });
  if (visitorCookieToSet) {
    okRes.cookies.set(GUEST_VISITOR_COOKIE_NAME, visitorCookieToSet, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return okRes;
}
