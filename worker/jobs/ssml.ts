import crypto from "node:crypto";

export const DEFAULT_JAPANESE_VOICES = {
  A: "ja-JP-NanamiNeural",
  B: "ja-JP-KeitaNeural",
} as const;

export const GEMINI_TTS_VOICES = {
  A: "Kore",
  B: "Puck",
} as const;

/** Escape reserved XML characters so SSML payloads cannot break on symbols. */
export function escapeXml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

/** Build Azure Cognitive Services Japanese SSML markup with controlled prosody rate. */
export function buildJapaneseSsml(params: {
  text: string;
  voiceId: string;
  ratePercent?: string;
}): string {
  const rate = params.ratePercent ?? "-8%";
  return [
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ja-JP">`,
    `  <voice name="${escapeXml(params.voiceId)}">`,
    `    <prosody rate="${escapeXml(rate)}">${escapeXml(params.text)}</prosody>`,
    `  </voice>`,
    `</speak>`,
  ].join("\n");
}

/** Build Gemini Interactions API TTS request body (`gemini-3.8-flash-tts`). */
export function buildGeminiTtsRequestBody(params: {
  text: string;
  voice: string;
  model?: string;
}) {
  return {
    model: params.model ?? "gemini-3.8-flash-tts",
    input: [
      {
        type: "user_input",
        content: [
          {
            type: "text",
            text: params.text,
          },
        ],
      },
    ],
    response_format: { type: "audio" },
    generation_config: {
      speech_config: [{ voice: params.voice }],
    },
    store: false,
    stream: false,
  };
}

/** Compute deterministic SHA-256 content hash for immutable S3/R2 object versioning. */
export function computeAssetContentHash(text: string, voiceId: string, rate = "-8%"): string {
  return crypto
    .createHash("sha256")
    .update(`${voiceId}|${rate}|${text.trim()}`, "utf8")
    .digest("hex");
}
