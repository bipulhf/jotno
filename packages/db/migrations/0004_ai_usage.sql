CREATE TYPE "public"."ai_purpose" AS ENUM('extraction', 'embedding', 'query_parse', 'chat', 'share_summary', 'eval', 'title');--> statement-breakpoint
CREATE TABLE "ai_model_prices" (
	"model" text PRIMARY KEY NOT NULL,
	"input_per_mtok_usd" numeric(10, 4) DEFAULT '0' NOT NULL,
	"output_per_mtok_usd" numeric(10, 4) DEFAULT '0' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ai_usage_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"family_id" uuid,
	"user_id" uuid,
	"purpose" "ai_purpose" NOT NULL,
	"provider" text NOT NULL,
	"model" text NOT NULL,
	"input_tokens" integer DEFAULT 0 NOT NULL,
	"output_tokens" integer DEFAULT 0 NOT NULL,
	"cached_tokens" integer DEFAULT 0 NOT NULL,
	"est_cost_usd" numeric(10, 5) DEFAULT '0' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "usage_counters" (
	"family_id" uuid NOT NULL,
	"period" char(7) NOT NULL,
	"ai_uploads" integer DEFAULT 0 NOT NULL,
	"ai_questions" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "usage_counters_family_id_period_pk" PRIMARY KEY("family_id","period")
);
--> statement-breakpoint
ALTER TABLE "ai_usage_log" ADD CONSTRAINT "ai_usage_log_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_usage_log" ADD CONSTRAINT "ai_usage_log_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usage_counters" ADD CONSTRAINT "usage_counters_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_usage_log_family_created_idx" ON "ai_usage_log" USING btree ("family_id","created_at");