CREATE TABLE "platform_settings" (
	"key" text PRIMARY KEY NOT NULL,
	"paywall_enabled" boolean DEFAULT false NOT NULL,
	"launch_promo_label" text DEFAULT 'Launch Open Access - First 3 Months Free (Days 1-60)' NOT NULL,
	"updated_by_user_id" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
