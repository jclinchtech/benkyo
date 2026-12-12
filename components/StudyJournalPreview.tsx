"use client";

import Link from "next/link";
import { ArrowRight, Play, Volume2 } from "lucide-react";
import { playJapaneseAudio } from "@/lib/audio/play-japanese";

const SAMPLE_VOCAB = [
  { ja: "こんにちは", kana: "こんにちは", romaji: "konnichiwa", en: "Hello / Good afternoon" },
  { ja: "おはようございます", kana: "おはようございます", romaji: "ohayou gozaimasu", en: "Good morning (polite)" },
  { ja: "ありがとうございます", kana: "ありがとうございます", romaji: "arigatou gozaimasu", en: "Thank you (polite)" },
  { ja: "はい、元気です", kana: "はい、げんきです", romaji: "hai, genki desu", en: "Yes, I am well" },
] as const;

const SAMPLE_PHRASES = [
  { ja: "こんにちは。", kana: "こんにちは。", romaji: "Konnichiwa.", en: "Hello / Good afternoon." },
  { ja: "お元気ですか。", kana: "おげんきですか。", romaji: "Ogenki desu ka.", en: "How are you?" },
  { ja: "よろしくお願いします。", kana: "よろしくおねがいします。", romaji: "Yoroshiku onegaishimasu.", en: "Pleased to meet you." },
] as const;

/**
 * Interactive stitched open-notebook spread preview modeled on the selected Study Journal concept.
 */
export function StudyJournalPreview() {
  function playPhrase(text: string) {
    void playJapaneseAudio(text, { rate: 0.88, dayNumber: 1 });
  }

  return (
    <section
      aria-label="Lesson 1 Study Journal Preview"
      className="overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] shadow-[0_14px_40px_-18px_rgba(30,58,95,0.22)]"
    >
      <div className="grid divide-y divide-[var(--border)] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Left Notebook Page: Core Phrase & Vocabulary Table */}
        <div className="bg-[#FDFBF7] p-6 sm:p-8 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-block -rotate-1 rounded border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1 font-serif text-xs font-semibold text-[var(--text)]">
              Lesson 1 - Greetings
            </span>
            <Link
              href="/learn/1"
              className="text-xs font-semibold text-[var(--primary)] hover:underline"
            >
              Open full interactive lesson
            </Link>
          </div>

          <div className="mt-5 flex items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
            <div>
              <p className="font-jp text-3xl font-bold tracking-wide text-[var(--text)] sm:text-4xl">
                こんにちは。
              </p>
              <p className="mt-1 font-serif text-sm italic text-[var(--primary)]">konnichiwa</p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">Hello / good afternoon</p>
            </div>
            <button
              type="button"
              onClick={() => playPhrase("こんにちは。")}
              aria-label="Play Lesson 1 core greeting"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-white shadow-xs hover:bg-[var(--primary-soft)] btn-tactile"
            >
              <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-5">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Key Vocabulary
            </p>
            <dl className="mt-2.5 divide-y divide-[var(--border)] text-xs">
              {SAMPLE_VOCAB.map((row) => (
                <div
                  key={row.romaji}
                  className="grid grid-cols-12 items-center gap-2 py-2"
                >
                  <dt className="col-span-5 font-jp text-sm font-semibold text-[var(--text)]">
                    {row.ja}
                  </dt>
                  <dd className="col-span-3 font-mono text-[11px] text-[var(--primary)]">
                    {row.romaji}
                  </dd>
                  <dd className="col-span-4 text-right text-[var(--text-muted)]">{row.en}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        {/* Right Notebook Page: Playable Useful Phrases & CTA */}
        <div className="flex flex-col justify-between bg-[var(--surface)] p-6 sm:p-8 lg:col-span-6">
          <div>
            <p className="font-serif text-base font-bold text-[var(--text)]">
              Useful First-Day Phrases
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Tap any phrase to hear polite Japanese cadence before typing or shadowing in Day 1.
            </p>

            <ul className="mt-4 divide-y divide-[var(--border)]">
              {SAMPLE_PHRASES.map((phrase) => (
                <li
                  key={phrase.romaji}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div>
                    <p className="font-jp text-base font-semibold text-[var(--text)]">
                      {phrase.ja}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      <span className="font-mono text-[var(--primary)]">{phrase.romaji}</span>
                      {" - "}
                      {phrase.en}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Play ${phrase.romaji}`}
                    onClick={() => playPhrase(phrase.ja)}
                    className="inline-flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--primary)] hover:border-[var(--primary)] btn-tactile"
                  >
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-4">
            <div className="text-xs">
              <p className="font-bold text-[var(--text)]">Includes Japanese Writing Practice</p>
              <p className="text-[var(--text-muted)]">
                Trace あ い う え お + practice typing Japanese using English letters
              </p>
            </div>
            <Link
              href="/learn/1"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white btn-tactile"
            >
              <span>Practice Day 1</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
