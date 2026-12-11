import { z } from "zod";
import { SPORTS } from "@/lib/analytics/sports";

/**
 * A workout read from an uploaded file or typed in by hand (CON-10, CON-11, ADR 0014).
 * The browser reads the files and sends only these summaries: GPS tracks never leave the device.
 * The same schema validates them again on the server.
 */

/** Where an upload came from: Strava's or Garmin's data export, a single file, or typed in by hand. */
export const IMPORT_SOURCES = ["strava", "garmin", "file", "manual"] as const;
export type ImportSource = (typeof IMPORT_SOURCES)[number];

const LOCAL_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const MAX_SECONDS = 7 * 24 * 3600;

export const importedActivitySchema = z.object({
  source: z.enum(IMPORT_SOURCES),
  /** The id at the source (Strava's or Garmin's activity id), or one made from the start time. */
  sourceId: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[\w:.-]+$/),
  name: z.string().max(200),
  sport: z.enum(SPORTS),
  /** The source's own type, e.g. "Virtual Ride" or "treadmill_running". */
  sportType: z.string().min(1).max(60),
  indoor: z.boolean(),
  /** UTC start, ISO 8601. */
  startTime: z.iso.datetime({ offset: true }),
  /** The athlete's wall clock, "2026-11-02T07:15:00Z". */
  startLocal: z.string().regex(LOCAL_TIME),
  movingSeconds: z.number().int().min(0).max(MAX_SECONDS),
  elapsedSeconds: z.number().int().min(0).max(MAX_SECONDS),
  distanceM: z.number().min(0).max(5_000_000),
  elevationM: z.number().min(0).max(100_000).nullable(),
  avgWatts: z.number().min(0).max(3000).nullable(),
  weightedAvgWatts: z.number().min(0).max(3000).nullable(),
  /** Best average watts per duration in seconds, from a file's power data (BE-3). */
  powerBests: z
    .record(z.string().regex(/^\d+$/), z.number().min(0).max(3000))
    .nullable(),
});

export type ImportedActivity = z.infer<typeof importedActivitySchema>;

/** At most this many per request, so a request stays small (server actions accept 1 MB). */
export const IMPORT_BATCH = 400;

export const importBatchSchema = z
  .array(importedActivitySchema)
  .min(1)
  .max(IMPORT_BATCH);

/** Rounds and clamps the numbers so a summary always passes the schema. */
export function cleanNumbers(activity: ImportedActivity): ImportedActivity {
  const seconds = (value: number) =>
    Math.min(MAX_SECONDS, Math.max(0, Math.round(value || 0)));
  const optional = (value: number | null, max: number) =>
    value == null || !Number.isFinite(value) || value <= 0
      ? null
      : Math.min(max, Math.round(value * 10) / 10);
  const elapsed = seconds(activity.elapsedSeconds);
  const moving = seconds(activity.movingSeconds) || elapsed;
  return {
    ...activity,
    name: activity.name.trim().slice(0, 200),
    sportType: activity.sportType.trim().slice(0, 60) || "Workout",
    movingSeconds: moving,
    elapsedSeconds: Math.max(elapsed, moving),
    distanceM: Math.min(
      5_000_000,
      Math.max(0, Math.round((activity.distanceM || 0) * 10) / 10),
    ),
    elevationM: optional(activity.elevationM, 100_000),
    avgWatts: optional(activity.avgWatts, 3000),
    weightedAvgWatts: optional(activity.weightedAvgWatts, 3000),
  };
}
