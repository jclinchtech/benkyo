import crypto from "node:crypto";

export const GEMINI_TTS_VOICES = {
  A: "Kore",
  B: "Puck",
} as const;

const MAX_CACHE_ENTRIES = 120;
const audioCache = new Map<string, Buffer>();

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

function getCacheKey(text: string, speaker: "A" | "B", model: string): string {
  return crypto
    .createHash("sha256")
    .update(`${model}:${speaker}:${text}`, "utf8")
    .digest("hex");
}

function setCachedAudio(key: string, buffer: Buffer) {
  if (audioCache.has(key)) {
    audioCache.delete(key);
  } else if (audioCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = audioCache.keys().next().value;
    if (oldest) audioCache.delete(oldest);
  }
  audioCache.set(key, buffer);
}

/** Look up cached synthesized audio without consuming an upstream Gemini request. */
export function getCachedJapaneseAudio(params: {
  text: string;
  speaker: "A" | "B";
  model: string;
}): Buffer | null {
  const key = getCacheKey(params.text, params.speaker, params.model);
  const hit = audioCache.get(key);
  if (!hit) return null;
  // Refresh LRU order cleanly
  audioCache.delete(key);
  audioCache.set(key, hit);
  return hit;
}

export interface SynthesizeAudioResult {
  buffer: Buffer | null;
  quotaExhausted?: boolean;
  errorStatus?: number;
}

/** Synthesize Japanese speech (`audio/wav`) via Gemini Interactions TTS (`gemini-3.8-flash-tts`), reporting quota exhaustion. */
export async function synthesizeJapaneseAudioWithStatus(params: {
  text: string;
  speaker: "A" | "B";
  apiKey: string;
  model: string;
}): Promise<SynthesizeAudioResult> {
  const cached = getCachedJapaneseAudio(params);
  if (cached) return { buffer: cached };

  const voice = params.speaker === "B" ? GEMINI_TTS_VOICES.B : GEMINI_TTS_VOICES.A;
  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": params.apiKey,
      },
      body: JSON.stringify(
        buildGeminiTtsRequestBody({
          text: params.text,
          voice,
          model: params.model,
        })
      ),
    });

    if (!response.ok) {
      return {
        buffer: null,
        quotaExhausted: response.status === 429,
        errorStatus: response.status,
      };
    }

    const json = (await response.json()) as {
      steps?: Array<{
        content?: Array<{
          type?: string;
          mime_type?: string;
          data?: string;
        }>;
      }>;
    };

    const audioPart = json.steps?.[0]?.content?.find(
      (part) => part.type === "audio" && typeof part.data === "string" && part.data.length > 0
    );
    if (!audioPart?.data) return { buffer: null };

    const buffer = Buffer.from(audioPart.data, "base64");
    if (buffer.length < 44) return { buffer: null };

    const key = getCacheKey(params.text, params.speaker, params.model);
    setCachedAudio(key, buffer);
    return { buffer };
  } catch {
    return { buffer: null };
  }
}

/** Synthesize Japanese speech (`audio/wav`) via Gemini Interactions TTS (`gemini-3.8-flash-tts`). */
export async function synthesizeJapaneseAudio(params: {
  text: string;
  speaker: "A" | "B";
  apiKey: string;
  model: string;
}): Promise<Buffer | null> {
  const res = await synthesizeJapaneseAudioWithStatus(params);
  return res.buffer;
}
