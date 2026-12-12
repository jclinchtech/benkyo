import { neon } from "@neondatabase/serverless";
import { sql as drizzleSql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { ALL_LESSONS, MODULE_SEEDS, SCRIPT_SEED_ITEMS } from "./curriculum";
import * as schema from "../schema";

// Load .env.local when running seed script locally
if (!process.env.DATABASE_URL_UNPOOLED && !process.env.DATABASE_URL) {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // Ignore if env vars are injected directly
  }
}

async function seed() {
  const connectionUrl = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!connectionUrl) {
    throw new Error("Missing DATABASE_URL_UNPOOLED or DATABASE_URL for seeding.");
  }

  const client = neon(connectionUrl);
  const db = drizzle({ client, schema });

  console.log("Seeding 12 modules...");
  const moduleRows = await db
    .insert(schema.modules)
    .values(
      MODULE_SEEDS.map((m) => ({
        moduleNumber: m.moduleNumber,
        title: m.title,
        theme: m.theme,
        startDay: m.startDay,
        endDay: m.endDay,
      }))
    )
    .onConflictDoUpdate({
      target: schema.modules.moduleNumber,
      set: {
        title: drizzleSql`excluded.title`,
        theme: drizzleSql`excluded.theme`,
        startDay: drizzleSql`excluded.start_day`,
        endDay: drizzleSql`excluded.end_day`,
      },
    })
    .returning({ id: schema.modules.id, moduleNumber: schema.modules.moduleNumber });

  const moduleIdByNumber = new Map<number, number>(
    moduleRows.map((r) => [r.moduleNumber, r.id])
  );

  console.log(`Seeding ${SCRIPT_SEED_ITEMS.length} script items...`);
  await db
    .insert(schema.scriptItems)
    .values(
      SCRIPT_SEED_ITEMS.map((item) => ({
        id: item.id,
        scriptType: item.scriptType,
        character: item.character,
        romaji: item.romaji,
        rowLabel: item.rowLabel,
        introducedDay: item.introducedDay,
        strokeCount: item.strokeCount,
        mnemonics: item.mnemonics,
      }))
    )
    .onConflictDoUpdate({
      target: schema.scriptItems.id,
      set: {
        scriptType: drizzleSql`excluded.script_type`,
        character: drizzleSql`excluded.character`,
        romaji: drizzleSql`excluded.romaji`,
        rowLabel: drizzleSql`excluded.row_label`,
        introducedDay: drizzleSql`excluded.introduced_day`,
        strokeCount: drizzleSql`excluded.stroke_count`,
        mnemonics: drizzleSql`excluded.mnemonics`,
      },
    });

  console.log(`Seeding ${ALL_LESSONS.length} lessons...`);
  const lessonRows = await db
    .insert(schema.lessons)
    .values(
      ALL_LESSONS.map((lesson) => {
        const moduleId = moduleIdByNumber.get(lesson.moduleNumber);
        if (!moduleId) {
          throw new Error(`Missing module ${lesson.moduleNumber} for day ${lesson.dayNumber}`);
        }
        const scriptChars = SCRIPT_SEED_ITEMS.filter(
          (s) => s.introducedDay === lesson.dayNumber
        );
        return {
          moduleId,
          dayNumber: lesson.dayNumber,
          slug: lesson.slug,
          title: lesson.title,
          isFreeTier: lesson.isFreeTier,
          isCheckpoint: lesson.isCheckpoint,
          estimatedMinutes: lesson.estimatedMinutes,
          objectivesJson: lesson.objectives,
          scriptFocusJson: {
            track:
              lesson.dayNumber <= 14
                ? "hiragana"
                : lesson.dayNumber <= 24
                  ? "katakana"
                  : "kanji",
            characters: scriptChars.map((c) => ({
              char: c.character,
              romaji: c.romaji,
              strokes: c.strokeCount,
            })),
          },
          corePatternJson: lesson.corePattern,
          roleplayJson: lesson.roleplay,
          pronunciationFocus: lesson.pronunciationFocus,
          voiceoverScript: lesson.voiceoverScript,
          tagsJson: lesson.tags,
          contentVersion: 1,
          publishStatus: "published",
        };
      })
    )
    .onConflictDoUpdate({
      target: schema.lessons.dayNumber,
      set: {
        moduleId: drizzleSql`excluded.module_id`,
        slug: drizzleSql`excluded.slug`,
        title: drizzleSql`excluded.title`,
        isFreeTier: drizzleSql`excluded.is_free_tier`,
        isCheckpoint: drizzleSql`excluded.is_checkpoint`,
        estimatedMinutes: drizzleSql`excluded.estimated_minutes`,
        objectivesJson: drizzleSql`excluded.objectives_json`,
        scriptFocusJson: drizzleSql`excluded.script_focus_json`,
        corePatternJson: drizzleSql`excluded.core_pattern_json`,
        roleplayJson: drizzleSql`excluded.roleplay_json`,
        pronunciationFocus: drizzleSql`excluded.pronunciation_focus`,
        voiceoverScript: drizzleSql`excluded.voiceover_script`,
        tagsJson: drizzleSql`excluded.tags_json`,
        publishStatus: drizzleSql`excluded.publish_status`,
      },
    })
    .returning({ id: schema.lessons.id, dayNumber: schema.lessons.dayNumber });

  const lessonIdByDay = new Map<number, number>(
    lessonRows.map((r) => [r.dayNumber, r.id])
  );

  const vocabValues: Array<typeof schema.vocabularyItems.$inferInsert> = [];
  const grammarValues: Array<typeof schema.grammarPatterns.$inferInsert> = [];
  const dialogueValues: Array<typeof schema.dialogueTurns.$inferInsert> = [];
  const exerciseValues: Array<typeof schema.exercises.$inferInsert> = [];
  const answerKeyValues: Array<typeof schema.exerciseAnswerKeys.$inferInsert> = [];

  for (const lesson of ALL_LESSONS) {
    const lessonId = lessonIdByDay.get(lesson.dayNumber);
    if (!lessonId) {
      throw new Error(`Missing lessonId for day ${lesson.dayNumber}`);
    }

    lesson.vocabulary.forEach((v, idx) => {
      vocabValues.push({
        id: v.key,
        lessonId,
        sortOrder: idx + 1,
        japanese: v.japanese,
        kana: v.kana,
        romaji: v.romaji,
        english: v.english,
        partOfSpeech: v.partOfSpeech,
        pitchAccent: v.pitchAccent,
      });
    });

    grammarValues.push({
      id: `${lesson.slug}-grammar`,
      lessonId,
      pattern: lesson.grammar.pattern,
      functionSummary: lesson.grammar.functionSummary,
      explanation: lesson.grammar.explanation,
      formality: lesson.grammar.formality,
      commonMistake: lesson.grammar.commonMistake,
    });

    for (const turn of lesson.dialogue) {
      dialogueValues.push({
        id: `${lesson.slug}-turn-${turn.sequenceNumber}`,
        lessonId,
        sequenceNumber: turn.sequenceNumber,
        speaker: turn.speaker,
        japaneseText: turn.japaneseText,
        kanaText: turn.kanaText,
        romajiText: turn.romajiText,
        englishText: turn.englishText,
      });
    }

    for (const ex of lesson.exercises) {
      exerciseValues.push({
        id: ex.id,
        lessonId,
        exerciseType: ex.exerciseType,
        sortOrder: ex.sortOrder,
        prompt: ex.prompt,
        choicesJson: ex.choices ?? null,
        configJson: {},
      });
      answerKeyValues.push({
        exerciseId: ex.id,
        canonicalAnswer: ex.serverAnswerKey.canonicalAnswer,
        acceptedAlternativesJson: ex.serverAnswerKey.acceptedAlternatives,
        explanation: ex.serverAnswerKey.explanation,
        commonMistakeFeedbackJson: ex.serverAnswerKey.commonMistakeFeedback,
      });
    }
  }

  console.log(`Seeding ${vocabValues.length} vocab items...`);
  await db
    .insert(schema.vocabularyItems)
    .values(vocabValues)
    .onConflictDoUpdate({
      target: schema.vocabularyItems.id,
      set: {
        lessonId: drizzleSql`excluded.lesson_id`,
        sortOrder: drizzleSql`excluded.sort_order`,
        japanese: drizzleSql`excluded.japanese`,
        kana: drizzleSql`excluded.kana`,
        romaji: drizzleSql`excluded.romaji`,
        english: drizzleSql`excluded.english`,
        partOfSpeech: drizzleSql`excluded.part_of_speech`,
        pitchAccent: drizzleSql`excluded.pitch_accent`,
      },
    });

  console.log(`Seeding ${grammarValues.length} grammar patterns...`);
  await db
    .insert(schema.grammarPatterns)
    .values(grammarValues)
    .onConflictDoUpdate({
      target: schema.grammarPatterns.id,
      set: {
        lessonId: drizzleSql`excluded.lesson_id`,
        pattern: drizzleSql`excluded.pattern`,
        functionSummary: drizzleSql`excluded.function_summary`,
        explanation: drizzleSql`excluded.explanation`,
        formality: drizzleSql`excluded.formality`,
        commonMistake: drizzleSql`excluded.common_mistake`,
      },
    });

  console.log(`Seeding ${dialogueValues.length} dialogue turns...`);
  await db
    .insert(schema.dialogueTurns)
    .values(dialogueValues)
    .onConflictDoUpdate({
      target: schema.dialogueTurns.id,
      set: {
        lessonId: drizzleSql`excluded.lesson_id`,
        sequenceNumber: drizzleSql`excluded.sequence_number`,
        speaker: drizzleSql`excluded.speaker`,
        japaneseText: drizzleSql`excluded.japanese_text`,
        kanaText: drizzleSql`excluded.kana_text`,
        romajiText: drizzleSql`excluded.romaji_text`,
        englishText: drizzleSql`excluded.english_text`,
      },
    });

  console.log(`Seeding ${exerciseValues.length} exercises and isolated answer keys...`);
  await db
    .insert(schema.exercises)
    .values(exerciseValues)
    .onConflictDoUpdate({
      target: schema.exercises.id,
      set: {
        lessonId: drizzleSql`excluded.lesson_id`,
        exerciseType: drizzleSql`excluded.exercise_type`,
        sortOrder: drizzleSql`excluded.sort_order`,
        prompt: drizzleSql`excluded.prompt`,
        choicesJson: drizzleSql`excluded.choices_json`,
      },
    });

  await db
    .insert(schema.exerciseAnswerKeys)
    .values(answerKeyValues)
    .onConflictDoUpdate({
      target: schema.exerciseAnswerKeys.exerciseId,
      set: {
        canonicalAnswer: drizzleSql`excluded.canonical_answer`,
        acceptedAlternativesJson: drizzleSql`excluded.accepted_alternatives_json`,
        explanation: drizzleSql`excluded.explanation`,
        commonMistakeFeedbackJson: drizzleSql`excluded.common_mistake_feedback_json`,
      },
    });

  // Default NGN product pricing (editable via /admin)
  await db
    .insert(schema.products)
    .values({
      id: "full_course_60d",
      title: "BENKYO Shimatsu - Full 60-Day Japanese Programme (Days 7-60)",
      priceNgnKobo: 1500000,
      priceUsdCents: 0,
      isActive: true,
    })
    .onConflictDoNothing({ target: schema.products.id });

  await db
    .update(schema.products)
    .set({
      priceNgnKobo: 1500000,
      isActive: true,
      updatedAt: new Date(),
    })
    .where(drizzleSql`${schema.products.id} = 'full_course_60d' AND ${schema.products.priceNgnKobo} = 0`);

  // Launch promo feature flag: platform open free for first 3 months until toggled on in /admin
  await db
    .insert(schema.platformSettings)
    .values({
      key: "billing_policy",
      paywallEnabled: false,
      launchPromoLabel: "Launch Open Access - First 3 Months Free (Days 1-60)",
    })
    .onConflictDoNothing({ target: schema.platformSettings.key });

  console.log("Seed completed successfully.");
}

seed().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
