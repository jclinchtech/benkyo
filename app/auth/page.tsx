import { AuthPanelClient } from "@/components/AuthPanelClient";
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

  return (
    <div className="py-2 sm:py-6">
      <AuthPanelClient
        nextPath={next ?? "/dashboard"}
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
              }
            : null
        }
      />
    </div>
  );
}
