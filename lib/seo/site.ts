import type { Metadata } from "next";

export const SITE_URL = "https://benkyo.jclinchtech.com";
export const BRAND_NAME = "BENKYO Shimatsu";
export const ORG_LEGAL_NAME = "Jclinch Technologies LTD";
export const ORG_WEBSITE = "https://jclinchtech.com";
export const ORG_CONTACT_EMAIL = "info@jclinchtech.com";

export const DEFAULT_TITLE = "BENKYO Shimatsu - 60-Day Beginner Japanese Learning App & Guren AI";
export const DEFAULT_DESCRIPTION =
  "Learn beginner Japanese day by day in 15-minute guided sessions. Combines clear Japanese audio, Kana Lab stroke writing, Smart Memory Review, and Guren AI conversation practice for Days 1-60.";

export const CORE_KEYWORDS = [
  "BENKYO Shimatsu",
  "learn Japanese for beginners",
  "60 day Japanese course",
  "JLPT N5 study path",
  "Hiragana and Katakana practice",
  "Kana Lab stroke order",
  "Guren AI Japanese tutor",
  "Japanese spaced repetition",
  "learn Japanese Nigeria",
  "Jclinch Technologies",
];

export function buildAbsoluteUrl(path: string): string {
  return new URL(path, SITE_URL).toString();
}

export function buildPageMetadata(input: {
  title: string;
  description: string;
  path: string;
  noIndex?: boolean;
}): Metadata {
  const canonical = buildAbsoluteUrl(input.path);
  return {
    title: input.title,
    description: input.description,
    alternates: {
      canonical,
    },
    openGraph: {
      type: "website",
      url: canonical,
      siteName: BRAND_NAME,
      title: input.title,
      description: input.description,
      locale: "en_US",
      images: [
        {
          url: buildAbsoluteUrl("/opengraph-image"),
          width: 1200,
          height: 630,
          alt: `${BRAND_NAME} - 60-day structured Japanese beginner learning platform`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
      images: [buildAbsoluteUrl("/opengraph-image")],
    },
    robots: input.noIndex
      ? { index: false, follow: false }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
          },
        },
  };
}

export function buildHomeJsonLd(): Record<string, unknown> {
  const orgId = `${SITE_URL}/#organization`;
  const websiteId = `${SITE_URL}/#website`;
  const appId = `${SITE_URL}/#application`;
  const courseId = `${SITE_URL}/#course`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["EducationalOrganization", "Organization"],
        "@id": orgId,
        name: BRAND_NAME,
        legalName: ORG_LEGAL_NAME,
        url: SITE_URL,
        logo: buildAbsoluteUrl("/images/benkyo-sun-mark.png"),
        email: ORG_CONTACT_EMAIL,
        description:
          "Structured 60-day beginner Japanese learning platform built by Jclinch Technologies LTD, combining daily Japanese audio, parallel Kana Lab stroke training, Smart Memory Review, and Guren AI roleplay.",
        address: {
          "@type": "PostalAddress",
          addressLocality: "Lagos",
          addressRegion: "Lagos",
          addressCountry: "NG",
        },
        contactPoint: [
          {
            "@type": "ContactPoint",
            contactType: "customer support",
            email: ORG_CONTACT_EMAIL,
            url: buildAbsoluteUrl("/contact"),
            availableLanguage: ["English"],
          },
        ],
        parentOrganization: {
          "@type": "Organization",
          name: ORG_LEGAL_NAME,
          url: ORG_WEBSITE,
        },
        sameAs: [ORG_WEBSITE],
        knowsAbout: [
          "Beginner Japanese language instruction",
          "Hiragana and Katakana writing",
          "JLPT N5 vocabulary and grammar",
          "Spaced repetition language learning",
          "Day-bounded AI conversation practice",
        ],
      },
      {
        "@type": "WebSite",
        "@id": websiteId,
        name: BRAND_NAME,
        url: SITE_URL,
        description: DEFAULT_DESCRIPTION,
        inLanguage: ["en", "ja"],
        publisher: { "@id": orgId },
        keywords: CORE_KEYWORDS.join(", "),
      },
      {
        "@type": "WebApplication",
        "@id": appId,
        name: `${BRAND_NAME} - 60-Day Beginner Japanese App`,
        url: SITE_URL,
        applicationCategory: "EducationalApplication",
        operatingSystem: "Any (Web Browser)",
        browserRequirements: "Modern web browser with JavaScript enabled",
        publisher: { "@id": orgId },
        description: DEFAULT_DESCRIPTION,
        keywords: CORE_KEYWORDS.join(", "),
        featureList: [
          "Days 1 and 2 instant guest preview with no sign-up required",
          "Clear Japanese audio and speaking practice with typed fallback",
          "Parallel Kana Lab stroke-order canvas for Hiragana, Katakana, and core Kanji",
          "Guren AI beginner Japanese conversation partner bounded to unlocked vocabulary",
          "Smart Memory Review spaced repetition scheduling",
        ],
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "NGN",
          availability: "https://schema.org/InStock",
          description:
            "Days 1 and 2 are free for guests without sign-up; Days 1-60 are open free during the initial launch window upon free account creation.",
        },
      },
      {
        "@type": "Course",
        "@id": courseId,
        name: "BENKYO Shimatsu 60-Day Beginner Japanese Programme",
        description:
          "Twelve progressive learning modules across 60 daily sessions taking complete beginners from greetings and Hiragana to practical polite everyday Japanese.",
        provider: { "@id": orgId },
        educationalLevel: "Beginner (N5 Path)",
        inLanguage: ["en", "ja"],
        isAccessibleForFree: true,
        url: buildAbsoluteUrl("/learn"),
        hasCourseInstance: {
          "@type": "CourseInstance",
          courseMode: "online",
          courseWorkload: "PT15M",
        },
      },
    ],
  };
}

/**
 * Determine if an HTTP Accept header prefers Markdown over HTML.
 * Standard browsers send `text/html,application/xhtml+xml,...` and return false.
 */
export function wantsMarkdownResponse(acceptHeader: string | null): boolean {
  if (!acceptHeader) return false;
  const normalized = acceptHeader.toLowerCase();
  if (!normalized.includes("text/markdown") && !normalized.includes("text/x-markdown")) {
    return false;
  }

  let markdownQ = 0;
  let htmlQ = 0;
  for (const part of normalized.split(",")) {
    const [rawType, ...params] = part.trim().split(";");
    const type = rawType?.trim();
    if (!type) continue;
    let q = 1;
    for (const p of params) {
      const trimmed = p.trim();
      if (trimmed.startsWith("q=")) {
        const parsed = Number.parseFloat(trimmed.slice(2));
        if (!Number.isNaN(parsed)) q = parsed;
      }
    }
    if (type === "text/markdown" || type === "text/x-markdown") {
      markdownQ = Math.max(markdownQ, q);
    } else if (type === "text/html") {
      htmlQ = Math.max(htmlQ, q);
    }
  }
  return markdownQ > 0 && markdownQ >= htmlQ;
}

const PUBLIC_MARKDOWN_PAGES: Record<string, string> = {
  "/": [
    "# BENKYO Shimatsu - 60-Day Beginner Japanese Learning Platform",
    "",
    "> Structured beginner Japanese in 15-minute daily lessons. Listen & Speak with clear Japanese audio, Read & Write inside Kana Lab, remember vocabulary with Smart Memory Review, and practice conversations with Guren AI.",
    "",
    "## Key Facts",
    "- **Operator:** Jclinch Technologies LTD (Lagos, Nigeria) - https://jclinchtech.com",
    "- **Live App:** https://benkyo.jclinchtech.com",
    "- **Instant Free Trial:** Days 1 and 2 are open immediately without creating an account.",
    "- **Launch Access:** All 60 daily lessons (Days 1-60) across 12 modules are open free during our launch window with a free account.",
    "- **Companion AI:** Guren AI coaches learners through beginner Japanese at their exact unlocked Day 1..N scope.",
    "",
    "## Core Learning Pages",
    "- [Explore the 60-Day Study Path](/learn)",
    "- [Try Day 1 Free Lesson](/learn/1)",
    "- [Try Day 2 Free Lesson](/learn/2)",
    "- [Parallel Kana & Survival Kanji Lab](/kana)",
    "- [About BENKYO Shimatsu](/about)",
    "- [Contact & Support](/contact)",
    "- [Privacy & Learner Data Policy](/privacy)",
    "- [Suggestion Box](/suggestions)",
    "- [AI Context Directory (llms.txt)](/llms.txt)",
    "- [XML Sitemap](/sitemap.xml)",
  ].join("\n"),

  "/learn": [
    "# BENKYO Shimatsu - 60-Day Japanese Study Path",
    "",
    "A 12-module beginner Japanese progression designed around one daily session containing three sequential steps:",
    "1. **Listen & Speak:** Clear Japanese audio playback and speaking or typed shadowing.",
    "2. **Read & Write:** Guided Hiragana, Katakana, and core Kanji strokes plus romaji-to-Japanese typing.",
    "3. **Practice with Guren:** Quick understanding check plus day-bounded conversation with Guren AI.",
    "",
    "## Free Guest Preview",
    "- [Day 1: Greetings and First Encounters](/learn/1)",
    "- [Day 2: Self-Introductions and Origin](/learn/2)",
    "",
    "Full 60-day curriculum access opens immediately upon free sign-up at [/auth?mode=signup](/auth?mode=signup).",
  ].join("\n"),

  "/learn/1": [
    "# Day 1: Greetings and First Encounters - BENKYO Shimatsu",
    "",
    "- **Goal:** Greet someone politely by time of day and respond to お元気ですか (How are you?).",
    "- **Script Track:** Hiragana Row 1 (あ a, い i, う u, え e, お o).",
    "- **Core Pattern:** こんにちは。 (konnichiwa - Hello / good afternoon).",
    "- **Open Interactive Lesson:** https://benkyo.jclinchtech.com/learn/1",
  ].join("\n"),

  "/learn/2": [
    "# Day 2: Self-Introductions and Origin - BENKYO Shimatsu",
    "",
    "- **Goal:** Introduce yourself naturally with 初めまして (Nice to meet you) and state where you are from.",
    "- **Script Track:** Hiragana K-Row (か ka, き ki, く ku, け ke, こ ko).",
    "- **Core Pattern:** 初めまして。ナイジェリアから来ました。 (Nice to meet you. I am from Nigeria.)",
    "- **Open Interactive Lesson:** https://benkyo.jclinchtech.com/learn/2",
  ].join("\n"),

  "/kana": [
    "# Kana & Script Lab - BENKYO Shimatsu",
    "",
    "Interactive Japanese script lab covering Hiragana (Days 1-14), Katakana (Days 15-24), and Core Survival Kanji (Days 25-60) with stroke-order canvas practice, character pronunciation audio, and live English-to-Hiragana typing.",
    "",
    "- Open Kana Lab: https://benkyo.jclinchtech.com/kana",
  ].join("\n"),

  "/about": [
    "# About BENKYO Shimatsu",
    "",
    "BENKYO Shimatsu is a beginner Japanese Learning Management System (LMS) created by Jclinch Technologies LTD in Lagos, Nigeria.",
    "",
    "## Why We Built BENKYO Shimatsu",
    "Many beginner Japanese apps teach romaji in isolation, scatter listening and script across disconnected tools, or drop advanced grammar too early. BENKYO Shimatsu organizes each day into three clear steps: Listen & Speak, Read & Write, and Practice with Guren.",
    "",
    "## Meet Guren AI",
    "Guren (紅蓮) is BENKYO's curriculum-bounded AI study partner. Unlike open-ended chatbots that overwhelm beginners with advanced phrasing, Guren stays strictly inside vocabulary and polite です/ます grammar unlocked up to the learner's active day.",
    "",
    "- Company website: https://jclinchtech.com",
    "- Contact email: info@jclinchtech.com",
    "- Start Day 1 free: https://benkyo.jclinchtech.com/learn/1",
  ].join("\n"),

  "/contact": [
    "# Contact BENKYO Shimatsu & Jclinch Technologies LTD",
    "",
    "- **Product:** BENKYO Shimatsu (https://benkyo.jclinchtech.com)",
    "- **Company:** Jclinch Technologies LTD (Lagos, Nigeria) - https://jclinchtech.com",
    "- **Support, Privacy, Security & General Inquiries:** info@jclinchtech.com",
    "- **Feature Requests & Lesson Feedback:** https://benkyo.jclinchtech.com/suggestions",
    "",
    "When writing about a lesson step, audio playback issue, or accessibility question, include your browser or device details and the day number.",
  ].join("\n"),

  "/privacy": [
    "# Privacy & Learner Data Policy - BENKYO Shimatsu",
    "",
    "BENKYO Shimatsu is operated by Jclinch Technologies LTD (`info@jclinchtech.com`).",
    "",
    "## Voice & Microphone Privacy",
    "- Microphone access is requested only when a learner explicitly starts a voice recording exercise.",
    "- Every spoken activity also provides a typed/non-mic alternative.",
    "- Learner voice uploads use short-lived signed storage URLs with automatic retention expiry purging (`retention_expires_at`).",
    "",
    "## Account Lifecycle & Payments",
    "- Learner accounts transition safely through defined lifecycle states rather than destructive silent hard deletes.",
    "- Payments (when paywalls are enabled) are verified server-side through Paystack and Flutterwave webhooks; BENKYO does not store card numbers.",
    "",
    "## Questions",
    "Contact `info@jclinchtech.com` for privacy or account-data requests.",
  ].join("\n"),

  "/suggestions": [
    "# Learner Suggestion Box - BENKYO Shimatsu",
    "",
    "Share ideas for new lessons, pronunciation features, Kana Lab tools, or study improvements directly at https://benkyo.jclinchtech.com/suggestions.",
  ].join("\n"),

  "/auth": [
    "# Sign In or Create Free Account - BENKYO Shimatsu",
    "",
    "Create a free account to unlock Days 1-60 during our launch window, save daily lesson progress, retain Smart Memory Review cards, and converse freely with Guren AI.",
    "",
    "- Sign in or sign up: https://benkyo.jclinchtech.com/auth",
  ].join("\n"),
};

/**
 * Resolve Markdown output for public indexable routes and return an agent-friendly 404 body
 * for unknown paths when an agent requests `Accept: text/markdown`.
 */
export function resolveMarkdownForPath(pathname: string): { status: number; body: string } {
  const normalized = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  const match = PUBLIC_MARKDOWN_PAGES[normalized];
  if (match) {
    return { status: 200, body: match };
  }

  return {
    status: 404,
    body: [
      `# 404 - Page Not Found (${normalized})`,
      "",
      `The requested route \`${normalized}\` does not exist on BENKYO Shimatsu.`,
      "",
      "## Useful Resources",
      `- [AI Directory (llms.txt)](${SITE_URL}/llms.txt)`,
      `- [XML Sitemap](${SITE_URL}/sitemap.xml)`,
      `- [Home](${SITE_URL}/)`,
      `- [Study Path](${SITE_URL}/learn)`,
      `- [About](${SITE_URL}/about)`,
      `- [Contact](${SITE_URL}/contact)`,
    ].join("\n"),
  };
}
