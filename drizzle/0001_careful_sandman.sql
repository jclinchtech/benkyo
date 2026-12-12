CREATE TABLE "dialogue_turns" (
	"id" text PRIMARY KEY NOT NULL,
	"lesson_id" integer NOT NULL,
	"sequence_number" integer NOT NULL,
	"speaker" text NOT NULL,
	"japanese_text" text NOT NULL,
	"kana_text" text NOT NULL,
	"romaji_text" text NOT NULL,
	"english_text" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "grammar_patterns" (
	"id" text PRIMARY KEY NOT NULL,
	"lesson_id" integer NOT NULL,
	"pattern" text NOT NULL,
	"function_summary" text NOT NULL,
	"explanation" text NOT NULL,
	"formality" text DEFAULT 'polite' NOT NULL,
	"common_mistake" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "script_items" (
	"id" text PRIMARY KEY NOT NULL,
	"script_type" text NOT NULL,
	"character" text NOT NULL,
	"romaji" text NOT NULL,
	"row_label" text NOT NULL,
	"introduced_day" integer NOT NULL,
	"stroke_count" integer DEFAULT 1 NOT NULL,
	"mnemonics" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vocabulary_items" (
	"id" text PRIMARY KEY NOT NULL,
	"lesson_id" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"japanese" text NOT NULL,
	"kana" text NOT NULL,
	"romaji" text NOT NULL,
	"english" text NOT NULL,
	"part_of_speech" text DEFAULT 'expression' NOT NULL,
	"pitch_accent" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "core_pattern_json" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "roleplay_json" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "pronunciation_focus" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "voiceover_script" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "tags_json" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "dialogue_turns" ADD CONSTRAINT "dialogue_turns_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grammar_patterns" ADD CONSTRAINT "grammar_patterns_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vocabulary_items" ADD CONSTRAINT "vocabulary_items_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE no action ON UPDATE no action;