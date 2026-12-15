import Link from "next/link";
import { ArrowRight, BookOpen, Headphones, Languages } from "lucide-react";
import { GurenEmblem } from "@/components/GurenEmblem";
import { buildPageMetadata } from "@/lib/seo/site";

export const metadata = buildPageMetadata({
  title: "About BENKYO Shimatsu - 60-Day Beginner Japanese Method",
  description:
    "Discover how BENKYO Shimatsu by Jclinch Technologies LTD teaches beginner Japanese day by day through audio, parallel Kana Lab stroke writing, Smart Memory Review, and Guren AI.",
  path: "/about",
});

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8 py-4">
      <section className="rounded-2xl p-6 sm:p-8 washi-card">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary)]/10 px-3 py-1 text-xs font-semibold text-[var(--primary)]">
          About BENKYO Shimatsu
        </span>
        <h1 className="mt-3 font-serif text-3xl font-bold text-[var(--text)] sm:text-4xl">
          Structured beginner Japanese, built for calm daily progress.
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
          BENKYO Shimatsu is a 60-day beginner Japanese Learning Management System (LMS) built by
          Jclinch Technologies LTD in Lagos, Nigeria. Rather than leaving beginners overwhelmed by
          isolated flashcards or advanced grammar explanations, every daily session follows one
          focused progression from your first polite greeting to practical everyday conversations.
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <article className="rounded-xl p-5 washi-card">
          <Headphones className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="mt-3 font-serif text-lg font-bold text-[var(--text)]">
            Step 1 - Listen & Speak
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
            Every lesson opens with clear Japanese audio phrases and everyday dialogue models. Speak
            aloud into your microphone or switch seamlessly to typed practice when studying in a
            quiet space or transit.
          </p>
        </article>

        <article className="rounded-xl p-5 washi-card">
          <Languages className="h-5 w-5 text-[var(--primary)]" aria-hidden="true" />
          <h2 className="mt-3 font-serif text-lg font-bold text-[var(--text)]">
            Step 2 - Read & Write
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
            Instead of keeping learners trapped in romaji forever, our parallel Kana Lab introduces
            Hiragana (Days 1-14), Katakana (Days 15-24), and Core Survival Kanji (Days 25-60) with
            stroke-order canvas drills and English-to-Japanese typing.
          </p>
        </article>

        <article className="rounded-xl p-5 washi-card">
          <BookOpen className="h-5 w-5 text-[var(--success)]" aria-hidden="true" />
          <h2 className="mt-3 font-serif text-lg font-bold text-[var(--text)]">
            Step 3 - Practice & Retain
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
            Finish each day with a focused understanding check, day-bounded conversation practice
            with Guren AI, and spaced repetition through Smart Memory Review so early words stay
            sharp week after week.
          </p>
        </article>
      </section>

      <section className="rounded-2xl p-6 sm:p-8 washi-card">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <GurenEmblem size="lg" state="idle" label="Guren AI crimson lotus emblem" />
          <div className="space-y-2">
            <h2 className="font-serif text-2xl font-bold text-[var(--text)]">
              Meet Guren (紅蓮) - Your Day-Bounded Japanese Guide
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-muted)]">
              Generic AI chat tools frustrate beginners by replying with idioms and grammar from two
              years ahead. Guren is engineered strictly around BENKYO Shimatsu&apos;s unlocked
              curriculum: Guren only uses polite です/ます Japanese, vocabulary, and kana you have
              already seen up to your active day, giving helpful hints and gentle corrections when
              you slip.
            </p>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/learn/1"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 btn-tactile"
          >
            <span>Try Day 1 Free (No Sign-Up)</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/learn"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text)] hover:border-[var(--primary)] btn-tactile"
          >
            <span>Explore the 60-Day Study Path</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
