import { LESSONS_PART_1 } from "./lessons-part1";
import { LESSONS_PART_2 } from "./lessons-part2";
import { MODULE_SEEDS } from "./modules";
import { SCRIPT_SEED_ITEMS } from "./kana";
import { lessonSeedSchema, type LessonSeed } from "./types";

export const ALL_LESSONS: LessonSeed[] = [...LESSONS_PART_1, ...LESSONS_PART_2].map((lesson) =>
  lessonSeedSchema.parse(lesson)
);

export { MODULE_SEEDS, SCRIPT_SEED_ITEMS };
