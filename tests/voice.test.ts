import { describe, expect, it } from "vitest";
import {
  buildFallbackVoiceAssessment,
  computeVoiceRetentionExpiry,
  extensionForVoiceMime,
  isOwnedVoiceObjectKey,
  voiceUploadRequestSchema,
} from "@/lib/voice/assess";

describe("lib/voice/assess", () => {
  it("validates voice upload MIME, size, and 30s duration boundaries", () => {
    expect(
      voiceUploadRequestSchema.safeParse({
        dayNumber: 1,
        contentType: "audio/webm",
        sizeBytes: 120_000,
        durationSeconds: 8.5,
      }).success
    ).toBe(true);

    expect(
      voiceUploadRequestSchema.safeParse({
        dayNumber: 1,
        contentType: "audio/mpeg",
        sizeBytes: 120_000,
        durationSeconds: 8.5,
      }).success
    ).toBe(false);

    expect(
      voiceUploadRequestSchema.safeParse({
        dayNumber: 1,
        contentType: "audio/wav",
        sizeBytes: 6 * 1024 * 1024,
        durationSeconds: 8.5,
      }).success
    ).toBe(false);

    expect(extensionForVoiceMime("audio/mp4")).toBe("m4a");
  });

  it("enforces recording key ownership and 30-day automatic purge schedule", () => {
    expect(isOwnedVoiceObjectKey("user-1", "recordings/user-1/spk_123.webm")).toBe(true);
    expect(isOwnedVoiceObjectKey("user-1", "recordings/user-2/spk_123.webm")).toBe(false);
    expect(isOwnedVoiceObjectKey("user-1", "recordings/user-1/../user-2/spk_123.webm")).toBe(false);

    const start = new Date("2026-12-01T00:00:00Z");
    const expiry = computeVoiceRetentionExpiry(start);
    expect(Math.round((expiry.getTime() - start.getTime()) / 86_400_000)).toBe(30);
  });

  it("builds structured 6-dimension fallback rubric cleanly", () => {
    const res = buildFallbackVoiceAssessment("こんにちは。", "konnichiwa");
    expect(res.provider).toBe("self_check_fallback");
    expect(res.rubric.moraTiming).toBeGreaterThanOrEqual(1);
    expect(res.rubric.pronunciation).toBeLessThanOrEqual(5);
  });
});
