ALTER TABLE "drugs" ADD COLUMN "registration_no" text;--> statement-breakpoint
CREATE UNIQUE INDEX "drugs_registration_no" ON "drugs" USING btree ("registration_no");