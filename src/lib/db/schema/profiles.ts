import { sql } from "drizzle-orm";
import { pgPolicy, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { authenticatedRole, authUid, authUsers } from "drizzle-orm/supabase";

// Relative import: drizzle-kit loads this file outside Next and may not resolve the "@/" alias.
import { LOCALES, SOURCES, UNITS, WEEK_STARTS } from "../../preferences";

/**
 * One row per user with their preferences (SET-1..3, SET-7, SET-8). 1:1 with `auth.users`.
 * RLS: a user can only read, create and update their own row (PRIV-3).
 * Deleting the auth user deletes the profile (ACC-4).
 */
export const profiles = pgTable(
  "profiles",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    units: text("units", { enum: UNITS }).notNull().default("metric"),
    weekStart: text("week_start", { enum: WEEK_STARTS })
      .notNull()
      .default("monday"),
    locale: text("locale", { enum: LOCALES }).notNull().default("en"),
    /** A chosen IANA time zone, e.g. "Europe/Copenhagen" (SET-7). Null = automatic (the device's). */
    timeZone: text("time_zone"),
    /** When a workout comes from both Strava and Garmin: whose time, distance and power show (SET-8). */
    dataSource: text("data_source", { enum: SOURCES })
      .notNull()
      .default("garmin"),
    /** … and whose name shows (SET-8). Strava's names are usually the athlete's own. */
    nameSource: text("name_source", { enum: SOURCES })
      .notNull()
      .default("strava"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    pgPolicy("profiles_select_own", {
      for: "select",
      to: authenticatedRole,
      using: sql`${table.userId} = ${authUid}`,
    }),
    pgPolicy("profiles_insert_own", {
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`${table.userId} = ${authUid}`,
    }),
    pgPolicy("profiles_update_own", {
      for: "update",
      to: authenticatedRole,
      using: sql`${table.userId} = ${authUid}`,
      withCheck: sql`${table.userId} = ${authUid}`,
    }),
  ],
);

export type Profile = typeof profiles.$inferSelect;
