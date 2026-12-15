"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Loader2,
  RotateCcw,
  Volume2,
} from "lucide-react";
import { GurenEmblem } from "@/components/GurenEmblem";
import {
  ShareProgressButton,
  SharePromptBanner,
} from "@/components/ShareProgressModal";
import { TimedFeedbackBanner } from "@/components/TimedFeedbackBanner";
import type { ReviewCardView } from "@/db/queries";
import { buildPreRecallReviewHint } from "@/lib/ai/guren-coach";
import { playJapaneseAudio } from "@/lib/audio/play-japanese";
import {
  formatFsrsIntervalLabel,
  isLeechCard,
  scheduleFsrsReview,
  type ReviewRating,
} from "@/lib/fsrs";

interface ReviewQueueClientProps {
  initialCards: ReviewCardView[];
  persisted: boolean;
}

const RATINGS: Array<{
  rating: ReviewRating;
  label: string;
  tone: string;
}> = [
  { rating: 1, label: "Again", tone: "border-[var(--danger)]/40 text-[var(--danger)]" },
  { rating: 2, label: "Hard", tone: "border-[var(--warning)]/40 text-[var(--warning)]" },
  { rating: 3, label: "Good", tone: "border-[var(--primary)]/40 text-[var(--primary)]" },
  { rating: 4, label: "Easy", tone: "border-[var(--success)]/40 text-[var(--success)]" },
];

/**
 * Interactive FSRS Spaced-Repetition Study Deck across listening, reading, recall, and speaking.
 */
export function ReviewQueueClient({ initialCards, persisted }: ReviewQueueClientProps) {
  const [cards, setCards] = useState<ReviewCardView[]>(initialCards);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [hintUsed, setHintUsed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [statusVariant, setStatusVariant] = useState<"success" | "error" | "info">("info");

  const currentCard = cards[currentIndex] ?? null;

  function speak(text: string) {
    void playJapaneseAudio(text, { rate: 0.9 });
  }

  function previewDays(card: ReviewCardView, rating: ReviewRating): string {
    const res = scheduleFsrsReview(
      {
        stability: card.stability,
        difficulty: card.difficulty,
        scheduledDays: card.scheduledDays,
        learningSteps: card.learningSteps,
        reps: card.reps,
        lapses: card.lapses,
        state: card.state,
        schedulerVersion: card.schedulerVersion,
        lastReviewedAt: card.lastReviewedAt ? new Date(card.lastReviewedAt) : null,
        dueAt: new Date(card.dueAt),
      },
      rating
    );
    return formatFsrsIntervalLabel(res.scheduledDays, res.intervalMinutes);
  }

  async function handleRate(rating: ReviewRating) {
    if (!currentCard || submitting) return;
    setSubmitting(true);
    setStatusNotice(null);

    try {
      if (persisted) {
        const res = await fetch("/api/review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cardId: currentCard.id, rating }),
        });
        const data = (await res.json()) as {
          scheduledDays?: number;
          intervalMinutes?: number;
          error?: string;
        };
        if (!res.ok) {
          setStatusVariant("error");
          setStatusNotice(data.error ?? "Unable to save review rating.");
          return;
        }
        const label = formatFsrsIntervalLabel(
          data.scheduledDays ?? 0,
          data.intervalMinutes ?? 10
        );
        setStatusVariant("success");
        setStatusNotice(`Saved: we will show this card again in ${label}.`);
      } else {
        setStatusVariant("info");
        setStatusNotice("Practice preview completed. Sign in to save your review schedule.");
      }

      setReviewedCount((prev) => prev + 1);
      setRevealed(false);
      setHintUsed(false);
      setCurrentIndex((prev) => prev + 1);
    } catch {
      setStatusVariant("error");
      setStatusNotice("Network error saving review.");
    } finally {
      setSubmitting(false);
    }
  }

  if (cards.length === 0) {
    return (
      <section className="mx-auto max-w-xl rounded-xl p-6 text-center washi-card">
        <h1 className="text-xl font-bold text-[var(--text)]">Smart Memory Review</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Complete a lesson in the 60-Day Path to add words to your spaced-repetition review deck.
        </p>
        <Link
          href="/learn/1"
          className="mt-4 inline-flex min-h-[44px] items-center rounded-md bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-white btn-tactile"
        >
          Start Day 1 Lesson
        </Link>
      </section>
    );
  }

  if (!currentCard) {
    return (
      <section className="mx-auto max-w-xl rounded-xl p-8 text-center washi-card animate-step-in">
        <CheckCircle2 className="mx-auto h-10 w-10 text-[var(--success)]" aria-hidden="true" />
        <h1 className="mt-3 text-2xl font-bold text-[var(--text)]">Review Session Complete</h1>
        <p className="mt-1.5 text-sm text-[var(--text-muted)]">
          You reviewed {reviewedCount} item(s) across listening, reading, and recall.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setCards(initialCards);
              setCurrentIndex(0);
              setReviewedCount(0);
              setRevealed(false);
              setHintUsed(false);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text)] btn-tactile"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Practice Deck Again</span>
          </button>
          <Link
            href="/learn"
            className="inline-flex min-h-[44px] items-center rounded-md bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-white btn-tactile"
          >
            Back to 60-Day Path
          </Link>
          <ShareProgressButton
            target={{
              kind: "progress",
              completedCount: 0,
              currentDay: 1,
              reviewCardCount: cards.length,
            }}
            label="Share Session"
            className="min-h-[44px] text-sm"
          />
        </div>
        <div className="mt-5 text-left">
          <SharePromptBanner
            promptKey={`review:${reviewedCount}:${cards.length}`}
            headline="Nice review session!"
            subtext={`You practiced ${reviewedCount} Japanese card${reviewedCount === 1 ? "" : "s"}. Want to share your progress?`}
            target={{
              kind: "progress",
              completedCount: 0,
              currentDay: 1,
              reviewCardCount: cards.length,
            }}
          />
        </div>
      </section>
    );
  }

  const leech = isLeechCard(currentCard);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <section className="rounded-xl p-5 washi-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
              Spaced Repetition ({persisted ? "Saved to Account" : "Preview Deck"})
            </p>
            <h1 className="mt-0.5 text-xl font-bold text-[var(--text)]">
              Smart Memory &amp; Recall Review
            </h1>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Reviews bring words back right before you forget them, based on how easy each card feels.
            </p>
          </div>
          <span className="rounded-md bg-[var(--surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--text)]">
            Card {currentIndex + 1} of {cards.length}
          </span>
        </div>
        {!persisted && (
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            Browsing as guest.{" "}
            <Link href="/auth?next=/review" className="font-semibold text-[var(--primary)] underline">
              Sign in
            </Link>{" "}
            to track card stability, lapses, and optimal intervals.
          </p>
        )}
      </section>

      <section
        key={currentCard.id}
        className="rounded-xl p-6 sm:p-8 washi-card animate-step-in"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded bg-[var(--surface-muted)] px-2.5 py-0.5 text-xs font-semibold uppercase text-[var(--primary)]">
              Axis: {currentCard.skillAxis}
            </span>
            <span className="rounded bg-[var(--bg)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-muted)]">
              State: {currentCard.state}
            </span>
            {leech && (
              <span className="inline-flex items-center gap-1 rounded bg-[var(--accent)]/10 px-2 py-0.5 text-xs font-semibold text-[var(--accent)]">
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                <span>Leech Drill</span>
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => speak(currentCard.frontJapanese)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-semibold text-[var(--primary)] btn-tactile"
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              <span>Listen</span>
            </button>
            <ShareProgressButton
              target={{
                kind: "card",
                frontJapanese: currentCard.frontJapanese,
                frontKana: currentCard.frontKana,
                frontRomaji: currentCard.frontRomaji,
                backEnglish: currentCard.backEnglish,
              }}
              label="Share Card"
              className="min-h-[38px]"
            />
          </div>
        </div>

        <div className="my-8 text-center">
          <p className="font-jp text-4xl font-bold text-[var(--text)] sm:text-5xl">
            {currentCard.frontJapanese}
          </p>
          {revealed && (
            <div className="mt-5 space-y-1.5 animate-step-in">
              {currentCard.frontKana && (
                <p className="font-jp text-base text-[var(--text-muted)]">
                  {currentCard.frontKana}
                </p>
              )}
              {currentCard.frontRomaji && (
                <p className="font-mono text-xs text-[var(--primary)]">{currentCard.frontRomaji}</p>
              )}
              <p className="pt-2 text-lg font-bold text-[var(--text)]">
                {currentCard.backEnglish}
              </p>
            </div>
          )}
        </div>

        {!revealed ? (
          <div className="space-y-3">
            {hintUsed && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-lg border border-[var(--primary)]/25 bg-[var(--surface-muted)] p-3 text-xs animate-step-in"
              >
                <GurenEmblem size="xs" state="speaking" className="mt-0.5" />
                <div>
                  <span className="block font-semibold text-[var(--primary)]">
                    Guren Recall Clue
                  </span>
                  <span className="text-[var(--text)]">
                    {buildPreRecallReviewHint({
                      frontJapanese: currentCard.frontJapanese,
                      frontKana: currentCard.frontKana,
                      frontRomaji: currentCard.frontRomaji,
                      skillAxis: currentCard.skillAxis,
                    })}
                  </span>
                </div>
              </div>
            )}
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  setHintUsed(true);
                  void playJapaneseAudio(currentCard.frontJapanese, { rate: 0.8 });
                }}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg)] px-4 py-2.5 text-sm font-semibold text-[var(--primary)] hover:border-[var(--primary)] btn-tactile"
              >
                <GurenEmblem size="xs" state="idle" />
                <span>{hintUsed ? "Replay Guren Hint" : "Guren Hint"}</span>
              </button>
              <button
                type="button"
                onClick={() => setRevealed(true)}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-md bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white btn-tactile"
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                <span>Show Reading &amp; Meaning</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {RATINGS.map((item) => (
              <button
                key={item.rating}
                type="button"
                disabled={submitting}
                onClick={() => void handleRate(item.rating)}
                className={`flex min-h-[54px] flex-col items-center justify-center rounded-lg border bg-[var(--bg)] px-3 py-2 text-xs font-bold hover:bg-[var(--surface-muted)] disabled:opacity-55 btn-tactile ${item.tone}`}
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <>
                    <span>{item.label}</span>
                    <span className="mt-0.5 font-mono text-[11px] font-medium text-[var(--text-muted)]">
                      {previewDays(currentCard, item.rating)}
                    </span>
                  </>
                )}
              </button>
            ))}
          </div>
        )}

        <TimedFeedbackBanner
          variant={statusVariant}
          message={statusNotice}
          onDismiss={() => setStatusNotice(null)}
          className="mt-4"
        />
      </section>
    </div>
  );
}
