export interface PhonemeCoachChip {
  id: string;
  label: string;
  detail: string;
}

export interface StrokeCoachCue {
  startQuadrant: string;
  tip: string;
}

const STROKE_CUES: Record<string, StrokeCoachCue> = {
  "あ": {
    startQuadrant: "Top-left",
    tip: "Draw the short top horizontal bar left-to-right first, pull the slightly curved vertical line down through it, then finish the sweeping loop.",
  },
  "い": {
    startQuadrant: "Left center",
    tip: "Curve the left stroke down with a crisp upward hook at the bottom, then add the shorter right-hand stroke slightly higher.",
  },
  "う": {
    startQuadrant: "Top-center",
    tip: "Place the small top dash angled downward-right first, then sweep the lower curve smoothly down to the bottom.",
  },
  "え": {
    startQuadrant: "Top-center",
    tip: "Start with the small angled top dash, then trace the Z-like continuous line across, diagonally down-left, and back up into the tail.",
  },
  "お": {
    startQuadrant: "Top-left",
    tip: "Cross the horizontal bar, pull down into the big wide right loop without lifting, and place the final dot high on the upper-right.",
  },
  "か": {
    startQuadrant: "Top-left",
    tip: "Draw the curved hook stroke first, slice through it diagonally from top-center, and finish with a short accent stroke on the right.",
  },
  "き": {
    startQuadrant: "Top-left",
    tip: "Two short parallel bars slanted gently upward first, then a diagonal spine ending in a curved pocket at the bottom.",
  },
  "く": {
    startQuadrant: "Top-center",
    tip: "One clean single stroke: angle down-left to the middle, then pivot cleanly down-right like a crisp beak.",
  },
  "け": {
    startQuadrant: "Left",
    tip: "Start with the slightly bowed vertical left stroke, cross the short right bar, and drop the right vertical line with a gentle inward curve.",
  },
  "こ": {
    startQuadrant: "Top-left",
    tip: "Draw the slightly rounded upper lip first, then mirror it underneath with a wide stable bowl stroke.",
  },
  "日": {
    startQuadrant: "Top-left",
    tip: "Follow the box rule: left vertical wall first, top+right wall in one corner stroke, inner middle bar left-to-right, then close the bottom.",
  },
};

/**
 * Generates up to 3 beginner phoneme and mora coaching chips for Step 1 Listen & Speak.
 */
export function buildPhonemeCoachChips(input: {
  japanese: string;
  kana?: string | null;
  romaji?: string | null;
  moraTimingScore?: number;
}): PhonemeCoachChip[] {
  const source = `${input.kana ?? ""}${input.japanese}`.trim();
  const romaji = (input.romaji ?? "").toLowerCase();
  const chips: PhonemeCoachChip[] = [];

  if (/[おこごそぞとどのほぼぽもよろ]う|おう|おお|ああ|えい|いい|うう/.test(source) || /ohayou|arigatou|oo/.test(romaji)) {
    chips.push({
      id: "long-vowel",
      label: "Long Vowel Beat",
      detail: "Hold elongated vowels (like ou in ohayou) smoothly for 2 full beats without cutting short.",
    });
  }

  if (/こんにちは|は。|わたしは|これは|それは/.test(source) || /\bwa\b/.test(romaji)) {
    chips.push({
      id: "particle-wa",
      label: "は sounds like 'wa'",
      detail: "Read は softly as 'wa' when it acts as a topic particle or appears inside こんにちは.",
    });
  }

  if (/です|ます|ました|ません/.test(source)) {
    chips.push({
      id: "polite-ending",
      label: "Crisp Polite Ending",
      detail: "Keep です (desu) and ます (masu) light on the final 'u' so your cadence sounds natural.",
    });
  }

  if (/っ/.test(source)) {
    chips.push({
      id: "sokuon-pause",
      label: "Hold Small っ",
      detail: "Pause for one clean silent half-beat before pronouncing the consonant after っ.",
    });
  }

  if (chips.length === 0 || (input.moraTimingScore !== undefined && input.moraTimingScore <= 3)) {
    chips.push({
      id: "even-mora",
      label: "Even Rhythm",
      detail: "Give every syllable equal timing, then tap Slow Replay (0.75x) to match the cadence.",
    });
  }

  return chips.slice(0, 3);
}

/**
 * Returns a character-specific starting quadrant and stroke-order cue for Step 2 retries.
 */
export function getStrokeCoachCue(character: string, strokeCount?: number): StrokeCoachCue {
  const exact = STROKE_CUES[character];
  if (exact) return exact;

  return {
    startQuadrant: "Top-left",
    tip: `Start in the top-left quadrant, draw horizontal lines left-to-right before vertical strokes${
      strokeCount ? ` across ${strokeCount} clean stroke${strokeCount === 1 ? "" : "s"}` : ""
    }.`,
  };
}

/**
 * Builds a bounded Guren Mistake Explainer fallback strictly within Day 1..N scope.
 */
export function buildBoundedChoiceExplanation(input: {
  dayNumber: number;
  selectedLabel: string;
  canonicalAnswer: string;
  baseExplanation: string;
  specificMistakeNote?: string | null;
  coreJapanese?: string;
  coreRomaji?: string;
}): string {
  const parts: string[] = [];
  if (input.specificMistakeNote) {
    parts.push(input.specificMistakeNote);
  } else {
    parts.push(
      `Your pick ("${input.selectedLabel}") differs from today's Day ${input.dayNumber} target usage.`
    );
  }
  parts.push(input.baseExplanation);
  if (input.coreJapanese && input.coreRomaji) {
    parts.push(`Anchor pattern for Day ${input.dayNumber}: ${input.coreJapanese} (${input.coreRomaji}).`);
  }
  return parts.join(" ");
}

/**
 * Produces a non-spoilering pre-recall hint for Smart Memory Review before showing the answer.
 */
export function buildPreRecallReviewHint(input: {
  frontJapanese: string;
  frontKana?: string | null;
  frontRomaji?: string | null;
  skillAxis: string;
}): string {
  const kana = (input.frontKana ?? "").trim();
  const romaji = (input.frontRomaji ?? "").trim();
  const firstSyllable = romaji.split(/[\s-]/)[0]?.slice(0, 2) ?? "";

  if (kana && kana !== input.frontJapanese) {
    return `Listen closely and read the kana rhythm (${kana.slice(0, 3)}...) as a ${input.skillAxis} prompt.`;
  }
  if (firstSyllable) {
    return `Listening & script clue: starts with "${firstSyllable}..." (${kana ? `${kana.length} kana beats` : "polite Day phrase"}). Try recalling aloud before peeking.`;
  }
  return `Try recalling when you would use this ${input.skillAxis} phrase politely before revealing the meaning.`;
}

export interface DashboardPacingInput {
  dueCount: number;
  completedCount: number;
  nextSuggestedDay: number;
  dailyMinutesTarget: number;
  lastStudiedAt?: Date | null;
  now?: Date;
}

export interface DashboardPacingNudge {
  badge: string;
  headline: string;
  actionLabel: string;
  actionHref: string;
}

/**
 * Adapts Guren's daily study briefing to review backlog, elapsed days since last study, and pace target.
 */
export function buildDashboardPacingNudge(input: DashboardPacingInput): DashboardPacingNudge {
  const now = input.now ?? new Date();
  const daysSinceLast = input.lastStudiedAt
    ? Math.floor((now.getTime() - input.lastStudiedAt.getTime()) / (24 * 60 * 60 * 1000))
    : 0;

  if (input.dueCount >= 4 && daysSinceLast >= 2) {
    return {
      badge: "Light 5-Min Catch-Up",
      headline: `Welcome back! Clear 5 quick words from your ${input.dueCount} review cards first so Day ${input.nextSuggestedDay} feels effortless.`,
      actionLabel: `Start 5-Min Review (${input.dueCount})`,
      actionHref: "/review",
    };
  }

  if (input.dueCount > 0) {
    return {
      badge: "Warm-Up + Daily Lesson",
      headline: `Warm up with ${input.dueCount} due memory card${input.dueCount === 1 ? "" : "s"}, then spend ~${input.dailyMinutesTarget} min finishing Day ${input.nextSuggestedDay}.`,
      actionLabel: "Start Warm-Up Review",
      actionHref: "/review",
    };
  }

  if (input.completedCount === 0) {
    return {
      badge: `Day ${input.nextSuggestedDay} First Session`,
      headline: `Start calm at your ${input.dailyMinutesTarget} min/day pace: complete Listen, Read & Write, and Roleplay on Day ${input.nextSuggestedDay}.`,
      actionLabel: `Open Day ${input.nextSuggestedDay}`,
      actionHref: `/learn/${input.nextSuggestedDay}`,
    };
  }

  return {
    badge: `On Track (${input.dailyMinutesTarget} min/day)`,
    headline: `Zero overdue review cards! Move straight into Day ${input.nextSuggestedDay} and practice with Guren.`,
    actionLabel: `Continue Day ${input.nextSuggestedDay}`,
    actionHref: `/learn/${input.nextSuggestedDay}`,
  };
}
