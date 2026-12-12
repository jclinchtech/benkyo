import { describe, expect, it } from "vitest";
import { normalizeJapaneseAnswer, romajiToHiragana } from "@/lib/ime";

describe("lib/ime", () => {
  it("converts basic romaji words and greetings cleanly", () => {
    expect(romajiToHiragana("watashi")).toBe("わたし");
    expect(romajiToHiragana("konnichiha")).toBe("こんにちは");
    expect(romajiToHiragana("konnichiwa")).toBe("こんにちわ");
    expect(romajiToHiragana("anna")).toBe("あんな");
    expect(romajiToHiragana("arigatou")).toBe("ありがとう");
  });

  it("handles double consonants (small tsu) and syllabic n", () => {
    expect(romajiToHiragana("kippu")).toBe("きっぷ");
    expect(romajiToHiragana("massugu")).toBe("まっすぐ");
    expect(romajiToHiragana("hon")).toBe("ほん");
    expect(romajiToHiragana("n'")).toBe("ん");
  });

  it("normalizes trailing Japanese punctuation and spacing", () => {
    expect(normalizeJapaneseAnswer(" 私は 学生 です。 ")).toBe("私は学生です");
    expect(normalizeJapaneseAnswer("ナイジェリアから来ました！")).toBe("ナイジェリアから来ました");
  });
});
