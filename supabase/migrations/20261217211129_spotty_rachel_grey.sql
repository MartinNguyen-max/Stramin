CREATE TABLE "uploads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" text DEFAULT 'files' NOT NULL,
	"label" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "uploads" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "activities" ADD COLUMN "upload_id" uuid;--> statement-breakpoint
ALTER TABLE "uploads" ADD CONSTRAINT "uploads_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "uploads_user_created_idx" ON "uploads" USING btree ("user_id","created_at");--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_upload_id_uploads_id_fk" FOREIGN KEY ("upload_id") REFERENCES "public"."uploads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activities_upload_idx" ON "activities" USING btree ("upload_id");--> statement-breakpoint
-- Uploads made before this migration had no upload: group them by when they were saved (CON-12).
-- A gap of more than 10 minutes starts a new upload; typed-in workouts are grouped apart from files.
CREATE TEMP TABLE "upload_backfill" AS
WITH ordered AS (
	SELECT "id", "user_id", "fetched_at",
		"provider_activity_id" LIKE 'manual:%' AS manual,
		lag("fetched_at") OVER (
			PARTITION BY "user_id", "provider_activity_id" LIKE 'manual:%' ORDER BY "fetched_at", "id"
		) AS previous
	FROM "activities"
	WHERE "provider" = 'upload' AND "upload_id" IS NULL
)
SELECT "id", "user_id", "fetched_at", manual,
	sum(CASE WHEN previous IS NULL OR "fetched_at" - previous > interval '10 minutes' THEN 1 ELSE 0 END)
		OVER (PARTITION BY "user_id", manual ORDER BY "fetched_at", "id") AS grp
FROM ordered;--> statement-breakpoint
CREATE TEMP TABLE "upload_backfill_groups" AS
SELECT gen_random_uuid() AS "upload_id", "user_id", manual, grp, min("fetched_at") AS "created_at"
FROM "upload_backfill"
GROUP BY "user_id", manual, grp;--> statement-breakpoint
INSERT INTO "uploads" ("id", "user_id", "kind", "created_at")
SELECT "upload_id", "user_id", CASE WHEN manual THEN 'manual' ELSE 'files' END, "created_at"
FROM "upload_backfill_groups";--> statement-breakpoint
UPDATE "activities" AS a
SET "upload_id" = g."upload_id"
FROM "upload_backfill" AS b
JOIN "upload_backfill_groups" AS g USING ("user_id", manual, grp)
WHERE a."id" = b."id";--> statement-breakpoint
DROP TABLE "upload_backfill";--> statement-breakpoint
DROP TABLE "upload_backfill_groups";
