import Link from "next/link";
import { Globe, Mail, MapPin, MessageSquarePlus } from "lucide-react";
import { buildPageMetadata, ORG_CONTACT_EMAIL, ORG_LEGAL_NAME, ORG_WEBSITE } from "@/lib/seo/site";

export const metadata = buildPageMetadata({
  title: "Contact BENKYO Shimatsu - Support, Feedback & Jclinch Technologies",
  description:
    "Reach the BENKYO Shimatsu team at Jclinch Technologies LTD in Lagos, Nigeria for learner support, accessibility help, security reporting, or curriculum feedback.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 py-4">
      <section className="rounded-2xl p-6 sm:p-8 washi-card">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary)]/10 px-3 py-1 text-xs font-semibold text-[var(--primary)]">
          Contact & Support
        </span>
        <h1 className="mt-3 font-serif text-3xl font-bold text-[var(--text)] sm:text-4xl">
          Get in touch with BENKYO Shimatsu
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
          BENKYO Shimatsu is designed, maintained, and supported by {ORG_LEGAL_NAME}. Whether you
          need help signing into your study account, found an audio or lesson bug, want to ask a
          privacy question, or want to suggest a feature, use the verified channels below.
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl p-6 washi-card">
          <Mail className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="mt-3 font-serif text-lg font-bold text-[var(--text)]">
            Direct Email Support
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
            For account support, billing questions, privacy inquiries, accessibility requests, or
            responsible security disclosures, email our team directly. Include your device type,
            browser, and the lesson day number if reporting a bug.
          </p>
          <a
            href={`mailto:${ORG_CONTACT_EMAIL}`}
            className="mt-4 inline-flex min-h-[44px] items-center rounded-md bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
          >
            {ORG_CONTACT_EMAIL}
          </a>
        </div>

        <div className="rounded-xl p-6 washi-card">
          <MessageSquarePlus className="h-5 w-5 text-[var(--primary)]" aria-hidden="true" />
          <h2 className="mt-3 font-serif text-lg font-bold text-[var(--text)]">
            Learner Suggestion Box
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
            Have an idea for a new Japanese phrase pack, Guren study improvement, or Kana Lab tool?
            Submit ideas directly in our Suggestion Box and track review updates from your account.
          </p>
          <Link
            href="/suggestions"
            className="mt-4 inline-flex min-h-[44px] items-center rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]"
          >
            Open Suggestion Box
          </Link>
        </div>
      </section>

      <section className="rounded-xl p-6 washi-card">
        <h2 className="font-serif text-lg font-bold text-[var(--text)]">
          Operator Details
        </h2>
        <div className="mt-4 grid gap-4 text-xs text-[var(--text-muted)] sm:grid-cols-2">
          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[var(--text)]">{ORG_LEGAL_NAME}</p>
              <p className="mt-0.5">Lagos, Nigeria (Remote-first global digital delivery)</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Globe className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[var(--text)]">Company Website</p>
              <a
                href={ORG_WEBSITE}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-0.5 inline-block font-semibold text-[var(--primary)] hover:underline"
              >
                {ORG_WEBSITE}
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
