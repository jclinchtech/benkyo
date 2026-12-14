"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, MessageSquarePlus, Send } from "lucide-react";
import {
  SUGGESTION_CATEGORIES,
  SUGGESTION_CATEGORY_LABELS,
  SUGGESTION_STATUS_LABELS,
  type SuggestionCategory,
  type SuggestionStatus,
} from "@/lib/suggestions/shared";

export interface LearnerSuggestionItem {
  id: string;
  category: SuggestionCategory;
  title: string;
  details: string;
  pagePath: string;
  status: SuggestionStatus;
  adminNote: string | null;
  createdAt: string;
}

interface SuggestionBoxClientProps {
  isSignedIn: boolean;
  initialItems: LearnerSuggestionItem[];
}

export function SuggestionBoxClient({ isSignedIn, initialItems }: SuggestionBoxClientProps) {
  const [category, setCategory] = useState<SuggestionCategory>("feature");
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [pagePath, setPagePath] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [items, setItems] = useState<LearnerSuggestionItem[]>(initialItems);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          title,
          details,
          pagePath: pagePath.trim() || "/suggestions",
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        id?: string;
        createdAt?: string;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.id) {
        setError(data.error ?? "Unable to submit your suggestion right now.");
        return;
      }

      const createdItem: LearnerSuggestionItem = {
        id: data.id,
        category,
        title: title.trim(),
        details: details.trim(),
        pagePath: pagePath.trim() || "/suggestions",
        status: "new",
        adminNote: null,
        createdAt: data.createdAt ?? new Date().toISOString(),
      };

      setSubmittedId(data.id);
      if (isSignedIn) {
        setItems((prev) => [createdItem, ...prev]);
      }
      setTitle("");
      setDetails("");
      setPagePath("");
    } catch {
      setError("Network error while sending your suggestion. Please retry.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl p-6 sm:p-8 washi-card">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary)]/10 px-3 py-1 text-xs font-semibold text-[var(--primary)]">
            <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
            Learner Suggestion Box
          </span>
          <h1 className="mt-3 font-serif text-3xl font-bold text-[var(--text)]">
            Help shape what comes next on BENKYO
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
            Tell us what features, lessons, kana drills, audio improvements, or fixes you want
            added to the platform.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 max-w-2xl space-y-4">
          <div>
            <label
              htmlFor="suggestion-category"
              className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]"
            >
              What is this about?
            </label>
            <select
              id="suggestion-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as SuggestionCategory)}
              className="mt-1.5 min-h-[44px] w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            >
              {SUGGESTION_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {SUGGESTION_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="suggestion-title" className="block text-xs font-semibold text-[var(--text)]">
              Short summary
            </label>
            <input
              id="suggestion-title"
              type="text"
              required
              minLength={3}
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Add pitch accent markers to Day 3 vocabulary"
              className="mt-1.5 min-h-[44px] w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="suggestion-details"
                className="block text-xs font-semibold text-[var(--text)]"
              >
                What would you like added or improved?
              </label>
              <span className="text-[11px] text-[var(--text-muted)]">{details.length}/1200</span>
            </div>
            <textarea
              id="suggestion-details"
              required
              minLength={10}
              maxLength={1200}
              rows={4}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Share enough detail so we know how it would help your daily study."
              className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
            />
          </div>

          <div>
            <label htmlFor="suggestion-page" className="block text-xs font-semibold text-[var(--text)]">
              Lesson or page (optional)
            </label>
            <input
              id="suggestion-page"
              type="text"
              maxLength={120}
              value={pagePath}
              onChange={(e) => setPagePath(e.target.value)}
              placeholder="e.g. /learn/1 or Kana Lab"
              className="mt-1.5 min-h-[44px] w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3 text-xs font-medium text-[var(--danger)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {submittedId && !error && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-md border border-[var(--success)]/35 bg-[var(--success)]/10 p-3 text-xs text-[var(--text)]"
            >
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold text-[var(--success)]">
                  Suggestion received. Thank you for helping improve BENKYO.
                </p>
                <p className="mt-0.5 text-[var(--text-muted)]">Reference: {submittedId}</p>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60 btn-tactile"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{submitting ? "Sending..." : "Submit suggestion"}</span>
          </button>
        </form>
      </section>

      {isSignedIn && (
        <section className="rounded-2xl p-6 washi-card">
          <h2 className="text-base font-bold text-[var(--text)]">Your submitted suggestions</h2>
          {items.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              You have not submitted any suggestions yet.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--primary)]">
                      {SUGGESTION_CATEGORY_LABELS[item.category] ?? "Suggestion"}
                    </span>
                    <span className="rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text)]">
                      {SUGGESTION_STATUS_LABELS[item.status] ?? item.status}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-[var(--text)]">{item.title}</p>
                  <p className="mt-1 whitespace-pre-line text-xs text-[var(--text-muted)]">
                    {item.details}
                  </p>
                  {item.adminNote && (
                    <p className="mt-2 rounded bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs text-[var(--text)]">
                      <strong>Team note:</strong> {item.adminNote}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
