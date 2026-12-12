import crypto from "node:crypto";
import { eq, isNull } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { getActiveUserSession } from "@/lib/auth/session";
import { computeRecommendedDay, onboardingSurveySchema } from "@/lib/onboarding";

/**
 * Save learner onboarding motivation & personalization answers into Neon PostgreSQL
 * for both signed-in users and gradual-engagement guest learners (linked cleanly at /auth).
 */
export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = onboardingSurveySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please complete all required onboarding selections" }, { status: 400 });
  }

  const data = parsed.data;
  const recommendedDay = computeRecommendedDay(data.experienceLevel);
  const session = await getActiveUserSession();
  if (session && session.accountStatus !== "active") {
    return NextResponse.json({ error: "Account is inactive" }, { status: 403 });
  }
  const cookieStore = await cookies();
  let anonToken = cookieStore.get("benkyo_ob_token")?.value;
  if (!anonToken) {
    anonToken = crypto.randomUUID();
  }

  const db = getDb();
  const now = new Date();

  if (session && session.accountStatus === "active") {
    await db.transaction(async (tx) => {
      await tx
        .insert(schema.userOnboardingProfiles)
        .values({
          userId: session.userId,
          anonymousToken: anonToken,
          primaryGoal: data.primaryGoal,
          reasonNote: data.reasonNote,
          experienceLevel: data.experienceLevel,
          scriptComfort: data.scriptComfort,
          preferredFocus: data.preferredFocus,
          dailyMinutesTarget: data.dailyMinutesTarget,
          discoverySource: data.discoverySource,
          recommendedDay,
          completedAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: schema.userOnboardingProfiles.userId,
          set: {
            primaryGoal: data.primaryGoal,
            reasonNote: data.reasonNote,
            experienceLevel: data.experienceLevel,
            scriptComfort: data.scriptComfort,
            preferredFocus: data.preferredFocus,
            dailyMinutesTarget: data.dailyMinutesTarget,
            discoverySource: data.discoverySource,
            recommendedDay,
            updatedAt: now,
          },
        });

      await tx
        .update(schema.users)
        .set({ placementDay: recommendedDay, updatedAt: now })
        .where(eq(schema.users.id, session.userId));

      await tx.insert(schema.auditLogs).values({
        actorId: session.userId,
        action: "learner.onboarding.completed",
        targetType: "onboarding_profile",
        targetId: session.userId,
        metadata: {
          primaryGoal: data.primaryGoal,
          experienceLevel: data.experienceLevel,
          preferredFocus: data.preferredFocus,
          dailyMinutesTarget: data.dailyMinutesTarget,
          discoverySource: data.discoverySource,
          recommendedDay,
        },
      });
    });

    return NextResponse.json({
      ok: true,
      linkedToAccount: true,
      recommendedDay,
      scriptComfort: data.scriptComfort,
    });
  }

  if (!session && anonToken) {
    const [existingClaimed] = await db
      .select({ userId: schema.userOnboardingProfiles.userId })
      .from(schema.userOnboardingProfiles)
      .where(eq(schema.userOnboardingProfiles.anonymousToken, anonToken))
      .limit(1);

    if (existingClaimed && existingClaimed.userId !== null) {
      anonToken = crypto.randomUUID();
    }
  }

  await db.transaction(async (tx) => {
    await tx
      .insert(schema.userOnboardingProfiles)
      .values({
        userId: null,
        anonymousToken: anonToken,
        primaryGoal: data.primaryGoal,
        reasonNote: data.reasonNote,
        experienceLevel: data.experienceLevel,
        scriptComfort: data.scriptComfort,
        preferredFocus: data.preferredFocus,
        dailyMinutesTarget: data.dailyMinutesTarget,
        discoverySource: data.discoverySource,
        recommendedDay,
        completedAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: schema.userOnboardingProfiles.anonymousToken,
        setWhere: isNull(schema.userOnboardingProfiles.userId),
        set: {
          primaryGoal: data.primaryGoal,
          reasonNote: data.reasonNote,
          experienceLevel: data.experienceLevel,
          scriptComfort: data.scriptComfort,
          preferredFocus: data.preferredFocus,
          dailyMinutesTarget: data.dailyMinutesTarget,
          discoverySource: data.discoverySource,
          recommendedDay,
          updatedAt: now,
        },
      });

    await tx.insert(schema.auditLogs).values({
      actorId: "guest_learner",
      action: "learner.onboarding.completed_guest",
      targetType: "onboarding_profile",
      targetId: "guest_profile",
      metadata: {
        primaryGoal: data.primaryGoal,
        experienceLevel: data.experienceLevel,
        preferredFocus: data.preferredFocus,
        dailyMinutesTarget: data.dailyMinutesTarget,
        discoverySource: data.discoverySource,
        recommendedDay,
      },
    });
  });

  const response = NextResponse.json({
    ok: true,
    linkedToAccount: false,
    recommendedDay,
    scriptComfort: data.scriptComfort,
  });

  response.cookies.set("benkyo_ob_token", anonToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  });

  return response;
}
