import { z } from "zod";

export const PRIMARY_GOALS = [
  {
    id: "travel_japan",
    label: "Travel & Dining in Japan",
    detail: "Order food, ask directions, and navigate stations confidently.",
  },
  {
    id: "career_work",
    label: "Career & Business",
    detail: "Prepare for work, remote teams, or relocations involving Japan.",
  },
  {
    id: "anime_culture",
    label: "Media & Culture",
    detail: "Follow Japanese shows, podcasts, and everyday expressions.",
  },
  {
    id: "study_relocate",
    label: "Living or Studying",
    detail: "Build polite daily survival habits for school or neighborhoods.",
  },
  {
    id: "exam_jlpt",
    label: "JLPT N5 Foundation",
    detail: "Lock in core Hiragana, Katakana, grammar, and listening.",
  },
  {
    id: "personal_curiosity",
    label: "Curiosity & Mind Challenge",
    detail: "Enjoy structured daily progress with voice, script, and AI chat.",
  },
] as const;

export const EXPERIENCE_LEVELS = [
  {
    id: "complete_beginner",
    label: "Starting from scratch",
    detail: "Begin at Day 1 greetings and the A-row Hiragana track.",
    recommendedDay: 1,
  },
  {
    id: "know_some_phrases",
    label: "Know a few polite phrases",
    detail: "Quickly sharpen introductions and origin from Day 3.",
    recommendedDay: 3,
  },
  {
    id: "read_hiragana",
    label: "Can read basic Hiragana",
    detail: "Jump into People & Objects grammar from Day 7.",
    recommendedDay: 7,
  },
  {
    id: "basic_grammar",
    label: "Have early study experience",
    detail: "Reinforce Katakana & Everyday Routine from Day 15.",
    recommendedDay: 15,
  },
] as const;

export const SCRIPT_COMFORTS = [
  {
    id: "need_romaji",
    label: "Keep Romaji visible",
    detail: "Show phonetic Latin hints alongside Kana while building confidence.",
  },
  {
    id: "learning_kana",
    label: "Parallel Kana + Furigana",
    detail: "Default to Hiragana hints and fade Romaji out smoothly after Day 10.",
  },
  {
    id: "kana_confident",
    label: "Hide Romaji right away",
    detail: "Train pure Japanese script recognition from Day 1.",
  },
] as const;

export const PREFERRED_FOCUSES = [
  {
    id: "speaking_voice",
    label: "Voice & Pronunciation",
    detail: "Daily listening speed controls and shadowed speaking.",
  },
  {
    id: "writing_kana",
    label: "Script, Tracing & IME",
    detail: "Kana stroke pad, furigana, and Japanese typing.",
  },
  {
    id: "ai_roleplay",
    label: "Q&A & AI Roleplay",
    detail: "Live bounded conversation scenarios and drills.",
  },
  {
    id: "balanced_all",
    label: "All 3 Modalities Balanced",
    detail: "Full 20-minute daily Voice, Text, and Q&A cycle.",
  },
] as const;

export const DAILY_TARGETS = [10, 15, 20, 30] as const;

export const DISCOVERY_SOURCES = [
  { id: "x_twitter", label: "X / Twitter" },
  { id: "youtube_tiktok", label: "YouTube or TikTok" },
  { id: "friend_referral", label: "Friend or Community" },
  { id: "google_search", label: "Search Engine" },
  { id: "direct_other", label: "Direct / Other" },
] as const;

export const onboardingSurveySchema = z.object({
  primaryGoal: z.enum([
    "travel_japan",
    "career_work",
    "anime_culture",
    "study_relocate",
    "exam_jlpt",
    "personal_curiosity",
  ]),
  reasonNote: z.string().trim().max(240).default(""),
  experienceLevel: z.enum([
    "complete_beginner",
    "know_some_phrases",
    "read_hiragana",
    "basic_grammar",
  ]),
  scriptComfort: z.enum(["need_romaji", "learning_kana", "kana_confident"]),
  preferredFocus: z.enum(["speaking_voice", "writing_kana", "ai_roleplay", "balanced_all"]),
  dailyMinutesTarget: z.union([z.literal(10), z.literal(15), z.literal(20), z.literal(30)]),
  discoverySource: z
    .enum(["x_twitter", "youtube_tiktok", "friend_referral", "google_search", "direct_other"])
    .default("direct_other"),
});

export type OnboardingSurveyInput = z.infer<typeof onboardingSurveySchema>;

/** Compute tailored start day (within safe beginner checkpoints) from onboarding answers. */
export function computeRecommendedDay(
  experienceLevel: OnboardingSurveyInput["experienceLevel"]
): number {
  const match = EXPERIENCE_LEVELS.find((lvl) => lvl.id === experienceLevel);
  return match?.recommendedDay ?? 1;
}

/** Label lookup helper for Admin telemetry charts and learner profile banners. */
export function getGoalLabel(goalId: string): string {
  return PRIMARY_GOALS.find((g) => g.id === goalId)?.label ?? goalId;
}

export function getExperienceLabel(levelId: string): string {
  return EXPERIENCE_LEVELS.find((l) => l.id === levelId)?.label ?? levelId;
}

export function getFocusLabel(focusId: string): string {
  return PREFERRED_FOCUSES.find((f) => f.id === focusId)?.label ?? focusId;
}

export function getDiscoveryLabel(sourceId: string): string {
  return DISCOVERY_SOURCES.find((d) => d.id === sourceId)?.label ?? sourceId;
}
