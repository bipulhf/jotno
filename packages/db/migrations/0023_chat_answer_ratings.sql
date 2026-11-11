CREATE TYPE "public"."answer_rating" AS ENUM('up', 'down');--> statement-breakpoint
CREATE TABLE "chat_answer_ratings" (
	"message_id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid,
	"family_id" uuid,
	"rating" "answer_rating" NOT NULL,
	"tools" text[] DEFAULT '{}' NOT NULL,
	"model" text,
	"prompt_version" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "chat_answer_ratings" ADD CONSTRAINT "chat_answer_ratings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_answer_ratings" ADD CONSTRAINT "chat_answer_ratings_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "chat_answer_ratings_created_idx" ON "chat_answer_ratings" USING btree ("created_at");