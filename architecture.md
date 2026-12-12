# BENKYO Shimatsu - System Architecture

## 1. Architectural Style & Stack Summary

BENKYO Shimatsu is built as a **modular monolith** in **Next.js App Router** (strict TypeScript, Yarn, no `/src` directory, `proxy.ts` convention), backed by **Neon Serverless PostgreSQL**, **Better Auth**, **Cloudflare R2**, **Oracle Cloud VPS**, **Azure AI Speech**, **Google Gemini API**, **Upstash Redis**, and **Paystack + Flutterwave**.

### Why This Stack (Decision Record from `servers.md`)
- **Neon Serverless PostgreSQL (over Supabase):** Chosen because Supabase free-tier app slots are exhausted. Neon provides full PostgreSQL 17 relational integrity, database branching for staging/curriculum migrations, connection pooling, and zero vendor auth lock-in.
- **Better Auth (stored in Neon):** First-party authentication, email/password + OAuth, session management, and RBAC without per-MAU SaaS billing.
- **Cloudflare R2:** Zero-egress object storage for ~1,500+ versioned curriculum audio clips plus private, short-lived signed URLs for learner voice recordings.
- **Oracle Cloud VPS (Docker Worker):** Runs long-running batch Azure TTS SSML generation, `ffmpeg` loudness normalization/silence padding, optional Whisper fallback transcription, and scheduled 30-day voice recording retention purge jobs without hitting serverless function timeouts.

---

## 2. System Context Diagram

```mermaid
flowchart TB
    Learner["Learner Browser / PWA (Desktop & Mobile)"]
    Admin["Content Author / Admin Browser"]

    subgraph Web["Next.js App Router (Node.js Runtime, Strict TS, Yarn)"]
        UI["RSC Pages + Multimodal Lesson Player + Kana Canvas + AI Roleplay UI"]
        API["Route Handlers & Server Actions (Zod Validation, Rate Limits)"]
        Auth["Better Auth + Session Guard + RBAC"]
        Grader["Server Grader & FSRS Engine"]
        Billing["Paystack & Flutterwave Checkout + Webhook Verifier"]
        AIGW["Bounded AI Roleplay & Speech Assessment Gateway"]
    end

    subgraph Persistence["Data, Storage & Workers"]
        Neon[("Neon PostgreSQL")]
        Redis[("Upstash Redis (Rate Limits & Short Cache)")]
        R2[("Cloudflare R2 (Public Audio CDN + Private Recordings)")]
        Oracle["Oracle Cloud VPS (Docker Worker: TTS, ffmpeg, Purge)"]
    end

    subgraph Providers["External Services"]
        Azure["Azure AI Speech (ja-JP Neural TTS + Pronunciation Assessment)"]
        Gemini["Google Gemini API (Day-Bounded Roleplay Tutor)"]
        Paystack["Paystack API"]
        Flutterwave["Flutterwave API"]
    end

    Learner --> UI
    Admin --> UI
    UI --> API
    API --> Auth
    Auth --> Grader & Billing & AIGW
    Grader --> Neon
    Billing --> Paystack & Flutterwave & Neon
    AIGW --> Redis & Azure & Gemini & Neon
    Learner -->|Signed PUT / Cached GET| R2
    Oracle --> Neon & Azure & R2
```

---

## 3. Modular Monolith Boundaries

Inside the Next.js codebase (`app/`, `components/`, `db/`, `lib/`, `worker/`):

1. **Identity & Lifecycle (`lib/auth.ts`, `db/schema.ts`):** Better Auth sessions, RBAC (`learner`, `content_author`, `admin`), and non-destructive account lifecycle transitions.
2. **Curriculum & CMS (`lib/curriculum/`):** Modules 1-12, Days 1-60, Script Track (Days 1-24 Kana + Core Kanji), vocabulary, grammar patterns, dialogues, and publishing state machine (`draft` -> `linguistic_qa` -> `audio_generating` -> `audio_reviewed` -> `published`).
3. **Entitlements & Billing (`lib/payments/`):** Free access check (`dayNumber <= 6`) vs. paid full-course unlock (`user_entitlements`), Paystack/Flutterwave checkout initialization, webhook signature verification, replay guard, and provider re-verification.
4. **Exercise & Grading Engine (`lib/grader/`):** Server-side evaluation of MCQ, particle selection, verb transformation, deterministic Japanese IME input (`lib/ime.ts`), and word-order tasks against isolated `exercise_answer_keys`.
5. **Voice & Audio Pipeline (`lib/voice/`, `worker/`):** Signed R2 upload URLs for learner audio, Azure Pronunciation Assessment (`ja-JP`) scoring, and Oracle VPS batch SSML TTS + `ffmpeg` normalization.
6. **AI Roleplay Tutor (`lib/ai/`):** Server-side prompt builder injecting *only* vocabulary and grammar from Days `1..unlockedDay`, structured Zod JSON parsing, 3-tier hints, and 6-dimension rubric scoring.
7. **FSRS Spaced Repetition (`lib/fsrs.ts`):** Tracks independent memory state (`stability`, `difficulty`, `elapsed_days`, `scheduled_days`, `reps`, `lapses`, `state`) per `(userId, itemType, itemId, skillAxis)`.
8. **Q&A & Community (`lib/qa/`):** Lesson-anchored questions, verified answers, and FAQ promotion.

---

## 4. Database Schema (Neon PostgreSQL + Drizzle ORM)

### Core Tables Overview

- **Identity & Lifecycle:**
  - `users` (Better Auth core + `role`, `account_status`, `visibility_status`, `deactivated_at`, `closed_at`, `restricted_at`, `anonymized_at`, `retention_until`, `legal_hold_until`, `deactivation_reason`, `placement_day`)
  - `sessions`, `accounts`, `verifications` (Better Auth)
  - `account_lifecycle_events` (immutable audit of status changes)
  - `audit_logs` (actor, action, target_type, target_id, metadata_json, ip_hash, created_at)
- **Billing & Entitlements (Freemium):**
  - `products` (`full_course_60d`, server-authoritative `price_ngn_kobo`, `price_usd_cents`, `is_active`)
  - `payment_transactions` (`id`, `user_id`, `product_id`, `provider` [`paystack` | `flutterwave`], `reference`, `idempotency_key`, `amount_minor`, `currency`, `status` [`pending` | `verified` | `failed` | `refunded`], `provider_payload`, `verified_at`, `created_at`)
  - `webhook_events` (`id`, `provider`, `provider_event_id`, `signature_valid`, `processed_at`, `payload_hash` - unique `(provider, provider_event_id)` prevents replay)
  - `user_entitlements` (`id`, `user_id`, `scope` [`full_programme`], `source_transaction_id`, `status` [`active` | `revoked`], `granted_at`, `expires_at`)
- **Curriculum & Audio:**
  - `modules` (`id`, `module_number`, `title`, `theme`, `start_day`, `end_day`)
  - `lessons` (`id`, `module_id`, `day_number`, `slug`, `title`, `is_free_tier`, `is_checkpoint`, `estimated_minutes`, `objectives_json`, `script_focus_json`, `content_version`, `publish_status`)
  - `vocabulary_items` (`id`, `key`, `japanese`, `kana`, `romaji`, `english`, `part_of_speech`, `pitch_accent`, `example_ja`, `example_en`, `tags_json`)
  - `grammar_patterns` (`id`, `key`, `pattern`, `function_summary`, `explanation`, `formality`, `common_mistake`)
  - `lesson_vocabulary`, `lesson_grammar` (join tables with `sort_order`)
  - `dialogue_turns` (`id`, `lesson_id`, `sequence_number`, `speaker`, `japanese_text`, `kana_text`, `romaji_text`, `english_text`, `audio_asset_id`)
  - `script_items` (`id`, `script_type` [`hiragana` | `katakana` | `kanji`], `character`, `romaji`, `introduced_day`, `stroke_count`, `stroke_svg_path`, `mnemonics`)
  - `audio_assets` (`id`, `lesson_id`, `asset_type`, `item_key`, `language_code`, `voice_provider`, `voice_id`, `r2_key`, `duration_ms`, `content_hash`, `content_version`, `qa_status`, `created_at`)
- **Exercises & Isolated Answer Keys:**
  - `exercises` (`id`, `lesson_id`, `exercise_type`, `sort_order`, `prompt`, `prompt_audio_asset_id`, `choices_json`, `config_json`)
  - `exercise_answer_keys` (**SERVER ONLY:** `exercise_id` PK/FK, `canonical_answer`, `accepted_alternatives_json`, `explanation`, `common_mistake_feedback_json`, `grammar_pattern_id`)
  - `exercise_attempts` (`id`, `user_id`, `exercise_id`, `submitted_answer`, `is_correct`, `feedback_shown`, `created_at`)
- **Adaptive Learning, Voice, AI & Q&A:**
  - `user_lesson_progress` (`user_id`, `lesson_id`, `status` [`not_started` | `in_progress` | `completed` | `needs_review` | `mastered`], `voice_completed`, `text_completed`, `qa_completed`, `exit_check_passed`, `last_activity_at`)
  - `fsrs_cards` (`id`, `user_id`, `item_type` [`vocab` | `grammar` | `script`], `item_id`, `skill_axis` [`listening` | `reading` | `recall` | `speaking`], `stability`, `difficulty`, `due_at`, `last_reviewed_at`, `reps`, `lapses`, `state`)
  - `speaking_attempts` (`id`, `user_id`, `lesson_id`, `prompt_key`, `r2_object_key`, `transcript`, `rubric_scores_json`, `azure_accuracy`, `azure_fluency`, `self_reviewed`, `retention_expires_at`, `purged_at`, `created_at`)
  - `ai_roleplay_sessions` (`id`, `user_id`, `lesson_id`, `unlocked_day_cap`, `status`, `turn_count`, `final_rubric_json`, `created_at`)
  - `ai_roleplay_turns` (`id`, `session_id`, `turn_number`, `role` [`assistant` | `user`], `japanese_text`, `kana_text`, `english_hint`, `correction_note`, `created_at`)
  - `lesson_qa_threads` (`id`, `lesson_id`, `user_id`, `title`, `body`, `is_pinned_faq`, `status`, `created_at`)
  - `lesson_qa_replies` (`id`, `thread_id`, `user_id`, `is_verified_answer`, `body`, `created_at`)

---

## 5. Key API & Integration Flows

### 5.1 Paystack & Flutterwave Unlock Flow
1. Authenticated user clicks **Unlock Days 7-60** on `/billing`.
2. `POST /api/billing/checkout` (Zod validated, `provider: "paystack" | "flutterwave"`):
   - Reads authoritative price from `products` table (never from request body).
   - Generates unique `reference` + `idempotency_key`, inserts `payment_transactions` (`status = 'pending'`), calls provider initialize endpoint, returns `authorization_url` / payment link.
3. Webhook (`POST /api/webhooks/paystack` or `POST /api/webhooks/flutterwave`):
   - Reads raw request text, verifies `x-paystack-signature` (HMAC SHA-512) or `verif-hash` (timing-safe string compare).
   - Inserts `webhook_events` `(provider, provider_event_id)` - if duplicate, returns `200 OK` idempotently without re-processing.
   - Calls provider `verify` API to confirm `status === "success"`, `amount >= expectedAmountMinor`, `currency === expectedCurrency`.
   - Inside a Neon DB transaction: marks `payment_transactions.status = 'verified'`, inserts `user_entitlements`, writes `audit_logs`.
4. `GET /api/billing/verify?reference=...` provides synchronous UI reconciliation fallback after redirect using the same server verification helper.

### 5.2 Voice Recording & Azure Pronunciation Flow
1. User taps **Record** (explicit user action after mic permission).
2. `POST /api/voice/upload-url` verifies session + entitlement + rate limit, creates a short-lived (120s) R2 presigned PUT URL scoped to `recordings/{userId}/{attemptId}.webm` (`Content-Length <= 5MB`), and creates a pending `speaking_attempts` row with `retention_expires_at = now() + 30 days`.
3. Browser uploads audio directly to R2 (never buffering 5MB audio inside Vercel/Next.js API memory).
4. `POST /api/voice/assess` triggers server-side download of the R2 clip (or streams to Azure Speech Pronunciation Assessment `ja-JP`), computes the 6-dimension rubric, updates `speaking_attempts`, and schedules FSRS `speaking` axis update.

### 5.3 Phase 1 AI Roleplay Tutor Flow
1. `POST /api/roleplay/sessions` loads the learner's `unlockedDay` and fetches *only* vocabulary keys + grammar keys for Days `1..unlockedDay`.
2. `POST /api/roleplay/sessions/[id]/turns` checks per-user daily rate limits in Upstash Redis, validates learner text/transcript (max 300 chars), sends bounded context + conversation history to Gemini with a strict JSON response schema (`replyJa`, `replyKana`, `hintEn`, `feedback`, `rubricDelta`, `completedScenario`), and persists turns.

---

## 6. Deployment & Operations Topology

- **Web App:** Deployed on **Vercel** (Node.js runtime, Fluid Compute, `vercel.ts` or Vercel project settings) connected to **Neon Serverless PostgreSQL** (via pooled connection string) and **Upstash Redis**.
- **Object Storage / CDN:** **Cloudflare R2** (`audio.benkyoshimatsu.com` public cache for versioned lesson audio; private bucket for learner recordings).
- **Oracle Cloud VPS (`worker/`):** Docker Compose container running:
  - Batch curriculum TTS generator (Azure Speech SSML -> `ffmpeg` `-16 LUFS` normalization + silence trimming -> R2 upload -> `audio_assets` DB upsert).
  - Daily cron/queue worker purging expired `speaking_attempts` objects in R2 (`retention_expires_at < now()`), and executing account anonymization/purge checks after retention clearance.
- **PWA Offline Audio Caching:** Service Worker caches the active module's R2 audio clips + JSON lesson shell (excluding answer keys) in IndexedDB/CacheStorage for resilient low-bandwidth study.
