import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { buildPageMetadata, ORG_CONTACT_EMAIL, ORG_LEGAL_NAME } from "@/lib/seo/site";

export const metadata = buildPageMetadata({
  title: "Privacy & Learner Data Policy - BENKYO Shimatsu",
  description:
    "How BENKYO Shimatsu and Jclinch Technologies LTD protect learner voice recordings, session security, payment verification, and account lifecycle records.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 py-4">
      <section className="rounded-2xl p-6 sm:p-8 washi-card">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--success)]/10 px-3 py-1 text-xs font-semibold text-[var(--success)]">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Privacy & Security Policy
        </span>
        <h1 className="mt-3 font-serif text-3xl font-bold text-[var(--text)] sm:text-4xl">
          How BENKYO Shimatsu handles your study data
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
          BENKYO Shimatsu is operated by {ORG_LEGAL_NAME}. We collect only the minimum information
          needed to save your 60-day study progress, schedule Smart Memory Review cards, evaluate
          pronunciation practice, and deliver Guren AI tutoring safely.
        </p>
      </section>

      <section className="space-y-4 rounded-2xl p-6 sm:p-8 washi-card text-sm leading-relaxed text-[var(--text-muted)]">
        <div>
          <h2 className="font-serif text-xl font-bold text-[var(--text)]">
            1. Voice Recordings & Microphone Permission
          </h2>
          <p className="mt-2">
            BENKYO never activates your microphone in the background. Audio recording starts only
            when you click to record a speaking drill. Every spoken exercise offers a typed keyboard
            alternative if you do not grant microphone access or are studying in a shared space.
            Signed recording uploads enforce strict file type (WebM, MP4, or WAV audio) and
            duration bounds, and temporary learner clips expire automatically under scheduled
            retention rules.
          </p>
        </div>

        <div>
          <h2 className="font-serif text-xl font-bold text-[var(--text)]">
            2. Guren AI Conversations & Safety Boundaries
          </h2>
          <p className="mt-2">
            Your dialogue messages with Guren are processed solely to generate beginner Japanese
            tutor responses and feedback within your unlocked curriculum days (Days 1-N). Learner
            text is sanitized and bounded server-side, and we apply per-user rate limits to keep
            service reliable for every student.
          </p>
        </div>

        <div>
          <h2 className="font-serif text-xl font-bold text-[var(--text)]">
            3. Payments & Entitlement Verification
          </h2>
          <p className="mt-2">
            During our initial launch window, Days 1-60 are open free when you register an account.
            Whenever paid module unlocks are active, checkouts are processed through Paystack or
            Flutterwave and verified cryptographically via server-side webhooks. BENKYO Shimatsu
            never collects or stores raw payment card numbers.
          </p>
        </div>

        <div>
          <h2 className="font-serif text-xl font-bold text-[var(--text)]">
            4. Account Lifecycle & Data Inquiries
          </h2>
          <p className="mt-2">
            Accounts follow structured lifecycle safeguards rather than destructive silent deletions,
            preserving financial and security audit integrity while supporting learner deactivation
            and anonymization workflows. For privacy questions, correction requests, or data
            export/deactivation support, write to{" "}
            <a
              href={`mailto:${ORG_CONTACT_EMAIL}`}
              className="font-semibold text-[var(--primary)] hover:underline"
            >
              {ORG_CONTACT_EMAIL}
            </a>{" "}
            or visit our{" "}
            <Link href="/contact" className="font-semibold text-[var(--primary)] hover:underline">
              Contact page
            </Link>
            .
          </p>
        </div>
      </section>
    </div>
  );
}
