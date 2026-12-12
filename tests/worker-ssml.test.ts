import { describe, expect, it } from "vitest";
import {
  buildGeminiTtsRequestBody,
  buildJapaneseSsml,
  computeAssetContentHash,
  escapeXml,
} from "../worker/jobs/ssml";

describe("worker/jobs/ssml", () => {
  it("escapes XML entities cleanly inside Japanese SSML output", () => {
    expect(escapeXml(`A & B <tag> "quoted"`)).toBe("A &amp; B &lt;tag&gt; &quot;quoted&quot;");
    const ssml = buildJapaneseSsml({
      text: "こんにちは & お元気ですか",
      voiceId: "ja-JP-NanamiNeural",
      ratePercent: "-10%",
    });
    expect(ssml).toContain('voice name="ja-JP-NanamiNeural"');
    expect(ssml).toContain("こんにちは &amp; お元気ですか");
    expect(ssml).toContain('prosody rate="-10%"');
  });

  it("builds structured Gemini TTS Interactions payload and deterministic content hashes", () => {
    const body = buildGeminiTtsRequestBody({
      text: "おはようございます。",
      voice: "Kore",
    });
    expect(body.model).toBe("gemini-3.8-flash-tts");
    expect(body.response_format.type).toBe("audio");
    expect(body.generation_config.speech_config[0]?.voice).toBe("Kore");

    const h1 = computeAssetContentHash("おはようございます", "Kore");
    const h2 = computeAssetContentHash("おはようございます", "Kore");
    const h3 = computeAssetContentHash("こんにちは", "Puck");
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1).toHaveLength(64);
  });
});
