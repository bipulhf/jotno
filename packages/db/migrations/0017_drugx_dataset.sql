CREATE TABLE "drug_generics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"external_id" text NOT NULL,
	"name" text NOT NULL,
	"therapeutic_class" text,
	"sections" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"monograph_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "drugs" ADD COLUMN "external_id" text;--> statement-breakpoint
ALTER TABLE "drugs" ADD COLUMN "generic_ref" uuid;--> statement-breakpoint
ALTER TABLE "drugs" ADD COLUMN "unit_price" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "drugs" ADD COLUMN "package_info" text;--> statement-breakpoint
ALTER TABLE "drugs" ADD COLUMN "in_production" boolean;--> statement-breakpoint
CREATE UNIQUE INDEX "drug_generics_external_id" ON "drug_generics" USING btree ("external_id");--> statement-breakpoint
ALTER TABLE "drugs" ADD CONSTRAINT "drugs_generic_ref_drug_generics_id_fk" FOREIGN KEY ("generic_ref") REFERENCES "public"."drug_generics"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "drugs_external_id" ON "drugs" USING btree ("external_id");--> statement-breakpoint
CREATE INDEX "drugs_generic_ref" ON "drugs" USING btree ("generic_ref");