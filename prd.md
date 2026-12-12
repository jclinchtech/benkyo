# BENKYO Shimatsu - Product Requirements Document (PRD)

## 1. Product Overview

- **Product Name:** BENKYO Shimatsu
- **Domain:** B2C Japanese Language Learning Management System (LMS)
- **Target Proficiency:** Absolute beginner (A0) to confident beginner (early A1, with selected A2-style connectors) across a structured 60-day programme (15-25 minutes/day plus optional 5-minute review).
- **Core Thesis:** Passive reading fails beginner language learners. Every lesson drives daily active production across **Voice**, **Text**, and **Question & Answer (Q&A)**, backed by **FSRS spaced repetition** and **skill-dimension mastery tracking** where completion does not equal mastery.

---

## 2. Target Audience & Personas

1. **Absolute Beginner Self-Learner (Primary B2C):** Wants practical spoken and written Japanese for travel, culture, work, or personal mastery without getting lost in abstract grammar textbooks or trapped in permanent romaji.
2. **Busy / Mobile-First Learner (Nigeria & Global):** Studies in 15-25 minute blocks on mobile or desktop, often on variable mobile bandwidth; requires fast-loading segmented audio, PWA offline bundle caching, and clear daily resumption.
3. **False Beginner (Returning Learner):** Already recognises some hiragana or greetings; needs a 5-minute diagnostic placement test to start at the right module without grinding Day 1.
4. **Content Author & Linguistic Reviewer (Internal):** Authors/updates daily lessons, validates kana/kanji/pitch/translations, triggers batch Azure TTS generation, and moderates lesson Q&A threads.
5. **Platform Admin (Internal):** Manages pricing, payment reconciliation (Paystack/Flutterwave), AI rate limits, user lifecycle states, and audit logs.

---

## 3. Access & Monetization Model (Freemium)

| Tier | Scope | Access Rules |
| :--- | :--- | :--- |
| **Free Tier (Module 1)** | Days 1-6 (First Contact + Review 1 Checkpoint), Placement Check, Days 1-6 Kana Track, Free FSRS review for Module 1 items, and capped AI Roleplay preview | Available immediately on sign-up; no card required |
| **Full Programme Unlock (Paid)** | Days 7-60 (Modules 2-12), full Days 1-24 Kana & Kanji Track, unlimited FSRS queue, Azure Pronunciation Assessment, Phase 1 AI Roleplay Tutor across all unlocked days, Lesson Q&A threads, and Day 60 Final Assessment + Certificate | Unlocked via server-verified **Paystack** (NGN / local cards, bank transfer, USSD) or **Flutterwave** (NGN / USD / international cards & mobile money) |

- **Access Integrity:** Day gating (`dayNumber > 6`) is enforced exclusively on the server via `user_entitlements`. Unlocking paid content must never rely on client redirects or local state.

---

## 4. Core Multimodal Learning Methods

### 4.1 Voice & Audio Method
- **Listen Mode:** Segmented native `ja-JP` audio (separate Speaker A, Speaker B, vocabulary, pattern, and English narration), `0.75x` / `0.88x` / `1.0x` playback speeds, A-B phrase looping, and furigana/romaji display controls.
- **Repeat Mode:** Short phrase playback -> timed learner pause -> explicit mic recording -> Azure Speech `ja-JP` Pronunciation Assessment + mora-timing checklist + self-review toggle.
- **Shadow Mode:** Continuous dialogue playback with timed gaps so learners shadow Speaker A/B turns in rhythm.
- **Non-Mic Fallback:** Every speaking step offers a keyboard/text-production + self-audit listening path so microphone denial or noisy environments never block lesson completion.

### 4.2 Text & Script Method
- **Parallel Script Track (Days 1-24):** 4-5 Hiragana per day (Days 1-14) and 4-5 Katakana per day (Days 15-24), followed by foundational Kanji (Days 25-60).
- **Progressive Romaji Fade-Out:** Days 1-10 romaji shown by default; Days 11-25 hidden behind tap-to-peek; Days 26-60 kana-first with furigana toggle.
- **Interactive Stroke Canvas:** Guided stroke-order drawing for Hiragana, Katakana, and core Kanji.
- **Deterministic IME Input Trainer:** Accepts romaji input converted in real time to kana (e.g., `watashi` -> `わたし`, `kippu` -> `きっぷ`) alongside native Japanese keyboard input, validating accepted polite/casual variants.
- **Cloze, Token Ordering, Dictation & Micro-Journaling:** Fill-in-the-blank particles, word-tile sentence assembly, audio dictation, and short 1-3 sentence written responses.

### 4.3 Question & Answer (Q&A) Method
- **Tier 1 - Diagnostic Q&A Drills:** Multiple-choice, particle-contrast, verb-conjugation, and situational response questions with diagnostic explanations (explaining why a distractor is wrong) and server-side answer keys.
- **Tier 2 - AI Conversational Roleplay Tutor (Phase 1):** Interactive scenario dialogue (e.g., cafe ordering, station directions, hotel check-in, weekend plans) bounded strictly to vocabulary and grammar unlocked up to the learner's current Day `N`. Offers 3-step progressive hints and scores responses on the 6-dimension rubric (`relevance`, `vocabulary`, `grammar`, `intelligibility`, `mora_timing`, `continuity`).
- **Tier 3 - Lesson-Anchored Q&A Threads:** Learners post questions tied to a specific day or grammar pattern; admins/instructors post verified replies that promote to a searchable lesson FAQ.

---

## 5. Adaptive Progression & Mastery Rules

1. **Lesson States:** `not_started`, `in_progress`, `completed`, `needs_review`, `mastered`.
2. **Completion != Mastery:** Finishing a lesson sets `completed` (or `needs_review` if exit-check/recall thresholds fail). `mastered` requires passing spaced retrieval checks on subsequent days via **FSRS**.
3. **4-Axis Skill Tracking:** Vocabulary and grammar items track independent mastery scores for `listening`, `reading`, `recall`, and `speaking`.
4. **Leech & Recovery Engine:** Repeated mistakes on particles (e.g., `は` vs `が`, `に` vs `で`) trigger targeted 2-minute contrast drills; multi-day absences trigger a gentle diagnostic warm-up instead of resetting progress.
5. **Checkpoints & Final Assessment:** Module reviews on Days 6, 10, 15, 20, 26, 30, 36, 40, 45, 50, 56, and a comprehensive Day 60 Assessment (20 vocab, 10 grammar/particle, 10 listening, kana test, 2-minute roleplay, and written self-introduction) issuing a completion record.

---

## 6. Non-Goals (MVP Boundaries)

- No multi-tenant B2B school portal or parent-child account hierarchies in Phase 1.
- No JLPT N5 certification claim (BENKYO builds A0 -> early A1+ practical competence; N5 prep is a separate follow-on track).
- No native iOS/Android App Store binaries in Phase 1 (mobile-first Responsive Web App + PWA offline audio caching comes first).
- No live human 1-on-1 video tutoring marketplace inside Phase 1.

---

## 7. Success Metrics (First 90 Days Post-Launch)

- **Day-1 Activation:** >= 70% of registered learners complete Day 1 including at least 1 spoken or text-fallback exit check.
- **Module 1 Completion (Day 6):** >= 40% of activated learners reach the Day 6 checkpoint.
- **Free-to-Paid Conversion:** Conversion rate from Day 6 checkpoint to Paystack/Flutterwave full unlock.
- **Retention & Retrieval Accuracy:** >= 75% FSRS recall retention at Day 14 and Day 30 checkpoints.
- **Technical Reliability:** Audio playback startup < 400ms on cached/CDN assets; zero unverified payment unlocks; zero answer-key leaks.
