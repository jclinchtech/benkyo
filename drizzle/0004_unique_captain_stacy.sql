CREATE TABLE "funnel_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_type" text NOT NULL,
	"visitor_hash" text,
	"user_id" text,
	"day_number" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"reset_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "fsrs_cards" ALTER COLUMN "stability" SET DEFAULT 0;--> statement-breakpoint
ALTER TABLE "fsrs_cards" ALTER COLUMN "difficulty" SET DEFAULT 0;--> statement-breakpoint
ALTER TABLE "fsrs_cards" ADD COLUMN "scheduled_days" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "fsrs_cards" ADD COLUMN "learning_steps" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "fsrs_cards" ADD COLUMN "scheduler_version" text DEFAULT 'ts-fsrs-v6' NOT NULL;--> statement-breakpoint
ALTER TABLE "funnel_events" ADD CONSTRAINT "funnel_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "funnel_type_created_idx" ON "funnel_events" USING btree ("event_type","created_at");--> statement-breakpoint
CREATE INDEX "funnel_visitor_type_idx" ON "funnel_events" USING btree ("visitor_hash","event_type");