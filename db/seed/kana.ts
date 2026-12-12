/**
 * Parallel Script Track Seed Dataset (Days 1-14 Hiragana, Days 15-24 Katakana,
 * Days 25-60 Core Survival Kanji) resolving the Day 57/58 script delay in the source brief.
 */

export interface ScriptSeedItem {
  id: string;
  scriptType: "hiragana" | "katakana" | "kanji";
  character: string;
  romaji: string;
  rowLabel: string;
  introducedDay: number;
  strokeCount: number;
  mnemonics: string;
}

export const SCRIPT_SEED_ITEMS: ScriptSeedItem[] = [
  // Day 1: Hiragana A-row
  { id: "hiragana-a", scriptType: "hiragana", character: "あ", romaji: "a", rowLabel: "A-row", introducedDay: 1, strokeCount: 3, mnemonics: "Crossbar with a sweeping loop like an 'a' inside." },
  { id: "hiragana-i", scriptType: "hiragana", character: "い", romaji: "i", rowLabel: "A-row", introducedDay: 1, strokeCount: 2, mnemonics: "Two side-by-side strokes like two 'i' pillars." },
  { id: "hiragana-u", scriptType: "hiragana", character: "う", romaji: "u", rowLabel: "A-row", introducedDay: 1, strokeCount: 2, mnemonics: "A short top dash above a curved 'u' hook." },
  { id: "hiragana-e", scriptType: "hiragana", character: "え", romaji: "e", rowLabel: "A-row", introducedDay: 1, strokeCount: 2, mnemonics: "Zigzag path resembling an energetic bird." },
  { id: "hiragana-o", scriptType: "hiragana", character: "お", romaji: "o", rowLabel: "A-row", introducedDay: 1, strokeCount: 3, mnemonics: "Crossed stem sweeping into a round 'o' loop." },

  // Day 2: Hiragana Ka-row
  { id: "hiragana-ka", scriptType: "hiragana", character: "か", romaji: "ka", rowLabel: "Ka-row", introducedDay: 2, strokeCount: 3, mnemonics: "A blade cutting with a crisp side dash." },
  { id: "hiragana-ki", scriptType: "hiragana", character: "き", romaji: "ki", rowLabel: "Ka-row", introducedDay: 2, strokeCount: 4, mnemonics: "Looks like an old-fashioned key." },
  { id: "hiragana-ku", scriptType: "hiragana", character: "く", romaji: "ku", rowLabel: "Ka-row", introducedDay: 2, strokeCount: 1, mnemonics: "One sharp corner like a cuckoo beak." },
  { id: "hiragana-ke", scriptType: "hiragana", character: "け", romaji: "ke", rowLabel: "Ka-row", introducedDay: 2, strokeCount: 3, mnemonics: "Looks like a wooden keg side profile." },
  { id: "hiragana-ko", scriptType: "hiragana", character: "こ", romaji: "ko", rowLabel: "Ka-row", introducedDay: 2, strokeCount: 2, mnemonics: "Two horizontal bars facing like koi." },

  // Day 3: Hiragana Sa-row
  { id: "hiragana-sa", scriptType: "hiragana", character: "さ", romaji: "sa", rowLabel: "Sa-row", introducedDay: 3, strokeCount: 3, mnemonics: "One horizontal stroke and a curved base like き without the second bar." },
  { id: "hiragana-shi", scriptType: "hiragana", character: "し", romaji: "shi", rowLabel: "Sa-row", introducedDay: 3, strokeCount: 1, mnemonics: "A fishing hook curving up gently ('shi')." },
  { id: "hiragana-su", scriptType: "hiragana", character: "す", romaji: "su", rowLabel: "Sa-row", introducedDay: 3, strokeCount: 2, mnemonics: "Crossed top with a tight spiral drop." },
  { id: "hiragana-se", scriptType: "hiragana", character: "せ", romaji: "se", rowLabel: "Sa-row", introducedDay: 3, strokeCount: 3, mnemonics: "Balanced seat frame." },
  { id: "hiragana-so", scriptType: "hiragana", character: "そ", romaji: "so", rowLabel: "Sa-row", introducedDay: 3, strokeCount: 1, mnemonics: "One continuous sewing stitch." },

  // Day 4: Hiragana Ta-row
  { id: "hiragana-ta", scriptType: "hiragana", character: "た", romaji: "ta", rowLabel: "Ta-row", introducedDay: 4, strokeCount: 4, mnemonics: "Clear 't' cross beside a miniature こ." },
  { id: "hiragana-chi", scriptType: "hiragana", character: "ち", romaji: "chi", rowLabel: "Ta-row", introducedDay: 4, strokeCount: 2, mnemonics: "Resembles a smiling cheerleader numeral 5." },
  { id: "hiragana-tsu", scriptType: "hiragana", character: "つ", romaji: "tsu", rowLabel: "Ta-row", introducedDay: 4, strokeCount: 1, mnemonics: "A rolling tsunami crest." },
  { id: "hiragana-te", scriptType: "hiragana", character: "て", romaji: "te", rowLabel: "Ta-row", introducedDay: 4, strokeCount: 1, mnemonics: "Single bent arm ('te' means hand)." },
  { id: "hiragana-to", scriptType: "hiragana", character: "と", romaji: "to", rowLabel: "Ta-row", introducedDay: 4, strokeCount: 2, mnemonics: "A toe with a small thorn." },

  // Day 5: Hiragana Na-row
  { id: "hiragana-na", scriptType: "hiragana", character: "な", romaji: "na", rowLabel: "Na-row", introducedDay: 5, strokeCount: 4, mnemonics: "Starts like た then ties a small knot." },
  { id: "hiragana-ni", scriptType: "hiragana", character: "に", romaji: "ni", rowLabel: "Na-row", introducedDay: 5, strokeCount: 3, mnemonics: "A kneecap beside two horizontal bars." },
  { id: "hiragana-nu", scriptType: "hiragana", character: "ぬ", romaji: "nu", rowLabel: "Na-row", introducedDay: 5, strokeCount: 2, mnemonics: "Twisted chopsticks and noodles with a loop." },
  { id: "hiragana-ne", scriptType: "hiragana", character: "ね", romaji: "ne", rowLabel: "Na-row", introducedDay: 5, strokeCount: 2, mnemonics: "Vertical post with a curled cat tail (neko)." },
  { id: "hiragana-no", scriptType: "hiragana", character: "の", romaji: "no", rowLabel: "Na-row", introducedDay: 5, strokeCount: 1, mnemonics: "One smooth loop like a 'no' sign." },

  // Day 6: Hiragana Ha-row
  { id: "hiragana-ha", scriptType: "hiragana", character: "は", romaji: "ha", rowLabel: "Ha-row", introducedDay: 6, strokeCount: 3, mnemonics: "H-shaped post with a small loop (pronounced wa as topic particle)." },
  { id: "hiragana-hi", scriptType: "hiragana", character: "ひ", romaji: "hi", rowLabel: "Ha-row", introducedDay: 6, strokeCount: 1, mnemonics: "A big wide smile ('hee')." },
  { id: "hiragana-fu", scriptType: "hiragana", character: "ふ", romaji: "fu", rowLabel: "Ha-row", introducedDay: 6, strokeCount: 4, mnemonics: "Mount Fuji peak flanked by two soft puffs." },
  { id: "hiragana-he", scriptType: "hiragana", character: "へ", romaji: "he", rowLabel: "Ha-row", introducedDay: 6, strokeCount: 1, mnemonics: "A gentle hill pointing up." },
  { id: "hiragana-ho", scriptType: "hiragana", character: "ほ", romaji: "ho", rowLabel: "Ha-row", introducedDay: 6, strokeCount: 4, mnemonics: "Like は but with a top roof bar." },

  // Day 7: Hiragana Ma-row
  { id: "hiragana-ma", scriptType: "hiragana", character: "ま", romaji: "ma", rowLabel: "Ma-row", introducedDay: 7, strokeCount: 3, mnemonics: "Double crossbar with a tied bottom loop." },
  { id: "hiragana-mi", scriptType: "hiragana", character: "み", romaji: "mi", rowLabel: "Ma-row", introducedDay: 7, strokeCount: 2, mnemonics: "Looks like the number 21 ('mi' at 21)." },
  { id: "hiragana-mu", scriptType: "hiragana", character: "む", romaji: "mu", rowLabel: "Ma-row", introducedDay: 7, strokeCount: 3, mnemonics: "Curled cow snout with a tail dot." },
  { id: "hiragana-me", scriptType: "hiragana", character: "め", romaji: "me", rowLabel: "Ma-row", introducedDay: 7, strokeCount: 2, mnemonics: "Like ぬ without the final knot ('me' = eye)." },
  { id: "hiragana-mo", scriptType: "hiragana", character: "も", romaji: "mo", rowLabel: "Ma-row", introducedDay: 7, strokeCount: 3, mnemonics: "Fishing hook with two bait bars ('more')." },

  // Day 8: Hiragana Ya-row
  { id: "hiragana-ya", scriptType: "hiragana", character: "や", romaji: "ya", rowLabel: "Ya-row", introducedDay: 8, strokeCount: 3, mnemonics: "Yak horns curving over a central stem." },
  { id: "hiragana-yu", scriptType: "hiragana", character: "ゆ", romaji: "yu", rowLabel: "Ya-row", introducedDay: 8, strokeCount: 2, mnemonics: "Round fish body swimming right." },
  { id: "hiragana-yo", scriptType: "hiragana", character: "よ", romaji: "yo", rowLabel: "Ya-row", introducedDay: 8, strokeCount: 2, mnemonics: "A yo-yo hanging from a small horizontal arm." },

  // Day 9: Hiragana Ra-row
  { id: "hiragana-ra", scriptType: "hiragana", character: "ら", romaji: "ra", rowLabel: "Ra-row", introducedDay: 9, strokeCount: 2, mnemonics: "Looks like numeral 5 cheering." },
  { id: "hiragana-ri", scriptType: "hiragana", character: "り", romaji: "ri", rowLabel: "Ra-row", introducedDay: 9, strokeCount: 2, mnemonics: "Two slender reeds swaying." },
  { id: "hiragana-ru", scriptType: "hiragana", character: "る", romaji: "ru", rowLabel: "Ra-row", introducedDay: 9, strokeCount: 1, mnemonics: "Number 3 ending in a closed ruby loop." },
  { id: "hiragana-re", scriptType: "hiragana", character: "れ", romaji: "re", rowLabel: "Ra-row", introducedDay: 9, strokeCount: 2, mnemonics: "Like ね without the final curl." },
  { id: "hiragana-ro", scriptType: "hiragana", character: "ろ", romaji: "ro", rowLabel: "Ra-row", introducedDay: 9, strokeCount: 1, mnemonics: "Like る without the loop (open road)." },

  // Day 10: Hiragana Wa-row
  { id: "hiragana-wa", scriptType: "hiragana", character: "わ", romaji: "wa", rowLabel: "Wa-row", introducedDay: 10, strokeCount: 2, mnemonics: "Like れ with a rounded outer belly." },
  { id: "hiragana-wo", scriptType: "hiragana", character: "を", romaji: "o", rowLabel: "Wa-row", introducedDay: 10, strokeCount: 3, mnemonics: "Object particle pronounced o." },
  { id: "hiragana-n", scriptType: "hiragana", character: "ん", romaji: "n", rowLabel: "Wa-row", introducedDay: 10, strokeCount: 1, mnemonics: "Curved cursive 'n' carrying a full mora beat." },

  // Days 11-14: Voiced Dakuten, Handakuten, Sokuon & Yoon
  { id: "hiragana-ga", scriptType: "hiragana", character: "が", romaji: "ga", rowLabel: "Dakuten", introducedDay: 11, strokeCount: 5, mnemonics: "か plus two dakuten marks changes k to g." },
  { id: "hiragana-za", scriptType: "hiragana", character: "ざ", romaji: "za", rowLabel: "Dakuten", introducedDay: 11, strokeCount: 5, mnemonics: "さ plus dakuten makes z." },
  { id: "hiragana-da", scriptType: "hiragana", character: "だ", romaji: "da", rowLabel: "Dakuten", introducedDay: 12, strokeCount: 6, mnemonics: "た plus dakuten makes d." },
  { id: "hiragana-ba", scriptType: "hiragana", character: "ば", romaji: "ba", rowLabel: "Dakuten", introducedDay: 12, strokeCount: 5, mnemonics: "は plus dakuten makes b." },
  { id: "hiragana-pa", scriptType: "hiragana", character: "ぱ", romaji: "pa", rowLabel: "Handakuten", introducedDay: 13, strokeCount: 4, mnemonics: "は plus small circle handakuten makes p." },
  { id: "hiragana-sokuon", scriptType: "hiragana", character: "っ", romaji: "(pause)", rowLabel: "Mora Timing", introducedDay: 14, strokeCount: 1, mnemonics: "Small tsu holds a 1-mora pause before the next consonant (きって)." },
  { id: "hiragana-kya", scriptType: "hiragana", character: "きゃ", romaji: "kya", rowLabel: "Yoon", introducedDay: 14, strokeCount: 7, mnemonics: "き combined with small ゃ blends into one mora." },

  // Days 15-24: Katakana Track
  { id: "katakana-a", scriptType: "katakana", character: "ア", romaji: "a", rowLabel: "A-row", introducedDay: 15, strokeCount: 2, mnemonics: "Angular axe blade." },
  { id: "katakana-i", scriptType: "katakana", character: "イ", romaji: "i", rowLabel: "A-row", introducedDay: 15, strokeCount: 2, mnemonics: "Slanted easel stand." },
  { id: "katakana-u", scriptType: "katakana", character: "ウ", romaji: "u", rowLabel: "A-row", introducedDay: 15, strokeCount: 3, mnemonics: "Boxy twin of う." },
  { id: "katakana-e", scriptType: "katakana", character: "エ", romaji: "e", rowLabel: "A-row", introducedDay: 15, strokeCount: 3, mnemonics: "Elevator I-beam shape." },
  { id: "katakana-o", scriptType: "katakana", character: "オ", romaji: "o", rowLabel: "A-row", introducedDay: 15, strokeCount: 3, mnemonics: "Opera singer arm pose." },

  { id: "katakana-ka", scriptType: "katakana", character: "カ", romaji: "ka", rowLabel: "Ka-row", introducedDay: 16, strokeCount: 2, mnemonics: "Same shape as か without the extra dash." },
  { id: "katakana-ki", scriptType: "katakana", character: "キ", romaji: "ki", rowLabel: "Ka-row", introducedDay: 16, strokeCount: 3, mnemonics: "Key teeth without the loop." },
  { id: "katakana-ku", scriptType: "katakana", character: "ク", romaji: "ku", rowLabel: "Ka-row", introducedDay: 16, strokeCount: 2, mnemonics: "Top cap and curved side." },
  { id: "katakana-ke", scriptType: "katakana", character: "ケ", romaji: "ke", rowLabel: "Ka-row", introducedDay: 16, strokeCount: 3, mnemonics: "Looks like a tilted K." },
  { id: "katakana-ko", scriptType: "katakana", character: "コ", romaji: "ko", rowLabel: "Ka-row", introducedDay: 16, strokeCount: 2, mnemonics: "Two corners of a box." },

  { id: "katakana-sa", scriptType: "katakana", character: "サ", romaji: "sa", rowLabel: "Sa-row", introducedDay: 17, strokeCount: 3, mnemonics: "Fence posts." },
  { id: "katakana-shi", scriptType: "katakana", character: "シ", romaji: "shi", rowLabel: "Sa-row", introducedDay: 17, strokeCount: 3, mnemonics: "Two horizontal dashes + upward stroke (contrast with ツ)." },
  { id: "katakana-su", scriptType: "katakana", character: "ス", romaji: "su", rowLabel: "Sa-row", introducedDay: 17, strokeCount: 2, mnemonics: "Skiing slope." },
  { id: "katakana-se", scriptType: "katakana", character: "セ", romaji: "se", rowLabel: "Sa-row", introducedDay: 17, strokeCount: 2, mnemonics: "Sharp version of せ." },
  { id: "katakana-so", scriptType: "katakana", character: "ソ", romaji: "so", rowLabel: "Sa-row", introducedDay: 17, strokeCount: 2, mnemonics: "One short tick + steep downward stroke (contrast with ン)." },

  { id: "katakana-ta", scriptType: "katakana", character: "タ", romaji: "ta", rowLabel: "Ta-row", introducedDay: 18, strokeCount: 3, mnemonics: "Tag with a corner tick." },
  { id: "katakana-chi", scriptType: "katakana", character: "チ", romaji: "chi", rowLabel: "Ta-row", introducedDay: 18, strokeCount: 3, mnemonics: "Cheerleader stand." },
  { id: "katakana-tsu", scriptType: "katakana", character: "ツ", romaji: "tsu", rowLabel: "Ta-row", introducedDay: 18, strokeCount: 3, mnemonics: "Two vertical ticks + downward sweep (contrast with シ)." },
  { id: "katakana-te", scriptType: "katakana", character: "テ", romaji: "te", rowLabel: "Ta-row", introducedDay: 18, strokeCount: 3, mnemonics: "Telephone pole." },
  { id: "katakana-to", scriptType: "katakana", character: "ト", romaji: "to", rowLabel: "Ta-row", introducedDay: 18, strokeCount: 2, mnemonics: "Totem pole." },

  { id: "katakana-na", scriptType: "katakana", character: "ナ", romaji: "na", rowLabel: "Na-row", introducedDay: 19, strokeCount: 2, mnemonics: "Crossed knife." },
  { id: "katakana-ni", scriptType: "katakana", character: "ニ", romaji: "ni", rowLabel: "Na-row", introducedDay: 19, strokeCount: 2, mnemonics: "Two horizontal bars (two = ni)." },
  { id: "katakana-nu", scriptType: "katakana", character: "ヌ", romaji: "nu", rowLabel: "Na-row", introducedDay: 19, strokeCount: 2, mnemonics: "Crossed noodle slice." },
  { id: "katakana-ne", scriptType: "katakana", character: "ネ", romaji: "ne", rowLabel: "Na-row", introducedDay: 19, strokeCount: 4, mnemonics: "Nest on a branch." },
  { id: "katakana-no", scriptType: "katakana", character: "ノ", romaji: "no", rowLabel: "Na-row", introducedDay: 19, strokeCount: 1, mnemonics: "One crisp diagonal slash." },

  { id: "katakana-ha", scriptType: "katakana", character: "ハ", romaji: "ha", rowLabel: "Ha-row", introducedDay: 20, strokeCount: 2, mnemonics: "Two parting strokes." },
  { id: "katakana-hi", scriptType: "katakana", character: "ヒ", romaji: "hi", rowLabel: "Ha-row", introducedDay: 20, strokeCount: 2, mnemonics: "Sideways heel." },
  { id: "katakana-fu", scriptType: "katakana", character: "フ", romaji: "fu", rowLabel: "Ha-row", introducedDay: 20, strokeCount: 1, mnemonics: "Simple hood curve." },
  { id: "katakana-he", scriptType: "katakana", character: "ヘ", romaji: "he", rowLabel: "Ha-row", introducedDay: 20, strokeCount: 1, mnemonics: "Identical to hiragana へ." },
  { id: "katakana-ho", scriptType: "katakana", character: "ホ", romaji: "ho", rowLabel: "Ha-row", introducedDay: 20, strokeCount: 4, mnemonics: "Holy cross with two side dots." },

  { id: "katakana-ma", scriptType: "katakana", character: "マ", romaji: "ma", rowLabel: "Ma-row", introducedDay: 21, strokeCount: 2, mnemonics: "Sharp manta wing." },
  { id: "katakana-mi", scriptType: "katakana", character: "ミ", romaji: "mi", rowLabel: "Ma-row", introducedDay: 21, strokeCount: 3, mnemonics: "Three slanted missile lines." },
  { id: "katakana-mu", scriptType: "katakana", character: "ム", romaji: "mu", rowLabel: "Ma-row", introducedDay: 21, strokeCount: 2, mnemonics: "Triangle cow face." },
  { id: "katakana-me", scriptType: "katakana", character: "メ", romaji: "me", rowLabel: "Ma-row", introducedDay: 21, strokeCount: 2, mnemonics: "X-mark scar." },
  { id: "katakana-mo", scriptType: "katakana", character: "モ", romaji: "mo", rowLabel: "Ma-row", introducedDay: 21, strokeCount: 3, mnemonics: "Boxy version of も." },

  { id: "katakana-ya", scriptType: "katakana", character: "ヤ", romaji: "ya", rowLabel: "Ya-row", introducedDay: 22, strokeCount: 2, mnemonics: "Angular version of や." },
  { id: "katakana-yu", scriptType: "katakana", character: "ユ", romaji: "yu", rowLabel: "Ya-row", introducedDay: 22, strokeCount: 2, mnemonics: "U-turn hook." },
  { id: "katakana-yo", scriptType: "katakana", character: "ヨ", romaji: "yo", rowLabel: "Ya-row", introducedDay: 22, strokeCount: 3, mnemonics: "Backward E." },

  { id: "katakana-ra", scriptType: "katakana", character: "ラ", romaji: "ra", rowLabel: "Ra-row", introducedDay: 23, strokeCount: 2, mnemonics: "Raptor claw under a bar." },
  { id: "katakana-ri", scriptType: "katakana", character: "リ", romaji: "ri", rowLabel: "Ra-row", introducedDay: 23, strokeCount: 2, mnemonics: "Two straight reeds." },
  { id: "katakana-ru", scriptType: "katakana", character: "ル", romaji: "ru", rowLabel: "Ra-row", introducedDay: 23, strokeCount: 2, mnemonics: "Two roots branching out." },
  { id: "katakana-re", scriptType: "katakana", character: "レ", romaji: "re", rowLabel: "Ra-row", introducedDay: 23, strokeCount: 1, mnemonics: "Razor sharp corner." },
  { id: "katakana-ro", scriptType: "katakana", character: "ロ", romaji: "ro", rowLabel: "Ra-row", introducedDay: 23, strokeCount: 3, mnemonics: "Square robot mouth." },

  { id: "katakana-wa", scriptType: "katakana", character: "ワ", romaji: "wa", rowLabel: "Wa-row", introducedDay: 24, strokeCount: 2, mnemonics: "Wine glass corner." },
  { id: "katakana-wo", scriptType: "katakana", character: "ヲ", romaji: "o", rowLabel: "Wa-row", introducedDay: 24, strokeCount: 3, mnemonics: "Rarely used katakana particle o." },
  { id: "katakana-n", scriptType: "katakana", character: "ン", romaji: "n", rowLabel: "Wa-row", introducedDay: 24, strokeCount: 2, mnemonics: "Horizontal tick + upward stroke (contrast with ソ)." },
  { id: "katakana-choonpu", scriptType: "katakana", character: "ー", romaji: "(long)", rowLabel: "Long Vowel", introducedDay: 24, strokeCount: 1, mnemonics: "Extends the preceding vowel by 1 mora (コーヒー)." },

  // Days 25-60: Core Survival Kanji
  { id: "kanji-en", scriptType: "kanji", character: "円", romaji: "en", rowLabel: "Money", introducedDay: 25, strokeCount: 4, mnemonics: "Japanese yen currency symbol." },
  { id: "kanji-nichiyou", scriptType: "kanji", character: "日", romaji: "hi / nichi", rowLabel: "Time", introducedDay: 27, strokeCount: 4, mnemonics: "Sun / day." },
  { id: "kanji-ji", scriptType: "kanji", character: "時", romaji: "ji", rowLabel: "Time", introducedDay: 29, strokeCount: 10, mnemonics: "Hour / time." },
  { id: "kanji-hito", scriptType: "kanji", character: "人", romaji: "hito / jin", rowLabel: "People", introducedDay: 31, strokeCount: 2, mnemonics: "Two legs walking: person." },
  { id: "kanji-watashi", scriptType: "kanji", character: "私", romaji: "watashi", rowLabel: "People", introducedDay: 33, strokeCount: 7, mnemonics: "I / me." },
  { id: "kanji-iku", scriptType: "kanji", character: "行", romaji: "i(ku)", rowLabel: "Verbs", introducedDay: 35, strokeCount: 6, mnemonics: "Crossroads: to go." },
  { id: "kanji-miru", scriptType: "kanji", character: "見", romaji: "mi(ru)", rowLabel: "Verbs", introducedDay: 37, strokeCount: 7, mnemonics: "Eye on legs: to look / watch." },
  { id: "kanji-eki", scriptType: "kanji", character: "駅", romaji: "eki", rowLabel: "Travel", introducedDay: 41, strokeCount: 14, mnemonics: "Train station." },
  { id: "kanji-densha", scriptType: "kanji", character: "電", romaji: "den", rowLabel: "Travel", introducedDay: 43, strokeCount: 13, mnemonics: "Electricity (電車 = train)." },
  { id: "kanji-taberu", scriptType: "kanji", character: "食", romaji: "ta(beru)", rowLabel: "Food", introducedDay: 46, strokeCount: 9, mnemonics: "To eat / meal." },
  { id: "kanji-nomu", scriptType: "kanji", character: "飲", romaji: "no(mu)", rowLabel: "Food", introducedDay: 48, strokeCount: 12, mnemonics: "To drink." },
  { id: "kanji-hon", scriptType: "kanji", character: "本", romaji: "hon", rowLabel: "Basics", introducedDay: 53, strokeCount: 5, mnemonics: "Tree root: book / origin (日本)." },
  { id: "kanji-go", scriptType: "kanji", character: "語", romaji: "go", rowLabel: "Basics", introducedDay: 55, strokeCount: 14, mnemonics: "Words + five + mouth: language (日本語)." },
  { id: "kanji-kuru", scriptType: "kanji", character: "来", romaji: "ku(ru)", rowLabel: "Verbs", introducedDay: 59, strokeCount: 7, mnemonics: "To come." },
];
