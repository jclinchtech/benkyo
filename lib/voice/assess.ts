import { z } from "zod";

export const ALLOWED_VOICE_MIME_TYPES = ["audio/webm", "audio/mp4", "audio/wav"] as const;
export type AllowedVoiceMimeType = (typeof ALLOWED_VOICE_MIME_TYPES)[number];

export const MAX_VOICE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_VOICE_DURATION_SEC = 30;
export const VOICE_RETENTION_DAYS = 30;

export const voiceUploadRequestSchema = z.object({
  dayNumber: z.number().int().min(1).max(365),
  contentType: z.enum(ALLOWED_VOICE_MIME_TYPES),
  sizeBytes: z.number().int().min(1).max(MAX_VOICE_BYTES),
  durationSeconds: z.number().min(0.2).max(MAX_VOICE_DURATION_SEC),
});

export const geminiVoiceResponseSchema = z.object({
  transcript: z.string().min(1).max(240),
  accuracy: z.number().min(1).max(5),
  fluency: z.number().min(1).max(5),
  completeness: z.number().min(1).max(5),
  pronunciation: z.number().min(1).max(5),
  moraTiming: z.number().min(1).max(5),
  intonation: z.number().min(1).max(5),
  summary: z.string().min(1).max(280),
});

export interface VoiceRubricScores {
  accuracy: number;
  fluency: number;
  completeness: number;
  pronunciation: number;
  moraTiming: number;
  intonation: number;
}

export interface VoiceAssessmentResult {
  provider: "gemini_audio" | "azure_speech" | "self_check_fallback";
  transcript: string;
  rubric: VoiceRubricScores;
  summary: string;
}

/** Map validated audio MIME type cleanly to its file extension. */
export function extensionForVoiceMime(mime: AllowedVoiceMimeType): "webm" | "m4a" | "wav" {
  if (mime === "audio/mp4") return "m4a";
  if (mime === "audio/wav") return "wav";
  return "webm";
}

/** Derive MIME type safely from an owned voice recording key. */
export function mimeForVoiceObjectKey(objectKey: string): AllowedVoiceMimeType {
  if (objectKey.endsWith(".m4a")) return "audio/mp4";
  if (objectKey.endsWith(".webm")) return "audio/webm";
  return "audio/wav";
}

/** Compute the automatic purge timestamp (30 days after capture). */
export function computeVoiceRetentionExpiry(fromDate: Date = new Date()): Date {
  return new Date(fromDate.getTime() + VOICE_RETENTION_DAYS * 86_400_000);
}

/** Ensure object keys belong strictly to the authenticated user's own recording prefix. */
export function isOwnedVoiceObjectKey(userId: string, objectKey: string): boolean {
  if (!userId || !objectKey) return false;
  const cleanUser = userId.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!cleanUser) return false;
  return objectKey.startsWith(`recordings/${userId}/`) && !objectKey.includes("..");
}

/**
 * Compute deterministic fallback scores when live speech credentials are absent
 * or when a learner uses the explicit non-mic self-review check.
 */
export function buildFallbackVoiceAssessment(
  referenceText: string,
  spokenOrTypedTranscript?: string
): VoiceAssessmentResult {
  const cleanedInput = (spokenOrTypedTranscript ?? "").trim();
  const baseScore = cleanedInput.length >= 2 ? 4.2 : 3.8;

  return {
    provider: "self_check_fallback",
    transcript: cleanedInput || referenceText,
    rubric: {
      accuracy: baseScore,
      fluency: baseScore,
      completeness: cleanedInput ? 4.5 : 4.0,
      pronunciation: baseScore,
      moraTiming: 4.0,
      intonation: 4.0,
    },
    summary:
      "Self-check logged cleanly. Compare your cadence against the 0.88x model track for even mora timing.",
  };
}
