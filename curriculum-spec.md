# BENKYO Shimatsu - Audited & Expanded Curriculum Specification

This document upgrades the **BENKYO 60-Day Japanese Beginner Learning Programme** into a complete, LMS-ready curriculum specification covering **Voice**, **Text**, and **Question & Answer (Q&A)** modalities.

---

## 1. Summary of Source Curriculum Audit & Fixes

The original 60-day brief provides strong pedagogical foundations (completion != mastery, daily active speaking, segmented native audio, safety notes on allergies and phone privacy). The following concrete gaps in the source document are resolved here:

### 1.1 Resolved Source Defects
1. **Script Sequencing Paradox (Fixed):**
   - *Source Defect:* Section 1 mandated *"Hiragana first, then introductory katakana and selected kanji"* and *"reduce romaji"*, yet Days 1-56 used kanji and katakana in dialogues without inline romaji/furigana, while delaying Hiragana consolidation to Day 57 and Katakana introduction to Day 58.
   - *Resolution:* Introduce a parallel **Days 1-24 Script Track** (Days 1-14 Hiragana, Days 15-24 Katakana) plus a **Furigana toggle** on all kanji from Day 1, and convert Days 57-58 into **Script Fluency & Mixed-Text Reading Mastery** checkpoints.
2. **Vocabulary-to-Dialogue Leaks (Fixed):**
   - **Day 11:** Added `引き出し` (*hikidashi*, drawer) to Day 11 vocabulary (used in the Day 11 dialogue).
   - **Day 18:** Moved/pre-introduced `コーヒー` (*kohi*, coffee) or annotated it cleanly before Day 19's dedicated drink lesson.
   - **Day 24:** Added `きれい` (*kirei*, clean/pretty - na-adjective exception) explicitly or aligned the pronunciation note with Day 37 where `きれい` is formally taught.
   - **Day 49:** Replaced the truncated phone placeholder `ゼロ・九・〇……です` with a complete, valid fictional sample number (`ゼロ・八・ゼロ・一・二・三・四・五・六・七・八`) so Japanese TTS never fails on ellipses.
3. **Boilerplate Lesson Objectives & Exercise Descriptions (Fixed):**
   - Replace identical boilerplate (`"Use the target expression in a short, meaningful everyday exchange."`) with measurable per-day objectives, exact target pattern tags, and concrete exercise items with distractors and diagnostic feedback.

---

## 2. Parallel Script Track (Days 1-24) & Romaji Fade-Out Policy

### 2.1 Daily Script Micro-Track (3-4 minutes inside each lesson)

| Days | Script Focus | Characters Covered | Reading & Writing Practice |
| :--- | :--- | :--- | :--- |
| **1-3** | Hiragana Rows 1-3 | `あいうえお`, `かきくけこ`, `さしすせそ` | Audio-to-kana tap, stroke-order canvas, romaji-to-kana typing |
| **4-6** | Hiragana Rows 4-6 + Module 1 Check | `たちつてと`, `なにぬねの`, `はひふへほ` | Recognise `こんにちは`, `はじめまして`, `わたし` in pure kana |
| **7-10** | Hiragana Rows 7-10 + Module 2 Check | `まみむめも`, `やゆよ`, `らりるれろ`, `わをん` | Read `これ`, `それ`, `あれ`, `だれ`, `かばん` without romaji |
| **11-14** | Dakuten, Handakuten, Small `っ` & `ゃゅょ` | `がざだばぱ` + `きゃ/しゅ/ちょ` + `っ` | Contrast drills (`おばさん` vs `おばあさん`, `きて` vs `きって`) |
| **15-18** | Katakana Rows 1-5 | `ア-オ`, `カ-コ`, `サ-ソ`, `タ-ト`, `ナ-ノ` | Loanword reading (`トイレ`, `コーヒー`, `パン`) |
| **19-24** | Katakana Rows 6-10 + Long Vowel `ー` | `ハ-ホ`, `マ-モ`, `ヤ-ヨ`, `ラ-ロ`, `ワヲン`, `ー` | Loanword dictation (`ホテル`, `メニュー`, `ラーメン`, `コンビニ`) |
| **25-56** | Core Survival Kanji (2-3 per module) | Numbers `一..十`, `円`, `時`, `日`, `人`, `私`, `駅`, `見`, `食`, `飲`, `行`, `来` | Contextual recognition with toggleable furigana |
| **57-60** | Mixed-Script Fluency & Final Exam | Hiragana + Katakana + Core Kanji in signs, menus, and dialogues | Timed optional reading check + written self-introduction |

### 2.2 Three-Stage Romaji Fade-Out Rule

- **Stage 1 (Days 1-10):** Japanese (with furigana) + kana + romaji shown by default. Learner can toggle romaji off at any time.
- **Stage 2 (Days 11-25):** Romaji hidden by default behind a **Tap-to-Peek** pill per phrase; furigana remains enabled.
- **Stage 3 (Days 26-60):** Kana + toggleable furigana only; romaji is available only in the pronunciation breakdown drawer for struggling items.

---

## 3. Daily Multimodal Lesson Flow (20-25 Minutes Target)

Each day executes as an interactive sequence inside the **Lesson Player**, balancing **Voice**, **Text**, and **Q&A**:

1. **Recall Warm-Up (2 min) - Q&A / Retrieval:** 3-5 FSRS-due items from prior days across listening, reading, and typing.
2. **Script Micro-Drill (3 min) - Text:** Today's 3-5 Hiragana/Katakana/Kanji characters with stroke canvas and IME typing.
3. **New Vocabulary (3 min) - Voice + Text:** 5-8 words with native audio, slow audio, pitch-accent contour marker, POS tag, and contextual example.
4. **Core Speech Pattern (3 min) - Text + Voice:** One reusable grammar pattern with polarity/politeness note, literal vs. natural gloss, and particle highlight.
5. **Model Dialogue (3 min) - Voice + Comprehension Q&A:** Separate Speaker A / Speaker B audio tracks, speed toggle (`0.75x`, `0.88x`, `1.0x`), A-B loop, and 1 comprehension question.
6. **Guided Speaking & Shadowing (4 min) - Voice:** Repeat-after-speaker + shadowing track with learner pause + Azure `ja-JP` pronunciation check (with keyboard fallback).
7. **Practice & AI Roleplay Q&A (4-5 min) - Q&A + Text:** Mix of word-ordering, particle contrast, verb transformation, IME typing, and a **3-5 turn Day-Bounded AI Roleplay** scenario.
8. **Exit Check (1 min) - Unassisted Production:** Answer the day's core question via voice or Japanese text without reading the model.

---

## 4. Canonical Lesson Content Schema (Typed JSON / Database Seed)

Every daily lesson is normalized into typed records (no unstructured markdown scraping at runtime):

```ts
export interface LessonSeed {
  dayNumber: number; // 1..60
  moduleNumber: number; // 1..12
  slug: string;
  title: string;
  isCheckpoint: boolean;
  isFreeTier: boolean; // true for Days 1..6
  estimatedMinutes: number;
  objectives: string[];
  scriptFocus: {
    track: "hiragana" | "katakana" | "kanji" | "mixed";
    characters: string[];
  };
  vocabulary: Array<{
    key: string;
    japanese: string;
    kana: string;
    romaji: string;
    english: string;
    partOfSpeech: "noun" | "verb" | "i_adj" | "na_adj" | "adverb" | "expression" | "counter";
    pitchAccent?: string; // e.g. "LHH" or mora drop index
    exampleJapanese: string;
    exampleEnglish: string;
    tags: string[];
  }>;
  grammarPatterns: Array<{
    key: string;
    pattern: string;
    functionSummary: string;
    formality: "polite" | "neutral" | "casual_context";
    explanation: string;
    commonMistake: string;
  }>;
  dialogue: {
    scenarioTitle: string;
    turns: Array<{
      sequence: number;
      speaker: "A" | "B";
      japanese: string;
      kana: string;
      romaji: string;
      english: string;
    }>;
  };
  roleplayPrompt: {
    aiPersona: string;
    scenarioGoal: string;
    minTurns: number;
    maxTurns: number;
    allowedGrammarKeys: string[];
    starterPromptJa: string;
    starterPromptEn: string;
  };
  exercises: Array<{
    key: string;
    type:
      | "listen_choose"
      | "meaning_to_ja"
      | "word_order"
      | "particle_select"
      | "verb_transform"
      | "kana_recognition"
      | "kana_stroke"
      | "ime_dictation"
      | "dialogue_completion"
      | "speaking_response"
      | "exit_check";
    prompt: string;
    promptAudioAssetKey?: string;
    choices?: Array<{ id: string; label: string; kana?: string }>;
    // Stored ONLY in exercise_answer_keys table on the server:
    serverAnswerKey: {
      canonical: string;
      acceptedAlternatives: string[];
      explanation: string;
      commonMistakeFeedback: Record<string, string>;
      grammarKey?: string;
    };
  }>;
}
```

---

## 5. Audio Asset & Narration Specification

All 11 segmented asset types from the original BENKYO spec remain mandatory, stored as immutable versioned objects on Cloudflare R2:

- Naming convention: `v{contentVersion}/day-{001..060}/{assetType}-{itemKey}-{lang}.mp3` (or `.ogg`/Opus + `.mp3` fallback).
- Each segment stores `provider` (`azure_speech`), `voiceId` (`ja-JP-NanamiNeural`, `ja-JP-KeitaNeural`, `en-NG-AbeoNeural` / `en-US-AvaNeural`), `languageCode`, `durationMs`, `contentHash` (SHA-256 of SSML/source text), and `qaStatus` (`pending`, `verified`, `rejected`).
- **Incremental Regeneration:** The Oracle VPS worker hashes source text + SSML voice config before calling Azure Speech; unchanged segments are skipped.

---

## 6. Speaking & Q&A Evaluation Rubric (6 Dimensions)

Both **Tier 2 AI Roleplay** and **Checkpoints (Days 6, 15, 30, 45, 60)** evaluate responses across six transparent dimensions (scored `1-5`, never a single opaque number):

1. **Response Relevance:** Did the learner directly answer the prompt or ask a valid follow-up?
2. **Vocabulary:** Did they select appropriate unlocked words?
3. **Grammar & Particles:** Were particles (`は/が/を/に/で/の/と/から/まで`) and polite endings (`です/ます/ました`) used properly?
4. **Intelligibility (Voice):** Could a listener understand the utterance?
5. **Mora Timing (Voice):** Were long vowels, small `っ`, and syllabic `ん` timed cleanly?
6. **Confidence & Continuity:** Did the learner complete the thought or use repair phrases (`もう一度お願いします`) to recover?
