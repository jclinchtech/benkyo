import { ReviewQueueClient } from "@/components/ReviewQueueClient";
import { getReviewQueueForSession } from "@/db/queries";
import { getActiveUserSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function ReviewPage() {
  const session = await getActiveUserSession();
  if (session && session.accountStatus !== "active") {
    return (
      <section className="mx-auto max-w-xl rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 text-center">
        <h1 className="text-xl font-bold text-[var(--text)]">Account Inactive</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Your account status is currently <strong>{session.accountStatus}</strong>. Spaced
          repetition review is disabled until your account is active.
        </p>
      </section>
    );
  }
  const deck = await getReviewQueueForSession(session?.userId ?? null);

  return <ReviewQueueClient initialCards={deck.cards} persisted={deck.persisted} />;
}
