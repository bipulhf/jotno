ALTER TABLE "chat_threads" ADD COLUMN "answering_since" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "chat_threads" ADD COLUMN "stop_requested_at" timestamp with time zone;