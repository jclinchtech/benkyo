import { z } from "zod";

export const SUGGESTION_CATEGORIES = [
  "feature",
  "lesson_content",
  "audio_voice",
  "bug_fix",
  "other",
] as const;

export type SuggestionCategory = (typeof SUGGESTION_CATEGORIES)[number];

export const SUGGESTION_STATUSES = ["new", "planned", "added", "archived"] as const;
export type SuggestionStatus = (typeof SUGGESTION_STATUSES)[number];

export const SUGGESTION_CATEGORY_LABELS: Record<SuggestionCategory, string> = {
  feature: "New Feature or Tool",
  lesson_content: "Lesson, Vocabulary, or Grammar",
  audio_voice: "Audio or Pronunciation Practice",
  bug_fix: "Something Broken or Confusing",
  other: "General Feedback",
};

export const SUGGESTION_STATUS_LABELS: Record<SuggestionStatus, string> = {
  new: "New",
  planned: "Planned",
  added: "Added",
  archived: "Archived",
};

export const createSuggestionSchema = z.object({
  category: z.enum(SUGGESTION_CATEGORIES),
  title: z.string().trim().min(3, "Please add a short title (at least 3 characters).").max(100),
  details: z
    .string()
    .trim()
    .min(10, "Please describe what you would like added (at least 10 characters).")
    .max(1200),
  pagePath: z.string().trim().max(120).optional(),
});

export const updateSuggestionStatusSchema = z.object({
  suggestionId: z.string().trim().min(4).max(120),
  status: z.enum(SUGGESTION_STATUSES),
  adminNote: z.string().trim().max(500).optional(),
});

export function sanitizeSuggestionText(value: string): string {
  return value.replace(/[<>]/g, "").trim();
}

export function sanitizePagePath(value?: string): string {
  if (!value) return "/";
  const clean = value.replace(/[<>]/g, "").trim();
  return clean.startsWith("/") ? clean.slice(0, 120) : "/";
}
