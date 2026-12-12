import { z } from "zod";

export const vocabItemSchema = z.object({
  key: z.string().min(1),
  japanese: z.string().min(1),
  kana: z.string().min(1),
  romaji: z.string().min(1),
  english: z.string().min(1),
  partOfSpeech: z.string().min(1),
  pitchAccent: z.string().default(""),
});

export const dialogueTurnSchema = z.object({
  sequenceNumber: z.number().int().min(1),
  speaker: z.enum(["A", "B"]),
  japaneseText: z.string().min(1),
  kanaText: z.string().min(1),
  romajiText: z.string().min(1),
  englishText: z.string().min(1),
});

export const exerciseSeedSchema = z.object({
  id: z.string().min(1),
  exerciseType: z.enum([
    "diagnostic_mcq",
    "particle_select",
    "verb_transform",
    "ime_production",
    "exit_check",
  ]),
  sortOrder: z.number().int().min(1),
  prompt: z.string().min(1),
  choices: z.array(z.object({ id: z.string().min(1), label: z.string().min(1) })).optional(),
  serverAnswerKey: z.object({
    canonicalAnswer: z.string().min(1),
    acceptedAlternatives: z.array(z.string()).default([]),
    explanation: z.string().min(1),
    commonMistakeFeedback: z.record(z.string(), z.string()).default({}),
  }),
});

export const lessonSeedSchema = z.object({
  dayNumber: z.number().int().min(1).max(60),
  moduleNumber: z.number().int().min(1).max(12),
  slug: z.string().min(1),
  title: z.string().min(1),
  isFreeTier: z.boolean(),
  isCheckpoint: z.boolean(),
  estimatedMinutes: z.number().int().min(10).max(45),
  objectives: z.array(z.string().min(1)).min(1),
  corePattern: z.object({
    japanese: z.string().min(1),
    kana: z.string().min(1),
    romaji: z.string().min(1),
    english: z.string().min(1),
    usageNote: z.string().min(1),
  }),
  grammar: z.object({
    pattern: z.string().min(1),
    functionSummary: z.string().min(1),
    explanation: z.string().min(1),
    formality: z.string().min(1),
    commonMistake: z.string().min(1),
  }),
  vocabulary: z.array(vocabItemSchema).min(3),
  dialogue: z.array(dialogueTurnSchema).min(2),
  pronunciationFocus: z.string().min(1),
  voiceoverScript: z.string().min(1),
  roleplay: z.object({
    aiPersona: z.string().min(1),
    scenarioGoal: z.string().min(1),
    starterJa: z.string().min(1),
    starterKana: z.string().min(1),
    starterEn: z.string().min(1),
    allowedGrammar: z.array(z.string().min(1)).min(1),
  }),
  tags: z.array(z.string().min(1)).min(1),
  exercises: z.array(exerciseSeedSchema).min(2),
});

export type LessonSeed = z.infer<typeof lessonSeedSchema>;
export type ExerciseSeed = z.infer<typeof exerciseSeedSchema>;
