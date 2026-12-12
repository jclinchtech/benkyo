# BENKYO Shimatsu - UI/UX & Design System Specification

## 1. Visual Direction & Brand Tokens

BENKYO Shimatsu adopts a calm, tactile **Japanese Study Notebook** aesthetic ("Washi & Sumi") aligned with JTL visual standards:

- **Strict Brand Constraint:** **Zero purple** across all brand, accent, gradient, or status surfaces.
- **Color Palette (Semantic Tokens):**
  - `--bg`: `#FAF8F4` (Warm Washi Paper)
  - `--surface`: `#FFFFFF` (Elevated study card)
  - `--surface-muted`: `#F2EEE6` (Secondary container / kana tile bed)
  - `--border`: `#E4DDD0` (Subtle ink rule)
  - `--text`: `#171B24` (Sumi Charcoal Ink)
  - `--text-muted`: `#576071` (Slate Graphite)
  - `--primary`: `#1E3A5F` (Deep Aizome Indigo - primary actions & navigation)
  - `--accent`: `#C94A38` (Hanko Vermilion - active speaking/recording & key callouts)
  - `--success`: `#1D6F4E` (Matcha Pine - paired with check icon + text, never color alone)
  - `--warning`: `#A16207` (Amber Ochre - needs review / retry cue)
  - `--danger`: `#B91C1C` (Crimson - error / alert, paired with icon + text)
- **Typography:**
  - Latin UI & Headings: `Plus Jakarta Sans` / `Inter` (`sans`)
  - Japanese Script: `Noto Sans JP` (`--font-jp`, tabular clarity for kana/kanji + furigana `<ruby>` alignment)
  - Romaji & Pitch Notation: `JetBrains Mono` / clean monospace for mora breakdowns
- **Elevation & Radii:** Restraint over glow. Cards use `rounded-lg` (`<= 8px`) with crisp `1px` borders. Never nest cards inside cards.

---

## 2. Core Screen Map

1. **Public Entry & Curriculum Preview (`/`):** Immediately usable interactive Day 1 preview + placement check CTA + clear 60-day syllabus overview (no generic SaaS fluff).
2. **Auth (`/sign-in`, `/sign-up`):** Email/password + OAuth via Better Auth, clean validation states, link to privacy & recording retention notice.
3. **Learner Home (`/dashboard`):** Continue Day `N`, due FSRS review count, 4-axis skill progress (`Listening`, `Reading`, `Recall`, `Speaking`), non-punitive consistency streak, and next recommended action.
4. **Learning Path (`/learn`):** 12 Modules / 60 Days grouped cleanly; Days 1-6 marked `Free`, Days 7-60 showing lock/unlock state and lesson mastery badge (`not_started`, `in_progress`, `completed`, `needs_review`, `mastered`).
5. **Multimodal Lesson Player (`/learn/[day]`):**
   - **Desktop (`1366x900`):** Focused 1-column stage canvas (`max-width: 820px`) + compact collapsible 8-stage outline rail.
   - **Mobile (`390x844`):** Single-column layout, sticky bottom stage action bar (`Previous`, `Play Audio`, `Next`), `>= 44px` tap targets.
   - **Global Lesson Toggles:** `Furigana On/Off`, `Romaji On/Peek/Off` (reflecting the 3-stage fade-out), `Playback Speed (0.75x / 0.88x / 1.0x)`.
   - **Three Learning Mode Tabs inside Practice/Dialogue:**
     - **Voice:** Native playback, A-B loop, waveform, mic record (explicit user click), Azure pronunciation breakdown, and `"Use Text Fallback"` toggle.
     - **Text:** Interactive stroke-order canvas, romaji-to-kana IME input field, cloze, and word-tile assembly.
     - **Q&A:** Diagnostic quiz cards, Phase 1 **AI Roleplay Tutor** chat stage (with 3-step hint button & live 6-dimension rubric meter), and Lesson Q&A drawer.
6. **Kana & Script Trainer (`/kana`):** Interactive Gojuon Hiragana/Katakana chart with audio tap, stroke animation, and adaptive recognition/typing drills.
7. **FSRS Review Queue (`/review`):** Mixed listening, reading, recall, and speaking flashcards with 1-click confidence grading (`Again`, `Hard`, `Good`, `Easy`) and particle-contrast leech drills.
8. **AI Roleplay Studio (`/roleplay`):** Standalone scenario selector unlocked by Day progress.
9. **Billing & Unlock (`/billing`):** Transparent Module 1 Free vs. Full 60-Day comparison + Paystack / Flutterwave checkout + payment verification receipt state.
10. **Settings (`/settings`):** Voice playback speed default, furigana/romaji preferences, microphone & recording retention controls (auto-purge / delete recordings), and account deactivation request.
11. **Authoring & Admin Console (`/admin/curriculum`):** Content QA checklist, audio asset status/regeneration triggers, Q&A moderation, and payment reconciliation table.

---

## 3. Interaction & Accessibility Standards

- **Required Component States:** Every view implements explicit `loading` (skeletons), `empty`, `error` + `retry`, `success`, `disabled`, `focus-visible`, and `permission-denied` states.
- **Audio & Mic Safety:** Never auto-play microphone recording; display clear mic permission state; provide captions/transcripts for every audio clip and keyboard alternatives for every voice step.
- **Motion Policy:** Honor `prefers-reduced-motion` automatically; do not include an unrequested "Pause motion" button; avoid indefinite decorative autoplay.
- **No Color-Only Feedback:** Correct/incorrect states always pair semantic icons (`CheckCircle2`, `AlertCircle`) and concise diagnostic text explanations.
