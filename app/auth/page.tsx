import { AuthPanelClient } from "@/components/AuthPanelClient";
import { resolveUserResumeLesson } from "@/db/queries";
import { getActiveUserSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

interface AuthPageProps {
  searchParams: Promise<{ next?: string; mode?: string; previewDay?: string }>;
}

export default async function AuthPage({ searchParams }: AuthPageProps) {
  const [{ next, mode, previewDay }, session] = await Promise.all([
    searchParams,
    getActiveUserSession(),
  ]);
  const parsedPreview = previewDay ? Number.parseInt(previewDay, 10) : NaN;
  const validPreviewDay = parsedPreview === 1 || parsedPreview === 2 ? parsedPreview : null;

  let resumeDay = session?.placementDay ?? 1;
  if (session?.accountStatus === "active") {
    try {
      const resume = await resolveUserResumeLesson(session.userId, session.placementDay ?? 1);
      resumeDay = resume.dayNumber;
    } catch {
      resumeDay = session.placementDay ?? 1;
    }
  }

  return (
    <div className="py-2 sm:py-6">
      <AuthPanelClient
        nextPath={next ?? `/learn/${resumeDay}`}
        hasExplicitNext={Boolean(next)}
        initialMode={mode === "signup" ? "signup" : "signin"}
        previewDay={validPreviewDay}
        currentUser={
          session
            ? {
                email: session.email,
                name: session.name,
                role: session.role,
                accountStatus: session.accountStatus,
                hasCompletedOnboarding: session.hasCompletedOnboarding,
                placementDay: session.placementDay,
                resumeDay,
              }
            : null
        }
      />
    </div>
  );
}
