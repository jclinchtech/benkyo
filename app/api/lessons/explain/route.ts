import { GoogleGenAI } from "@google/genai";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getBillingPolicy, getBoundedCurriculumContext } from "@/db/queries";
import { buildBoundedChoiceExplanation } from "@/lib/ai/guren-coach";
import { getActiveUserSession } from "@/lib/auth/session";
import { getDayPreview } from "@/lib/curriculum/sample-lessons";
import { getEnv } from "@/lib/env";
import {
  enforceGuestRateLimit,
  resolveSignedVisitorId,
} from "@/lib/guest-allowance";
import { canAccessLearningDay } from "@/lib/learning-access";
import { checkRateLimit } from "@/lib/rate-limit";

const explainRequestSchema = z.object({
  exerciseId: z.string().min(1).max(120),
  selectedChoiceId: z.string().min(1).max(120),
});

/**
 * Bounded "Ask Guren why" explainer for wrong quiz choices.
 * Never reveals canonical answers prior to an actual submission; explains why the chosen option
 * misses today's Day 1..N Japanese rule.
 */
export async function POST(request: Request): Promise<NextResponse> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = explainRequestSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request parameters" }, { status: 400 });
  }

  const db = getDb();
  const [exerciseRow] = await db
    .select({
      id: schema.exercises.id,
      prompt: schema.exercises.prompt,
      choicesJson: schema.exercises.choicesJson,
      dayNumber: schema.lessons.dayNumber,
    })
    .from(schema.exercises)
    .innerJoin(schema.lessons, eq(schema.exercises.lessonId, schema.lessons.id))
    .where(
      and(
        eq(schema.exercises.id, parsed.data.exerciseId),
        eq(schema.lessons.publishStatus, "published")
      )
    )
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

  if (session) {
    const rate = await checkRateLimit(`guren:explain:user:${session.userId}`, 30, 3600);
    if (!rate.allowed) {
      return NextResponse.json({ error: "Please pause briefly before asking Guren again." }, { status: 429 });
    }
  } else {
    const visitor = await resolveSignedVisitorId();
    const guestRate = await enforceGuestRateLimit({
      request,
      scope: "explain",
      visitorHash: visitor.visitorHash,
      isNewVisitor: visitor.isNew,
      cookieLimit: 12,
      cookielessIpLimit: 8,
      ipCeilingLimit: 30,
      windowSeconds: 3600,
    });
    if (!guestRate.allowed) {
      return NextResponse.json(
        { error: "Guest coaching preview limit reached. Sign in free for unlimited Guren help." },
        { status: 429 }
      );
    }
  }

  const [answerKey] = await db
    .select({
      canonicalAnswer: schema.exerciseAnswerKeys.canonicalAnswer,
      explanation: schema.exerciseAnswerKeys.explanation,
      commonMistakeFeedbackJson: schema.exerciseAnswerKeys.commonMistakeFeedbackJson,
    })
    .from(schema.exerciseAnswerKeys)
    .where(eq(schema.exerciseAnswerKeys.exerciseId, exerciseRow.id))
    .limit(1);

  if (!answerKey) {
    return NextResponse.json({ error: "Explanation unavailable" }, { status: 500 });
  }

  const choices = Array.isArray(exerciseRow.choicesJson) ? exerciseRow.choicesJson : [];
  const selectedChoice = choices.find((c) => c.id === parsed.data.selectedChoiceId);
  if (!selectedChoice) {
    return NextResponse.json({ error: "Selected option not found for this exercise" }, { status: 400 });
  }
  const selectedLabel = selectedChoice.label;
  const specificMistakeNote =
    answerKey.commonMistakeFeedbackJson?.[parsed.data.selectedChoiceId] ??
    answerKey.commonMistakeFeedbackJson?.[selectedLabel] ??
    null;

  const preview = getDayPreview(exerciseRow.dayNumber);
  const fallbackExplanation = buildBoundedChoiceExplanation({
    dayNumber: exerciseRow.dayNumber,
    selectedLabel,
    canonicalAnswer: answerKey.canonicalAnswer,
    baseExplanation: answerKey.explanation,
    specificMistakeNote,
    coreJapanese: preview?.corePattern.japanese,
    coreRomaji: preview?.corePattern.romaji,
  });

  const env = getEnv();
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({ explanation: fallbackExplanation });
  }

  try {
    const bounded = await getBoundedCurriculumContext(
      exerciseRow.dayNumber,
      exerciseRow.dayNumber
    );
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      contents: [
        {
          role: "user",
          parts: [
            {
              text: [
                `You are Guren, the gentle Japanese beginner coach on BENKYO Shimatsu.`,
                `A Day ${exerciseRow.dayNumber} beginner picked "${selectedLabel}" on the question "${exerciseRow.prompt}".`,
                `Teaching note: ${answerKey.explanation}`,
                specificMistakeNote ? `Mistake clue: ${specificMistakeNote}` : "",
                `Allowed Day 1..${exerciseRow.dayNumber} vocabulary: ${bounded.allowedVocabulary.slice(0, 24).join(", ")}.`,
                `Allowed grammar: ${bounded.allowedGrammar.slice(0, 12).join(", ")}.`,
                `Write 2 concise, encouraging English sentences explaining WHY "${selectedLabel}" is not the best fit here and point them toward the right Day ${exerciseRow.dayNumber} polite Japanese pattern. Do NOT use em-dashes and do NOT introduce vocabulary beyond Day ${exerciseRow.dayNumber}.`,
              ]
                .filter(Boolean)
                .join("\n"),
            },
          ],
        },
      ],
      config: { temperature: 0.2 },
    });

    const text = response.text?.replace(/\u2014/g, " - ").trim();
    if (text && text.length >= 15 && text.length <= 500) {
      return NextResponse.json({ explanation: text });
    }
  } catch {
    // Gracefully fall back to deterministic Day 1..N explanation if Gemini is unavailable
  }

  return NextResponse.json({ explanation: fallbackExplanation });
}
