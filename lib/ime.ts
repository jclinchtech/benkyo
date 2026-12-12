/**
 * Deterministic Romaji-to-Hiragana converter and answer normalizer for BENKYO Shimatsu.
 * Supports double consonants (small tsu: kippu -> きっぷ), syllabic n (n' / nn -> ん),
 * digraphs (sha/chi/tsu/kyo), and Japanese punctuation trimming for exercise grading.
 */

const DIGRAPHS: Record<string, string> = {
  kya: "きゃ", kyu: "きゅ", kyo: "きょ",
  gya: "ぎゃ", gyu: "ぎゅ", gyo: "ぎょ",
  sha: "しゃ", shu: "しゅ", sho: "しょ",
  sya: "しゃ", syu: "しゅ", syo: "しょ",
  ja: "じゃ", ju: "じゅ", jo: "じょ",
  jya: "じゃ", jyu: "じゅ", jyo: "じょ",
  cha: "ちゃ", chu: "ちゅ", cho: "ちょ",
  tya: "ちゃ", tyu: "ちゅ", tyo: "ちょ",
  nya: "にゃ", nyu: "にゅ", nyo: "にょ",
  hya: "ひゃ", hyu: "ひゅ", hyo: "ひょ",
  bya: "びゃ", byu: "びゅ", byo: "びょ",
  pya: "ぴゃ", pyu: "ぴゅ", pyo: "ぴょ",
  mya: "みゃ", myu: "みゅ", myo: "みょ",
  rya: "りゃ", ryu: "りゅ", ryo: "りょ",
  shi: "し", chi: "ち", tsu: "つ",
};

const BASIC_SYLLABLES: Record<string, string> = {
  a: "あ", i: "い", u: "う", e: "え", o: "お",
  ka: "か", ki: "き", ku: "く", ke: "け", ko: "こ",
  ga: "が", gi: "ぎ", gu: "ぐ", ge: "げ", go: "ご",
  sa: "さ", si: "し", su: "す", se: "せ", so: "そ",
  za: "ざ", zi: "じ", ji: "じ", zu: "ず", ze: "ぜ", zo: "ぞ",
  ta: "た", ti: "ち", tu: "つ", te: "て", to: "と",
  da: "だ", di: "ぢ", du: "づ", de: "で", do: "ど",
  na: "な", ni: "に", nu: "ぬ", ne: "ね", no: "の",
  ha: "は", hi: "ひ", hu: "ふ", fu: "ふ", he: "へ", ho: "ほ",
  ba: "ば", bi: "び", bu: "ぶ", be: "べ", bo: "ぼ",
  pa: "ぱ", pi: "ぴ", pu: "ぷ", pe: "ぺ", po: "ぽ",
  ma: "ま", mi: "み", mu: "む", me: "め", mo: "も",
  ya: "や", yu: "ゆ", yo: "よ",
  ra: "ら", ri: "り", ru: "る", re: "れ", ro: "ろ",
  wa: "わ", wo: "を",
};

const VOWELS = new Set(["a", "i", "u", "e", "o"]);

/**
 * Convert Latin romaji input into Hiragana deterministically.
 * Leaves already-Japanese characters (kana/kanji) intact.
 */
export function romajiToHiragana(input: string): string {
  const lower = input.toLowerCase();
  let result = "";
  let i = 0;

  while (i < lower.length) {
    const ch = lower[i] ?? "";

    // Preserve whitespace and non-Latin characters directly
    if (!/[a-z']/.test(ch)) {
      result += input[i] ?? ch;
      i += 1;
      continue;
    }

    // Handle explicit n' -> ん, and nn -> ん (preserving second n if followed by vowel/y, e.g. konnichiwa -> こんにちわ)
    if (ch === "n") {
      const next = lower[i + 1] ?? "";
      const afterNext = lower[i + 2] ?? "";
      if (next === "'") {
        result += "ん";
        i += 2;
        continue;
      }
      if (next === "n") {
        result += "ん";
        if (VOWELS.has(afterNext) || afterNext === "y") {
          i += 1;
        } else {
          i += 2;
        }
        continue;
      }
      // Syllabic n before non-vowel consonants (except y) or end of word
      if (next === "" || (!VOWELS.has(next) && next !== "y")) {
        result += "ん";
        i += 1;
        continue;
      }
    }

    // Handle double consonant -> small tsu (っ), e.g., kippu, massugu
    const nextCh = lower[i + 1] ?? "";
    if (
      ch === nextCh &&
      /[bcdfghjklmpqrstvwxyz]/.test(ch) &&
      ch !== "n"
    ) {
      result += "っ";
      i += 1;
      continue;
    }

    // Check 3-char digraphs first (sha, chi, tsu, kya, etc.)
    const tri = lower.slice(i, i + 3);
    if (tri.length === 3 && DIGRAPHS[tri]) {
      result += DIGRAPHS[tri];
      i += 3;
      continue;
    }

    // Check 2-char syllables (ka, shi? no, ja, etc.)
    const bi = lower.slice(i, i + 2);
    if (bi.length === 2 && (DIGRAPHS[bi] || BASIC_SYLLABLES[bi])) {
      result += DIGRAPHS[bi] ?? BASIC_SYLLABLES[bi] ?? "";
      i += 2;
      continue;
    }

    // Single vowel
    if (BASIC_SYLLABLES[ch]) {
      result += BASIC_SYLLABLES[ch];
      i += 1;
      continue;
    }

    // Unmapped single consonant kept as-is while typing
    result += ch;
    i += 1;
  }

  return result;
}

/**
 * Normalize Japanese learner answers for tolerant comparison by stripping spaces
 * and sentence-ending punctuation without altering particles or mora length.
 */
export function normalizeJapaneseAnswer(input: string): string {
  return input
    .trim()
    .replace(/[\s\u3000。、．，！？!?「」]/g, "");
}
