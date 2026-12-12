CREATE TABLE "user_onboarding_profiles" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text,
	"anonymous_token" text,
	"primary_goal" text NOT NULL,
	"reason_note" text DEFAULT '' NOT NULL,
	"experience_level" text NOT NULL,
	"script_comfort" text NOT NULL,
	"preferred_focus" text NOT NULL,
	"daily_minutes_target" integer DEFAULT 15 NOT NULL,
	"discovery_source" text DEFAULT 'direct_other' NOT NULL,
	"recommended_day" integer DEFAULT 1 NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_onboarding_profiles_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "user_onboarding_profiles_anonymous_token_unique" UNIQUE("anonymous_token")
);
--> statement-breakpoint
ALTER TABLE "user_onboarding_profiles" ADD CONSTRAINT "user_onboarding_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "onboarding_goal_idx" ON "user_onboarding_profiles" USING btree ("primary_goal");