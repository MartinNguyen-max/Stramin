import { z } from "zod";
import { LOCALES, SOURCES, UNITS, WEEK_STARTS } from "@/lib/preferences";
import { isValidTimeZone } from "@/lib/time-zone";

/** User settings (SET-1..3, SET-7, SET-8). */
export const settingsSchema = z.object({
  units: z.enum(UNITS),
  weekStart: z.enum(WEEK_STARTS),
  locale: z.enum(LOCALES),
  /** A chosen time zone, or null for automatic (the device's). */
  timeZone: z.string().refine(isValidTimeZone).nullable(),
  /** Workouts from both Strava and Garmin: whose data and whose name show (SET-8). */
  dataSource: z.enum(SOURCES),
  nameSource: z.enum(SOURCES),
});

export type Settings = z.infer<typeof settingsSchema>;
