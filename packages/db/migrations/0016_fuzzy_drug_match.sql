-- Close (not exact) medicine name matching: edit distance for short brand names misread by one or two
-- letters (handwriting, OCR). fuzzystrmatch is a trusted contrib extension.
CREATE EXTENSION IF NOT EXISTS fuzzystrmatch;
--> statement-breakpoint
-- candidates for the edit-distance check: same first letter, similar length
CREATE INDEX IF NOT EXISTS "drugs_brand_first_len_idx" ON "drugs" (left(lower("brand_name"), 1), length("brand_name"));
