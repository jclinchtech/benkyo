import { getActiveUserSession } from "@/lib/auth/session";
import { listUserSuggestions } from "@/lib/suggestions/queries";
import { SuggestionBoxClient } from "@/components/SuggestionBoxClient";
import { buildPageMetadata } from "@/lib/seo/site";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "Suggestion Box - Request Lessons & Features",
  description:
    "Suggest new Japanese phrases, pronunciation drills, Kana Lab tools, or study features for BENKYO Shimatsu.",
  path: "/suggestions",
});

export default async function SuggestionsPage() {
  const session = await getActiveUserSession();
  const initialItems =
    session && session.accountStatus === "active"
      ? await listUserSuggestions(session.userId)
      : [];

  return (
    <div className="mx-auto max-w-4xl py-2">
      <SuggestionBoxClient isSignedIn={Boolean(session)} initialItems={initialItems} />
    </div>
  );
}
