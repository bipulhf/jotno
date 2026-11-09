CREATE TYPE "public"."bill_category" AS ENUM('consultation', 'tests', 'medicine', 'hospital', 'other');--> statement-breakpoint
CREATE TYPE "public"."claim_status" AS ENUM('none', 'claimable', 'claimed', 'reimbursed');--> statement-breakpoint
CREATE TYPE "public"."episode_status" AS ENUM('ongoing', 'resolved');--> statement-breakpoint
CREATE TYPE "public"."facility_kind" AS ENUM('hospital', 'diagnostic', 'clinic', 'pharmacy', 'other');--> statement-breakpoint
CREATE TYPE "public"."lab_flag" AS ENUM('low', 'normal', 'high', 'abnormal', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."med_timing" AS ENUM('before_meal', 'after_meal', 'with_meal', 'empty_stomach', 'bedtime', 'none');--> statement-breakpoint
CREATE TYPE "public"."record_source" AS ENUM('upload', 'manual');--> statement-breakpoint
CREATE TYPE "public"."record_status" AS ENUM('uploading', 'processing', 'needs_review', 'confirmed', 'failed', 'file_only');--> statement-breakpoint
CREATE TYPE "public"."record_type" AS ENUM('prescription', 'test_report', 'bill', 'pharmacy_entry', 'vaccination', 'other');--> statement-breakpoint
CREATE TYPE "public"."visibility" AS ENUM('family', 'private');--> statement-breakpoint
CREATE TYPE "public"."lab_value_type" AS ENUM('numeric', 'qualitative');--> statement-breakpoint
CREATE TABLE "bill_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"record_id" uuid NOT NULL,
	"description" text NOT NULL,
	"category" "bill_category" DEFAULT 'other' NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"position" smallint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bills" (
	"record_id" uuid PRIMARY KEY NOT NULL,
	"family_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"visibility" "visibility" DEFAULT 'family' NOT NULL,
	"vendor" text,
	"total_amount" numeric(12, 2) DEFAULT '0' NOT NULL,
	"category" "bill_category" DEFAULT 'other' NOT NULL,
	"claim_status" "claim_status" DEFAULT 'none' NOT NULL,
	"reimbursed_amount" numeric(12, 2),
	"bill_date" date
);
--> statement-breakpoint
CREATE TABLE "doctors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"family_id" uuid NOT NULL,
	"name" text NOT NULL,
	"name_normalized" text NOT NULL,
	"qualifications" text,
	"specialty" text,
	"chamber" text,
	"phone" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "episodes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"family_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"title" text NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date,
	"status" "episode_status" DEFAULT 'ongoing' NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "facilities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"family_id" uuid NOT NULL,
	"name" text NOT NULL,
	"name_normalized" text NOT NULL,
	"kind" "facility_kind" DEFAULT 'other' NOT NULL,
	"address" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "follow_ups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"record_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"family_id" uuid NOT NULL,
	"due_date" date NOT NULL,
	"note" text,
	"reminder_id" uuid
);
--> statement-breakpoint
CREATE TABLE "lab_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"record_id" uuid NOT NULL,
	"family_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"visibility" "visibility" DEFAULT 'family' NOT NULL,
	"test_id" uuid,
	"raw_name" text NOT NULL,
	"panel" text,
	"value_num" numeric,
	"value_text" text,
	"unit_raw" text,
	"value_canonical" numeric,
	"unit_canonical" text,
	"ref_low" numeric,
	"ref_high" numeric,
	"ref_text" text,
	"flag" "lab_flag" DEFAULT 'unknown' NOT NULL,
	"measured_on" date NOT NULL,
	"imaging_findings" text,
	"position" smallint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "prescription_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"record_id" uuid NOT NULL,
	"family_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"visibility" "visibility" DEFAULT 'family' NOT NULL,
	"drug_id" uuid,
	"raw_text" text NOT NULL,
	"brand" text,
	"generic" text,
	"strength" text,
	"form" text,
	"dose_pattern" text,
	"slots" text[] DEFAULT '{}'::text[] NOT NULL,
	"timing" "med_timing" DEFAULT 'none' NOT NULL,
	"duration_days" integer,
	"is_continuing" boolean DEFAULT false NOT NULL,
	"instructions" text,
	"start_date" date NOT NULL,
	"end_date" date,
	"stopped_on" date,
	"position" smallint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "record_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"record_id" uuid NOT NULL,
	"page_index" smallint NOT NULL,
	"original_name" text NOT NULL,
	"mime" text NOT NULL,
	"original_key" text NOT NULL,
	"preview_key" text,
	"thumb_key" text,
	"width" integer,
	"height" integer,
	"bytes_total" bigint DEFAULT 0 NOT NULL,
	"sha256" text,
	"source_page" smallint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"family_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"type" "record_type" NOT NULL,
	"status" "record_status" NOT NULL,
	"visibility" "visibility" DEFAULT 'family' NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"record_date" date,
	"reason" text,
	"episode_id" uuid,
	"doctor_id" uuid,
	"facility_id" uuid,
	"source" "record_source" NOT NULL,
	"type_hint" text,
	"extraction" jsonb,
	"extraction_meta" jsonb,
	"details" jsonb,
	"notes" text,
	"created_by_user_id" uuid,
	"confirmed_at" timestamp with time zone,
	"confirmed_by_user_id" uuid,
	"file_bytes" bigint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vaccinations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"member_id" uuid NOT NULL,
	"family_id" uuid NOT NULL,
	"vaccine_code" text NOT NULL,
	"vaccine_name" text NOT NULL,
	"dose_number" smallint DEFAULT 1 NOT NULL,
	"given_on" date NOT NULL,
	"place" text,
	"record_id" uuid,
	"schedule_item_id" uuid,
	"next_due_on" date
);
--> statement-breakpoint
CREATE TABLE "drugs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"brand_name" text NOT NULL,
	"generic_name" text NOT NULL,
	"strength" text,
	"form" text,
	"manufacturer" text,
	"aliases" text[] DEFAULT '{}'::text[] NOT NULL,
	"verified" boolean DEFAULT false NOT NULL,
	"source" text DEFAULT 'manual' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lab_tests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name_en" text NOT NULL,
	"name_bn" text NOT NULL,
	"category" text NOT NULL,
	"aliases" text[] DEFAULT '{}'::text[] NOT NULL,
	"canonical_unit" text DEFAULT '' NOT NULL,
	"conversions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"value_type" "lab_value_type" DEFAULT 'numeric' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vaccine_schedule_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"program" text DEFAULT 'BD_EPI' NOT NULL,
	"vaccine_code" text NOT NULL,
	"dose_number" smallint NOT NULL,
	"label_en" text NOT NULL,
	"label_bn" text NOT NULL,
	"due_age_days" integer NOT NULL,
	"notes" text
);
--> statement-breakpoint
ALTER TABLE "bill_items" ADD CONSTRAINT "bill_items_record_id_records_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bills" ADD CONSTRAINT "bills_record_id_records_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bills" ADD CONSTRAINT "bills_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bills" ADD CONSTRAINT "bills_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doctors" ADD CONSTRAINT "doctors_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "episodes" ADD CONSTRAINT "episodes_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "episodes" ADD CONSTRAINT "episodes_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facilities" ADD CONSTRAINT "facilities_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_record_id_records_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_results" ADD CONSTRAINT "lab_results_record_id_records_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_results" ADD CONSTRAINT "lab_results_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_results" ADD CONSTRAINT "lab_results_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_results" ADD CONSTRAINT "lab_results_test_id_lab_tests_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."lab_tests"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prescription_items" ADD CONSTRAINT "prescription_items_record_id_records_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prescription_items" ADD CONSTRAINT "prescription_items_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prescription_items" ADD CONSTRAINT "prescription_items_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prescription_items" ADD CONSTRAINT "prescription_items_drug_id_drugs_id_fk" FOREIGN KEY ("drug_id") REFERENCES "public"."drugs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record_files" ADD CONSTRAINT "record_files_record_id_records_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "records" ADD CONSTRAINT "records_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "records" ADD CONSTRAINT "records_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "records" ADD CONSTRAINT "records_episode_id_episodes_id_fk" FOREIGN KEY ("episode_id") REFERENCES "public"."episodes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "records" ADD CONSTRAINT "records_doctor_id_doctors_id_fk" FOREIGN KEY ("doctor_id") REFERENCES "public"."doctors"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "records" ADD CONSTRAINT "records_facility_id_facilities_id_fk" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "records" ADD CONSTRAINT "records_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "records" ADD CONSTRAINT "records_confirmed_by_user_id_users_id_fk" FOREIGN KEY ("confirmed_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vaccinations" ADD CONSTRAINT "vaccinations_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vaccinations" ADD CONSTRAINT "vaccinations_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vaccinations" ADD CONSTRAINT "vaccinations_record_id_records_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vaccinations" ADD CONSTRAINT "vaccinations_schedule_item_id_vaccine_schedule_items_id_fk" FOREIGN KEY ("schedule_item_id") REFERENCES "public"."vaccine_schedule_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "doctors_family_idx" ON "doctors" USING btree ("family_id");--> statement-breakpoint
CREATE INDEX "doctors_name_trgm" ON "doctors" USING gin ("name_normalized" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "episodes_family_member_idx" ON "episodes" USING btree ("family_id","member_id");--> statement-breakpoint
CREATE INDEX "facilities_family_idx" ON "facilities" USING btree ("family_id");--> statement-breakpoint
CREATE INDEX "lab_results_member_test_idx" ON "lab_results" USING btree ("member_id","test_id","measured_on");--> statement-breakpoint
CREATE INDEX "lab_results_record_idx" ON "lab_results" USING btree ("record_id");--> statement-breakpoint
CREATE INDEX "prescription_items_member_idx" ON "prescription_items" USING btree ("family_id","member_id");--> statement-breakpoint
CREATE INDEX "prescription_items_record_idx" ON "prescription_items" USING btree ("record_id");--> statement-breakpoint
CREATE UNIQUE INDEX "record_files_page_uq" ON "record_files" USING btree ("record_id","page_index");--> statement-breakpoint
CREATE INDEX "records_family_member_date_idx" ON "records" USING btree ("family_id","member_id","record_date");--> statement-breakpoint
CREATE INDEX "records_family_status_idx" ON "records" USING btree ("family_id","status");--> statement-breakpoint
CREATE INDEX "records_episode_idx" ON "records" USING btree ("episode_id");--> statement-breakpoint
CREATE INDEX "vaccinations_member_idx" ON "vaccinations" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX "drugs_brand_trgm" ON "drugs" USING gin (lower("brand_name") gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "drugs_generic_trgm" ON "drugs" USING gin (lower("generic_name") gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "drugs_aliases_gin" ON "drugs" USING gin ("aliases");--> statement-breakpoint
CREATE UNIQUE INDEX "lab_tests_code_uq" ON "lab_tests" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "vaccine_schedule_uq" ON "vaccine_schedule_items" USING btree ("program","vaccine_code","dose_number");