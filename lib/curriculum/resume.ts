import { getDayPreview } from "@/lib/curriculum/sample-lessons";

export interface ResumeProgressRow {
  dayNumber: number;
  status: string;
  voiceCompleted: boolean;
  textCompleted: boolean;
  qaCompleted: boolean;
  exitCheckPassed: boolean;
}

export interface PublishedLessonSummary {
  dayNumber: number;
  title: string;
}

export interface UserResumeTarget {
  dayNumber: number;
  title: string;
  completedCount: number;
}

/**
 * Determine the exact curriculum day where a learner left off:
 * 1) Any started day whose exit check is not yet passed (mid-lesson resume),
 * 2) Otherwise the next uncompleted day after their highest passed day (respecting placementDay),
 * 3) Clamped safely to available published lessons.
 */
export function pickResumeDayFromProgress(input: {
  placementDay?: number;
  progressRows: ResumeProgressRow[];
  publishedLessons: PublishedLessonSummary[];
}): UserResumeTarget {
  const sortedPublished = [...input.publishedLessons].sort((a, b) => a.dayNumber - b.dayNumber);
  const publishedMap = new Map(sortedPublished.map((l) => [l.dayNumber, l.title]));
  const maxDay = sortedPublished[sortedPublished.length - 1]?.dayNumber ?? 60;
  const minDay = sortedPublished[0]?.dayNumber ?? 1;

  const passedRows = input.progressRows.filter((p) => p.exitCheckPassed);
  const completedCount = passedRows.length;

  const inProgress = input.progressRows
    .filter(
      (p) =>
        !p.exitCheckPassed &&
        (p.voiceCompleted || p.textCompleted || p.qaCompleted || p.status === "in_progress")
    )
    .sort((a, b) => a.dayNumber - b.dayNumber)[0];

  let targetDay: number;
  if (inProgress && (sortedPublished.length === 0 || publishedMap.has(inProgress.dayNumber))) {
    targetDay = inProgress.dayNumber;
  } else {
    const highestPassed = passedRows.reduce((max, p) => Math.max(max, p.dayNumber), 0);
    const placement = Math.max(1, input.placementDay ?? 1);
    const candidate = highestPassed > 0 ? Math.max(placement, highestPassed + 1) : placement;
    if (sortedPublished.length > 0) {
      const nextPublished =
        sortedPublished.find((l) => l.dayNumber >= candidate) ??
        sortedPublished[sortedPublished.length - 1];
      targetDay = nextPublished ? nextPublished.dayNumber : Math.min(maxDay, Math.max(minDay, candidate));
    } else {
      targetDay = Math.min(maxDay, Math.max(1, candidate));
    }
  }

  const title =
    publishedMap.get(targetDay) ??
    getDayPreview(targetDay)?.title ??
    `Day ${targetDay} Japanese Lesson`;

  return {
    dayNumber: targetDay,
    title,
    completedCount,
  };
}
