import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb, schema } from "@/db";
import { OnboardingWizardClient } from "@/components/OnboardingWizardClient";
import { getBillingPolicy } from "@/db/queries";
import { getActiveUserSession } from "@/lib/auth/session";
import type { OnboardingSurveyInput } from "@/lib/onboarding";

export const dynamic = "force-dynamic";

interface OnboardingPageProps {
  searchParams: Promise<{ previewDay?: string }>;
}

export default async function OnboardingPage({ searchParams }: OnboardingPageProps) {
  const [{ previewDay }, session, policy, cookieStore] = await Promise.all([
    searchParams,
    getActiveUserSession(),
    getBillingPolicy(),
    cookies(),
  ]);
  const anonToken = cookieStore.get("benkyo_ob_token")?.value;
  const parsedPreview = previewDay ? Number.parseInt(previewDay, 10) : NaN;
  const validPreviewDay = parsedPreview === 1 || parsedPreview === 2 ? parsedPreview : null;

  let initialProfile: Partial<OnboardingSurveyInput> | null = null;
  if (process.env.DATABASE_URL) {
    try {
      const db = getDb();
      const row = session
        ? (
            await db
              .select()
              .from(schema.userOnboardingProfiles)
              .where(eq(schema.userOnboardingProfiles.userId, session.userId))
              .limit(1)
          )[0]
        : anonToken
          ? (
              await db
                .select()
                .from(schema.userOnboardingProfiles)
                .where(eq(schema.userOnboardingProfiles.anonymousToken, anonToken))
                .limit(1)
            )[0]
          : undefined;

      if (row) {
        initialProfile = {
          primaryGoal: row.primaryGoal as OnboardingSurveyInput["primaryGoal"],
          reasonNote: row.reasonNote,
          experienceLevel: row.experienceLevel as OnboardingSurveyInput["experienceLevel"],
          scriptComfort: row.scriptComfort as OnboardingSurveyInput["scriptComfort"],
          preferredFocus: row.preferredFocus as OnboardingSurveyInput["preferredFocus"],
          dailyMinutesTarget: (
            row.dailyMinutesTarget === 10 ||
            row.dailyMinutesTarget === 20 ||
            row.dailyMinutesTarget === 30
              ? row.dailyMinutesTarget
              : 15
          ) as 10 | 15 | 20 | 30,
          discoverySource: row.discoverySource as OnboardingSurveyInput["discoverySource"],
        };
      }
    } catch {
      initialProfile = null;
    }
  }

  return (
    <div className="py-4">
      <OnboardingWizardClient
        isSignedIn={Boolean(session)}
        userName={session?.name ?? null}
        initialProfile={initialProfile}
        previewDayParam={validPreviewDay}
        launchPromoActive={!policy.paywallEnabled}
        hasActiveEntitlement={Boolean(session?.hasActiveEntitlement)}
      />
    </div>
  );
}
