# BENKYO Shimatsu - Phased Implementation Plan

## Phase 0: Discovery, Audit & Planning (Completed)
- **Goal:** Audit the BENKYO 60-day spec, lock architecture (`servers.md`), monetization, AI/Voice stack, and script pacing.
- **Deliverables:** Approved `implementation_plan.md`, repository `.md` documentation suite, and Vault `21 - BENKYO Shimatsu` registration.
- **Status:** In Progress (current execution tranche).

---

## Phase 1: Repository & Database Foundation
- **Goal:** Initialize production Next.js App Router scaffold (Yarn, strict TS, no `/src`, `proxy.ts`), Neon Drizzle schema, Better Auth, and CI/quality gates.
- **User Value:** Working application shell with secure authentication, account lifecycle enforcement, and verified local build.
- **Technical Scope:**
  - Scaffold `app/`, `components/`, `db/`, `lib/`, `tests/`, `worker/`.
  - Implement `db/schema.ts` (Users/Lifecycle, Better Auth, Products/Payments/Webhooks/Entitlements, Curriculum, Isolated `exercise_answer_keys`, FSRS, Voice Attempts, AI Roleplay, Lesson Q&A, Audit Logs).
  - Configure Zod `lib/env.ts`, `.env.example`, ESLint, Vitest, and Playwright.
- **Security Scope:** Better Auth cookie security, account status fail-closed checks, isolated `exercise_answer_keys` table, `.env.example` placeholder hygiene.
- **Acceptance Criteria:** `yarn lint`, `yarn tsc --noEmit`, `yarn test`, and `yarn build` pass cleanly; desktop & mobile UI shells verified via screenshots.
- **Status:** In Progress (scaffold initialized in this tranche).

---

## Phase 2: Curriculum Normalization & Script Track
- **Goal:** Convert all 60 daily lessons + Days 1-24 Parallel Kana Track into validated TypeScript/JSON seeds and Neon migrations.
- **User Value:** Structured, bug-free 60-day curriculum with Day 1 Kana learning, furigana, and progressive romaji fade-out.
- **Deliverables:** `db/seed/lessons/` (Days 1-60), `db/seed/kana.ts`, Zod curriculum validator, and `POST /api/admin/curriculum` publishing checks.
- **Acceptance Criteria:** 100% of 60 days pass Zod validation with zero missing vocab-dialogue dependencies (Day 11/18/24/49 bugs resolved) and server-only answer keys separated.

---

## Phase 3: Design System & Multimodal Lesson Player UI
- **Goal:** Build the Washi & Sumi UI, `/dashboard`, `/learn`, `/learn/[day]` 8-stage Lesson Player, `/kana` stroke/IME trainer, and `/review` queue.
- **User Value:** Learners can complete Day 1-6 lessons end-to-end across Voice, Text, and Q&A modes on mobile and desktop.
- **Security Scope:** Server-side entitlement gating on `/learn/[day]` (`day > 6`); zero answer keys in RSC props.
- **Acceptance Criteria:** Ben visual QA PASS at `1366x900` and `390x844`; full keyboard navigation and non-mic fallback verified.

---

## Phase 4: Voice Pipeline & Oracle VPS Audio Worker
- **Goal:** Build Cloudflare R2 signed recording uploads, Azure Speech `ja-JP` TTS batch generator (`worker/`), `ffmpeg` normalization, and Azure Pronunciation Assessment API integration.
- **User Value:** Crisp native slow/natural audio for all 60 days plus instant mora-timing/fluency feedback on spoken attempts.
- **Security Scope:** Short-lived R2 presigned PUT URLs (MIME/size limits), 30-day recording retention auto-purge job on Oracle VPS, Upstash Redis rate limiting.
- **Acceptance Criteria:** Content-hashed idempotent audio generation works for Day 1-6 sample; pronunciation scoring degrades gracefully to self-review when provider unavailable.

---

## Phase 5: Phase 1 AI Roleplay Tutor, FSRS & Lesson Q&A
- **Goal:** Ship Gemini-powered Day-bounded AI Roleplay Tutor, full FSRS scheduler (`lib/fsrs.ts`) with 4 skill axes & leech particle drills, and Lesson Q&A threads.
- **User Value:** Real conversational Q&A practice from Day 1 without encountering unlearned grammar, paired with true adaptive retention.
- **Security Scope:** Prompt-injection delimiters, strict Day `1..N` context injection, Zod-parsed LLM responses, per-user daily turn caps.
- **Acceptance Criteria:** AI tutor rejects out-of-scope grammar drift in prompt tests; FSRS intervals update independently per skill axis.

---

## Phase 6: Freemium Billing (Paystack & Flutterwave)
- **Goal:** Implement server-authoritative checkout, webhook signature verification, replay protection, and entitlement unlocking for Days 7-60.
- **User Value:** Seamless local (NGN cards/transfer/USSD) and international unlock from Module 1 to full 60-day access.
- **Security Scope:** HMAC SHA-512 (`x-paystack-signature`) & `verif-hash` verification on raw bodies, `webhook_events` deduplication, provider verify API cross-check, atomic DB transaction, Veronica financial gate.
- **Acceptance Criteria:** Automated tests verify valid unlock, duplicate webhook idempotency, spoofed signature rejection (`401`), and amount mismatch rejection.

---

## Phase 7: Hardening, QA & Launch Readiness
- **Goal:** Full E2E Playwright tests, PWA offline audio caching, accessibility audit, Veronica security sign-off, Ben final UI sign-off, production Neon/Vercel/R2/Oracle setup, and launch checklist completion.
- **Acceptance Criteria:** Zero failing tests, zero console errors, backup/restore drill documented, monitoring & alerts live.

---

## Phase 8: Post-Launch Operations & Content Expansion
- **Goal:** Monitor activation/Day-6 conversion/FSRS retention metrics, review human-flagged speaking checkpoints, tune FSRS weights, and plan the follow-on A1->A2/N5 programme.
