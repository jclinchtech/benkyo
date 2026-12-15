import Link from "next/link";
import { ArrowRight, BookOpen, Headphones, Languages } from "lucide-react";
import { GurenEmblem } from "@/components/GurenEmblem";
import { BenkyoLogoMark } from "@/components/WashiIllustrations";
import { resolveUserResumeLesson } from "@/db/queries";
import { getActiveUserSession } from "@/lib/auth/session";
import { buildHomeJsonLd } from "@/lib/seo/site";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getActiveUserSession();
  let resumeDay = session?.placementDay ?? 1;
  if (session?.accountStatus === "active") {
    try {
      const resume = await resolveUserResumeLesson(session.userId, session.placementDay ?? 1);
      resumeDay = resume.dayNumber;
    } catch {
      resumeDay = session.placementDay ?? 1;
    }
  }
  const destination = session ? `/learn/${resumeDay}` : "/learn/1";
  const jsonLd = buildHomeJsonLd();

  return (
    <div className="public-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <section className="public-hero">
        <div className="public-hero-inner">
          <div className="public-hero-copy">
            <h1>Learn Japanese,<br />day by day.</h1>
            <p>A simple, guided way to build your Japanese, one day at a time.</p>
            <Link href={destination} className="public-button">{session ? `Continue Day ${resumeDay}` : "Try a free lesson"} <ArrowRight size={20} aria-hidden="true" /></Link>
          </div>
          <div className="public-hero-image" role="img" aria-label="Illustration of a person studying Japanese" />
        </div>
      </section>

      <section id="how-it-works" className="public-section public-method">
        <div><h2>Make a little progress every day.</h2><p>Follow a clear path from your first greeting to everyday Japanese.</p></div>
        <div className="method-list">
          <div><BookOpen aria-hidden="true" /><h3>Learn in small steps</h3><p>Build your foundation with guided daily lessons.</p></div>
          <div><Languages aria-hidden="true" /><h3>Read and write</h3><p>Practice kana alongside the words you learn.</p></div>
          <div><Headphones aria-hidden="true" /><h3>Listen and speak</h3><p>Practice the sounds and rhythm of Japanese.</p></div>
        </div>
      </section>

      <section id="lesson-preview" className="public-section public-preview">
        <div><span className="preview-japanese" lang="ja">はじめまして。</span><p>Hajimemashite. <span>Nice to meet you.</span></p></div>
        <div><h2>Start with a hello.</h2><p>Try your first lessons and see how BENKYO fits your routine.</p><Link href="/learn/1" className="public-text-link">Try a free lesson <ArrowRight size={18} aria-hidden="true" /></Link></div>
      </section>

      <section id="guren-ai" className="public-section public-guren">
        <div>
          <h2>Meet Guren, your daily study guide.</h2>
          <p>
            Unlike open-ended chatbots that throw unfamiliar kanji at beginners, Guren stays strictly
            inside the exact words, kana, and polite Japanese patterns unlocked up to your current day.
          </p>
          <Link href="/about" className="public-text-link">
            See how Guren teaches <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
        <div className="public-guren-card">
          <div className="public-guren-head">
            <GurenEmblem size="lg" state="idle" label="Guren AI crimson lotus emblem" />
            <div>
              <strong>Guren AI (紅蓮)</strong>
              <span>Guided voice warmth, script hints, and Day 1-N roleplay</span>
            </div>
          </div>
          <div className="public-guren-pillars">
            <div>
              <strong>01 Listening &amp; Voice Coaching:</strong> Gentle pronunciation and rhythm cues as you shadow phrases.
            </div>
            <div>
              <strong>02 Script &amp; Typing Support:</strong> Hiragana, Katakana, and everyday Kanji hints matched to your lesson.
            </div>
            <div>
              <strong>03 Bounded Roleplay:</strong> Speak or type real polite responses with instant English coaching notes.
            </div>
          </div>
        </div>
      </section>

      <section className="public-section public-path">
        <div><h2>A path worth following.</h2><p>Explore the 60-day programme, from the basics to practical conversations.</p></div>
        <Link href="/learn" className="public-outline-button">Explore the study path <ArrowRight size={18} aria-hidden="true" /></Link>
      </section>
      <footer className="public-footer">
        <span className="public-footer-brand">
          <BenkyoLogoMark className="h-8 w-8 shrink-0" />
          <span>BENKYO <em>Shimatsu</em></span>
        </span>
        <div>
          <Link href="/about">About</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/suggestions">Suggestion box</Link>
          <Link href="/auth">Sign in</Link>
        </div>
      </footer>
    </div>
  );
}
