import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { authUsers } from "drizzle-orm/supabase";

export const UPLOAD_KINDS = ["files", "manual"] as const;

/**
 * One upload (CON-12): the files dropped in at one time, or one workout typed in by hand. Its workouts point
 * here (activities.upload_id), so the user can see each upload and undo it as a whole; deleting the upload
 * deletes its workouts. RLS is on with NO policies: only the server reads it, always by user id.
 */
export const uploads = pgTable(
  "uploads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: UPLOAD_KINDS }).notNull().default("files"),
    /** The file names, e.g. "export_131894072.zip". Null for uploads made before 2026-12-17. */
    label: text("label"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("uploads_user_created_idx").on(table.userId, table.createdAt),
  ],
).enableRLS();

export type UploadRow = typeof uploads.$inferSelect;
