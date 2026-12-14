import { getActiveUserSession } from "@/lib/auth/session";
import { listUserSuggestions } from "@/lib/suggestions/queries";
import { SuggestionBoxClient } from "@/components/SuggestionBoxClient";

export const dynamic = "force-dynamic";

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
