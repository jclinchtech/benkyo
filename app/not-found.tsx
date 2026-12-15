import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-6 py-16">
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 shadow-sm">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)]/10 px-3 py-1 text-xs font-semibold text-[var(--accent)]">
          404 - Page Not Found
        </span>
        <h1 className="mt-4 font-serif text-3xl font-bold text-[var(--text)]">
          We could not find that study page.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
          The link may have moved or typed a day outside the current course range. Return to the
          homepage, browse the 60-day study path, or try Day 1 directly.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/learn/1"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95"
          >
            <span>Try Day 1 Free</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/learn"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text)] hover:border-[var(--primary)]"
          >
            <BookOpen className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
            <span>Explore Study Path</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
