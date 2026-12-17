CREATE TABLE "personal_power_bests" (
	"user_id" uuid NOT NULL,
	"duration_s" integer NOT NULL,
	"watts" integer NOT NULL,
	"achieved_on" date,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "personal_power_bests_user_id_duration_s_pk" PRIMARY KEY("user_id","duration_s")
);
--> statement-breakpoint
ALTER TABLE "personal_power_bests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "personal_power_bests" ADD CONSTRAINT "personal_power_bests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "personal_power_bests_select_own" ON "personal_power_bests" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("personal_power_bests"."user_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "personal_power_bests_insert_own" ON "personal_power_bests" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("personal_power_bests"."user_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "personal_power_bests_update_own" ON "personal_power_bests" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ("personal_power_bests"."user_id" = (select auth.uid())) WITH CHECK ("personal_power_bests"."user_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "personal_power_bests_delete_own" ON "personal_power_bests" AS PERMISSIVE FOR DELETE TO "authenticated" USING ("personal_power_bests"."user_id" = (select auth.uid()));--> statement-breakpoint
-- Own bike power (BE-8): logged-in users may read, set and remove theirs.
-- Grants say WHAT the role may do; the RLS policies say WHICH ROWS (only the user's own).
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.personal_power_bests TO authenticated;
