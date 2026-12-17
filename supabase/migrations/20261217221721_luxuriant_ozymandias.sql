ALTER TABLE "profiles" ADD COLUMN "data_source" text DEFAULT 'garmin' NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "name_source" text DEFAULT 'strava' NOT NULL;