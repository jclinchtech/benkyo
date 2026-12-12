/**
 * Curriculum preview data for Module 1 (Days 1-6 Free Tier) and the Days 1-24 Script Track.
 * Notice: serverAnswerKey is omitted from client-facing lesson view projections.
 */

export interface CurriculumVocabItem {
  key: string;
  japanese: string;
  kana: string;
  romaji: string;
  english: string;
  partOfSpeech: string;
  pitchAccent: string;
}

export interface CurriculumDialogueTurn {
  sequence: number;
  speaker: "A" | "B";
  japanese: string;
  kana: string;
  romaji: string;
  english: string;
}

export interface CurriculumDayPreview {
  dayNumber: number;
  moduleNumber: number;
  title: string;
  isFreeTier: boolean;
  isCheckpoint: boolean;
  estimatedMinutes: number;
  objective: string;
  scriptTrack: {
    label: string;
    characters: Array<{ char: string; romaji: string; strokes: number }>;
  };
  corePattern: {
    japanese: string;
    kana: string;
    romaji: string;
    english: string;
    usageNote: string;
  };
  vocabulary: CurriculumVocabItem[];
  dialogue: CurriculumDialogueTurn[];
  roleplayStarter: {
    aiPersona: string;
    goal: string;
    starterJa: string;
    starterKana: string;
    starterEn: string;
  };
  sampleQuestion: {
    id: string;
    prompt: string;
    choices: Array<{ id: string; label: string }>;
  };
}

export const MODULE_SUMMARIES = [
  { moduleNumber: 1, days: "1-6", title: "First Contact", outcome: "Greetings & self-introduction", free: true },
  { moduleNumber: 2, days: "7-10", title: "People & Objects", outcome: "Identify people, things & ownership", free: false },
  { moduleNumber: 3, days: "11-15", title: "Places & Directions", outcome: "Locate things & ask directions", free: false },
  { moduleNumber: 4, days: "16-20", title: "Everyday Routine", outcome: "Time, work, meals & drinks", free: false },
  { moduleNumber: 5, days: "21-26", title: "Shopping & Preferences", outcome: "Ask prices & express wants", free: false },
  { moduleNumber: 6, days: "27-30", title: "Past & Future", outcome: "Talk about yesterday & tomorrow", free: false },
  { moduleNumber: 7, days: "31-36", title: "Social Conversation", outcome: "Invitations, ability & habits", free: false },
  { moduleNumber: 8, days: "37-40", title: "Description", outcome: "Adjectives, weather & comparisons", free: false },
  { moduleNumber: 9, days: "41-45", title: "Travel", outcome: "Transport, tickets & hotel check-in", free: false },
  { moduleNumber: 10, days: "46-50", title: "Food & Service", outcome: "Restaurant orders & repair phrases", free: false },
  { moduleNumber: 11, days: "51-56", title: "Connected Speech", outcome: "Reasons, te-form sequences & comparisons", free: false },
  { moduleNumber: 12, days: "57-60", title: "Script Fluency & Exam", outcome: "Mixed kana fluency & 2-min final interview", free: false },
] as const;

export const MODULE_ONE_DAYS: CurriculumDayPreview[] = [
  {
    dayNumber: 1,
    moduleNumber: 1,
    title: "Greetings and First Encounters",
    isFreeTier: true,
    isCheckpoint: false,
    estimatedMinutes: 18,
    objective: "Greet someone appropriately by time of day and respond politely to お元気ですか。",
    scriptTrack: {
      label: "Hiragana Row 1 (あ-お)",
      characters: [
        { char: "あ", romaji: "a", strokes: 3 },
        { char: "い", romaji: "i", strokes: 2 },
        { char: "う", romaji: "u", strokes: 2 },
        { char: "え", romaji: "e", strokes: 2 },
        { char: "お", romaji: "o", strokes: 3 },
      ],
    },
    corePattern: {
      japanese: "こんにちは。",
      kana: "こんにちは。",
      romaji: "konnichiwa",
      english: "Hello / good afternoon.",
      usageNote: "The character は is pronounced wa in こんにちは. Add ございます to make morning greetings polite.",
    },
    vocabulary: [
      { key: "ohayou", japanese: "おはようございます", kana: "おはようございます", romaji: "ohayoo gozaimasu", english: "Good morning (polite)", partOfSpeech: "expression", pitchAccent: "LHHHHHHL" },
      { key: "konnichiwa", japanese: "こんにちは", kana: "こんにちは", romaji: "konnichiwa", english: "Hello / Good afternoon", partOfSpeech: "expression", pitchAccent: "LHHHH" },
      { key: "konbanwa", japanese: "こんばんは", kana: "こんばんは", romaji: "konbanwa", english: "Good evening", partOfSpeech: "expression", pitchAccent: "LHHHH" },
      { key: "hajimemashite", japanese: "はじめまして", kana: "はじめまして", romaji: "hajimemashite", english: "Nice to meet you", partOfSpeech: "expression", pitchAccent: "LHHHL" },
      { key: "arigatou", japanese: "ありがとうございます", kana: "ありがとうございます", romaji: "arigatoo gozaimasu", english: "Thank you (polite)", partOfSpeech: "expression", pitchAccent: "LHLL" },
    ],
    dialogue: [
      { sequence: 1, speaker: "A", japanese: "こんにちは。", kana: "こんにちは。", romaji: "Konnichiwa.", english: "Hello." },
      { sequence: 2, speaker: "B", japanese: "こんにちは。", kana: "こんにちは。", romaji: "Konnichiwa.", english: "Hello." },
      { sequence: 3, speaker: "A", japanese: "お元気ですか。", kana: "おげんきですか。", romaji: "Ogenki desu ka.", english: "How are you?" },
      { sequence: 4, speaker: "B", japanese: "はい、元気です。", kana: "はい、げんきです。", romaji: "Hai, genki desu.", english: "Yes, I am well." },
    ],
    roleplayStarter: {
      aiPersona: "Tanaka (Friendly Tokyo neighbour)",
      goal: "Exchange an afternoon greeting and answer お元気ですか。",
      starterJa: "こんにちは！お元気ですか。",
      starterKana: "こんにちは！おげんきですか。",
      starterEn: "Hello! How are you?",
    },
    sampleQuestion: {
      id: "d1-q1",
      prompt: "You meet a colleague at 8:30 AM in the office. Which greeting fits best?",
      choices: [
        { id: "a", label: "おはようございます (ohayoo gozaimasu)" },
        { id: "b", label: "こんばんは (konbanwa)" },
        { id: "c", label: "さようなら (sayoonara)" },
      ],
    },
  },
  {
    dayNumber: 2,
    moduleNumber: 1,
    title: "Introducing Yourself",
    isFreeTier: true,
    isCheckpoint: false,
    estimatedMinutes: 18,
    objective: "Ask someone's name with お名前は何ですか and state your own using 私は＿＿です。",
    scriptTrack: {
      label: "Hiragana Row 2 (か-こ)",
      characters: [
        { char: "か", romaji: "ka", strokes: 3 },
        { char: "き", romaji: "ki", strokes: 4 },
        { char: "く", romaji: "ku", strokes: 1 },
        { char: "け", romaji: "ke", strokes: 3 },
        { char: "こ", romaji: "ko", strokes: 2 },
      ],
    },
    corePattern: {
      japanese: "私は＿＿です。",
      kana: "わたしは＿＿です。",
      romaji: "watashi wa ____ desu",
      english: "I am ____.",
      usageNote: "Topic particle は is written ha but pronounced wa. The final u in です is very light in natural speech.",
    },
    vocabulary: [
      { key: "watashi", japanese: "私", kana: "わたし", romaji: "watashi", english: "I / me", partOfSpeech: "noun", pitchAccent: "LHH" },
      { key: "namae", japanese: "名前", kana: "なまえ", romaji: "namae", english: "name", partOfSpeech: "noun", pitchAccent: "LHH" },
      { key: "nani", japanese: "何", kana: "なに", romaji: "nani", english: "what", partOfSpeech: "noun", pitchAccent: "HL" },
      { key: "gakusei", japanese: "学生", kana: "がくせい", romaji: "gakusei", english: "student", partOfSpeech: "noun", pitchAccent: "LHHH" },
      { key: "kaishain", japanese: "会社員", kana: "かいしゃいん", romaji: "kaishain", english: "company employee", partOfSpeech: "noun", pitchAccent: "LHLLL" },
    ],
    dialogue: [
      { sequence: 1, speaker: "A", japanese: "お名前は何ですか。", kana: "おなまえはなんですか。", romaji: "Onamae wa nan desu ka.", english: "What is your name?" },
      { sequence: 2, speaker: "B", japanese: "私はアレックスです。", kana: "わたしはあれっくすです。", romaji: "Watashi wa Arekkusu desu.", english: "I am Alex." },
      { sequence: 3, speaker: "A", japanese: "はじめまして。", kana: "はじめまして。", romaji: "Hajimemashite.", english: "Nice to meet you." },
    ],
    roleplayStarter: {
      aiPersona: "Sato (Study group partner)",
      goal: "State your name politely and greet Sato for the first time.",
      starterJa: "はじめまして。お名前は何ですか。",
      starterKana: "はじめまして。おなまえはなんですか。",
      starterEn: "Nice to meet you. What is your name?",
    },
    sampleQuestion: {
      id: "d2-q1",
      prompt: "Which particle marks the topic in 「私＿＿学生です」?",
      choices: [
        { id: "a", label: "は (pronounced wa)" },
        { id: "b", label: "を (pronounced o)" },
        { id: "c", label: "で (de)" },
      ],
    },
  },
  {
    dayNumber: 3,
    moduleNumber: 1,
    title: "Asking Where Someone Is From",
    isFreeTier: true,
    isCheckpoint: false,
    estimatedMinutes: 20,
    objective: "State your country of origin using ＿＿から来ました and ask どこから来ましたか。",
    scriptTrack: {
      label: "Hiragana Row 3 (さ-そ)",
      characters: [
        { char: "さ", romaji: "sa", strokes: 3 },
        { char: "し", romaji: "shi", strokes: 1 },
        { char: "す", romaji: "su", strokes: 2 },
        { char: "せ", romaji: "se", strokes: 3 },
        { char: "そ", romaji: "so", strokes: 1 },
      ],
    },
    corePattern: {
      japanese: "ナイジェリアから来ました。",
      kana: "ないじぇりあからきました。",
      romaji: "Naijeria kara kimashita",
      english: "I came from Nigeria / I am from Nigeria.",
      usageNote: "から marks origin ('from'). Keep the four morae of き-ま-し-た clear.",
    },
    vocabulary: [
      { key: "doko", japanese: "どこ", kana: "どこ", romaji: "doko", english: "where", partOfSpeech: "noun", pitchAccent: "HL" },
      { key: "kuni", japanese: "国", kana: "くに", romaji: "kuni", english: "country", partOfSpeech: "noun", pitchAccent: "LH" },
      { key: "nihon", japanese: "日本", kana: "にほん", romaji: "Nihon", english: "Japan", partOfSpeech: "noun", pitchAccent: "LHL" },
      { key: "naijeria", japanese: "ナイジェリア", kana: "ないじぇりあ", romaji: "Naijeria", english: "Nigeria", partOfSpeech: "noun", pitchAccent: "LHHLL" },
      { key: "kimashita", japanese: "来ました", kana: "きました", romaji: "kimashita", english: "came (polite past)", partOfSpeech: "verb", pitchAccent: "LHLL" },
    ],
    dialogue: [
      { sequence: 1, speaker: "A", japanese: "どこから来ましたか。", kana: "どこからきましたか。", romaji: "Doko kara kimashita ka.", english: "Where are you from?" },
      { sequence: 2, speaker: "B", japanese: "ナイジェリアから来ました。", kana: "ないじぇりあからきました。", romaji: "Naijeria kara kimashita.", english: "I am from Nigeria." },
    ],
    roleplayStarter: {
      aiPersona: "Kenji (Community host)",
      goal: "Answer where you are from using ＿＿から来ました。",
      starterJa: "こんにちは！どこから来ましたか。",
      starterKana: "こんにちは！どこからきましたか。",
      starterEn: "Hello! Where are you from?",
    },
    sampleQuestion: {
      id: "d3-q1",
      prompt: "Choose the natural Japanese for 'I am from Nigeria':",
      choices: [
        { id: "a", label: "ナイジェリアから来ました。" },
        { id: "b", label: "ナイジェリアを来ました。" },
        { id: "c", label: "ナイジェリアで来ました。" },
      ],
    },
  },
];

export function getDayPreview(dayNumber: number): CurriculumDayPreview {
  const found = MODULE_ONE_DAYS.find((d) => d.dayNumber === dayNumber);
  if (found) return found;
  return {
    ...MODULE_ONE_DAYS[0]!,
    dayNumber,
    moduleNumber: dayNumber <= 6 ? 1 : Math.min(12, Math.ceil(dayNumber / 5)),
    title: `Day ${dayNumber} Lesson Preview`,
    isFreeTier: dayNumber <= 6,
    isCheckpoint: [6, 10, 15, 20, 26, 30, 36, 40, 45, 50, 56, 60].includes(dayNumber),
  };
}
