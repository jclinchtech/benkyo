# BENKYO Shimatsu - Japanese Beginner LMS

BENKYO Shimatsu is a B2C, multimodal Japanese beginner Learning Management System (LMS) built from the **BENKYO 60-Day Japanese Beginner Learning Programme**. It combines daily voice-first training, parallel script/kana mastery, deterministic Japanese text input, three-tier Question & Answer (Q&A) practice including a Phase 1 AI Roleplay Tutor, and adaptive FSRS spaced repetition.

---

## Core Capabilities

- **60-Day Structured Curriculum (A0 to early A1+):** 12 modules, 15-25 minute daily lessons, built-in review checkpoints (Days 6, 10, 15, 20, 26, 30, 36, 40, 45, 50, 56, 60), and a 5-minute onboarding placement check.
- **Voice Learning Method:** Segmented `ja-JP` and English audio via Cloudflare R2, natural and slow (`0.88x`) tracks, A-B loop playback, shadowing with timed pauses, mic recording via signed URLs, Azure Speech `ja-JP` Pronunciation Assessment (mora-timing & fluency), and full non-mic fallback parity.
- **Text & Script Learning Method:** Parallel **Days 1-24 Script Track** (Hiragana Days 1-14, Katakana Days 15-24, foundational Kanji Days 25-60), interactive stroke canvas, deterministic romaji-to-kana IME input, furigana toggle, and 3-stage progressive romaji fade-out.
- **Question & Answer (Q&A) Learning Method:**
  1. **Diagnostic Q&A Drills:** Error-specific explanations with server-isolated answer keys.
  2. **AI Conversational Roleplay Tutor (Phase 1):** Gemini-powered roleplay bounded to the learner's unlocked Day 1..N vocabulary and grammar, with progressive hints and 6-dimension rubric scoring.
  3. **Lesson Q&A Threads:** Lesson-anchored questions and curated grammar FAQs.
- **Adaptive Spaced Repetition (FSRS):** Independent skill tracking across `listening`, `reading`, `recall`, and `speaking`, plus leech detection for targeted particle-contrast drills.
- **Freemium Access & Billing:** Module 1 (Days 1-6) free; Days 7-60 unlocked via **Paystack** and **Flutterwave** with server-verified webhooks and an immutable payment ledger.

---

## Architecture & Stack

- **Web App:** Next.js App Router (no `/src`, `proxy.ts` convention), React, strict TypeScript, Tailwind CSS, Lucide icons, Zod.
- **Package Manager:** Yarn (`yarn.lock` authoritative; do not use `npm` or `pnpm`).
- **Database & Auth:** **Neon Serverless PostgreSQL** + **Better Auth** (first-party session, RBAC, and account lifecycle tables inside Neon).
- **Audio & Storage:** **Cloudflare R2** (public versioned lesson audio + private signed learner recordings).
- **Background Worker:** **Oracle Cloud VPS** Docker worker (batch Azure TTS SSML generation, `ffmpeg` normalization, Whisper fallback, and 30-day audio retention purge).
- **Voice & AI:** **Azure AI Speech** (`ja-JP` Neural TTS + Pronunciation Assessment) + **Google Gemini API** (Phase 1 bounded roleplay tutor).
- **Payments:** **Paystack** and **Flutterwave** (server-side initialization, HMAC/`verif-hash` webhook verification, idempotency keys).

---

## Documentation Index

| File | Purpose |
| :--- | :--- |
| [prd.md](prd.md) | Product requirements, personas, freemium rules, user journeys, and non-goals |
| [curriculum-spec.md](curriculum-spec.md) | Audited 60-day curriculum, Days 1-24 Kana track, source bug fixes, JSON schema, and exercise rubrics |
| [architecture.md](architecture.md) | System topology, Neon DDL schema, Better Auth RBAC, Paystack/Flutterwave flow, R2 + Oracle worker, and FSRS |
| [security.md](security.md) | Threat model, Veronica review gates, isolated answer keys, webhook security, AI guardrails, and account lifecycle |
| [ui-ux.md](ui-ux.md) | Screen map, desktop/mobile Lesson Player layout, non-purple JTL design tokens, accessibility, and UI states |
| [plan.md](plan.md) | Phased delivery roadmap (Phase 0 to Phase 8) with acceptance criteria and risks |
| [todo.md](todo.md) | Granular implementation and verification checklist |
| [log.md](log.md) | Chronological project action log (`Africa/Lagos` timestamps) |
| [AGENTS.md](AGENTS.md) | Engineering, security, and UI rules for AI coding agents working in this repository |
| [servers.md](servers.md) | Infrastructure exploration notes (`neon`, `oracle`, etc.) |

---

## Local Development

```bash
# 1. Install dependencies (Yarn only)
yarn install

# 2. Configure local environment variables
cp .env.example .env.local

# 3. Push database schema to Neon (when DATABASE_URL is configured)
yarn db:push

# 4. Run quality gates and local dev server
yarn lint
yarn tsc --noEmit
yarn test
yarn dev
```

See `.env.example` for required environment variables. Never commit `.env.local` or any real credentials.
