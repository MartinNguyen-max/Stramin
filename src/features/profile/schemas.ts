import { z } from "zod";
import { LOCALES, UNITS, WEEK_STARTS } from "@/lib/preferences";
import { isValidTimeZone } from "@/lib/time-zone";

/** User settings form (SET-1..3, SET-7). */
export const settingsSchema = z.object({
  units: z.enum(UNITS),
  weekStart: z.enum(WEEK_STARTS),
  locale: z.enum(LOCALES),
  /** A chosen time zone, or null for automatic (the device's). */
  timeZone: z.string().refine(isValidTimeZone).nullable(),
});

export type Settings = z.infer<typeof settingsSchema>;
