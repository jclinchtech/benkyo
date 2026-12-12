import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  State,
  type Card,
  type Grade,
} from "ts-fsrs";

/**
 * Verified FSRS v6 Spaced Repetition Scheduler (`ts-fsrs`) for BENKYO Shimatsu.
 * Tracks independent memory state across 4 skill axes:
 * listening, reading, recall, and speaking.
 */

export type SkillAxis = "listening" | "reading" | "recall" | "speaking";
export type CardState = "new" | "learning" | "review" | "relearning";
export type ReviewRating = 1 | 2 | 3 | 4; // 1: Again, 2: Hard, 3: Good, 4: Easy

export interface FsrsCardSnapshot {
  stability: number;
  difficulty: number;
  scheduledDays?: number;
  learningSteps?: number;
  reps: number;
  lapses: number;
  state: CardState;
  schedulerVersion?: string;
  lastReviewedAt: Date | null;
  dueAt: Date;
}

export interface FsrsScheduleResult {
  next: {
    stability: number;
    difficulty: number;
    scheduledDays: number;
    learningSteps: number;
    reps: number;
    lapses: number;
    state: CardState;
    schedulerVersion: string;
    lastReviewedAt: Date;
    dueAt: Date;
  };
  scheduledDays: number;
  intervalMinutes: number;
}

const scheduler = fsrs(
  generatorParameters({
    enable_fuzz: false,
    enable_short_term: true,
  })
);

function mapCardStateToEnum(state: CardState): State {
  if (state === "learning") return State.Learning;
  if (state === "review") return State.Review;
  if (state === "relearning") return State.Relearning;
  return State.New;
}

function mapEnumToCardState(state: State): CardState {
  if (state === State.Learning) return "learning";
  if (state === State.Review) return "review";
  if (state === State.Relearning) return "relearning";
  return "new";
}

function mapRatingToGrade(rating: ReviewRating): Grade {
  if (rating === 1) return Rating.Again;
  if (rating === 2) return Rating.Hard;
  if (rating === 3) return Rating.Good;
  return Rating.Easy;
}

/**
 * Safely adapt stored card snapshots (including legacy pre-ts-fsrs heuristic cards)
 * into valid `ts-fsrs` Card objects while preserving real reps, lapses, and due dates.
 */
export function toTsFsrsCard(snapshot: FsrsCardSnapshot, now: Date = new Date()): Card {
  if (snapshot.state === "new" || snapshot.reps === 0) {
    const empty = createEmptyCard(snapshot.dueAt ?? now);
    return {
      ...empty,
      lapses: Math.max(0, snapshot.lapses),
    };
  }

  return {
    due: snapshot.dueAt,
    stability: Math.max(0.1, Number.isFinite(snapshot.stability) ? snapshot.stability : 1),
    difficulty: Math.min(10, Math.max(1, Number.isFinite(snapshot.difficulty) ? snapshot.difficulty : 5)),
    scheduled_days: Math.max(0, snapshot.scheduledDays ?? 0),
    learning_steps: Math.max(0, snapshot.learningSteps ?? 0),
    reps: Math.max(0, snapshot.reps),
    lapses: Math.max(0, snapshot.lapses),
    state: mapCardStateToEnum(snapshot.state),
    last_review: snapshot.lastReviewedAt ?? undefined,
  };
}

/** Compute next verified ts-fsrs state and due timestamp from a learner rating. */
export function scheduleFsrsReview(
  card: FsrsCardSnapshot,
  rating: ReviewRating,
  now: Date = new Date()
): FsrsScheduleResult {
  const fsrsCard = toTsFsrsCard(card, now);
  const grade = mapRatingToGrade(rating);
  const result = scheduler.next(fsrsCard, now, grade);
  const nextCard = result.card;
  const intervalMinutes = Math.max(1, Math.round((nextCard.due.getTime() - now.getTime()) / 60_000));

  return {
    scheduledDays: nextCard.scheduled_days,
    intervalMinutes,
    next: {
      stability: Number(nextCard.stability.toFixed(4)),
      difficulty: Number(nextCard.difficulty.toFixed(4)),
      scheduledDays: nextCard.scheduled_days,
      learningSteps: nextCard.learning_steps,
      reps: nextCard.reps,
      lapses: nextCard.lapses,
      state: mapEnumToCardState(nextCard.state),
      schedulerVersion: "ts-fsrs-v6",
      lastReviewedAt: nextCard.last_review ?? now,
      dueAt: nextCard.due,
    },
  };
}

/** Human-readable interval preview label for FSRS buttons. */
export function formatFsrsIntervalLabel(scheduledDays: number, intervalMinutes: number): string {
  if (scheduledDays >= 1) {
    return `${scheduledDays}d`;
  }
  if (intervalMinutes >= 60) {
    return `${Math.round(intervalMinutes / 60)}h`;
  }
  return `${Math.max(1, intervalMinutes)}m`;
}

/** Detect leech items requiring a targeted particle/contrast drill. */
export function isLeechCard(card: Pick<FsrsCardSnapshot, "lapses" | "difficulty">): boolean {
  return card.lapses >= 3 || card.difficulty >= 8.5;
}
