ALTER TABLE "users" ALTER COLUMN "theme" SET DEFAULT 'light';
--> statement-breakpoint
-- Light is the default now (owner's request, 2026-11-10). "system" was only ever the untouched default
-- at launch, so move those accounts to light; anyone can pick System again in Settings.
UPDATE "users" SET "theme" = 'light' WHERE "theme" = 'system';
