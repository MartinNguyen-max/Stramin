"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/features/auth/current-user";
import { SPORTS } from "@/lib/analytics/sports";
import { isValidDate } from "@/lib/dates";
import { parseClock } from "@/lib/format";
import { importBatchSchema } from "@/lib/import/types";
import { localInZone, utcFromLocal } from "@/lib/local-time";
import { isValidTimeZone } from "@/lib/time-zone";
import { deleteUploads, storeUploads } from "./store";

const METERS_PER_MILE = 1609.344;

export type ImportResult =
  | { status: "done"; saved: number; duplicates: number }
  | { status: "error"; error: "invalid" | "failed" };

/**
 * Stores a batch of workouts the browser read from uploaded files (CON-10). The browser sends summaries only;
 * they're validated again here.
 */
export async function importActivities(batch: unknown): Promise<ImportResult> {
  const user = await getCurrentUser();
  const parsed = importBatchSchema.safeParse(batch);
  if (!parsed.success) return { status: "error", error: "invalid" };
  // Typed-in workouts go through addManualActivity.
  if (parsed.data.some((activity) => activity.source === "manual")) {
    return { status: "error", error: "invalid" };
  }
  try {
    const result = await storeUploads(user.id, parsed.data);
    return { status: "done", ...result };
  } catch (error) {
    console.error("[uploads] import failed", error);
    return { status: "error", error: "failed" };
  }
}

/** Called once after the last batch, so every page shows the new workouts. */
export async function finishImport(): Promise<void> {
  await getCurrentUser();
  refresh();
}

export type ManualState =
  | { status: "idle" }
  | {
      status: "saved";
      duplicate: boolean;
      /** Month of the workout, "YYYY-MM": the calendar opens there. */
      month: string;
      /** New for every save, so the success message starts over. */
      id: string;
    }
  | {
      status: "error";
      error: "date" | "time" | "duration" | "distance" | "failed";
    };

const manualSchema = z.object({
  sport: z.enum(SPORTS),
  name: z.string().trim().max(200),
  date: z.string().refine(isValidDate),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  duration: z.string(),
  distance: z.string(),
  units: z.enum(["metric", "imperial"]),
  timeZone: z.string().refine(isValidTimeZone),
});

/** One workout typed in by hand (CON-11). */
export async function addManualActivity(
  _prev: ManualState,
  formData: FormData,
): Promise<ManualState> {
  const user = await getCurrentUser();
  const read = (name: string) => String(formData.get(name) ?? "");
  const parsed = manualSchema.safeParse({
    sport: read("sport"),
    name: read("name"),
    date: read("date"),
    time: read("time"),
    duration: read("duration"),
    distance: read("distance"),
    units: read("units"),
    timeZone: read("timeZone"),
  });
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    return {
      status: "error",
      error: field === "time" ? "time" : field === "date" ? "date" : "failed",
    };
  }
  const input = parsed.data;
  const seconds = parseClock(input.duration);
  if (!seconds || seconds <= 0) return { status: "error", error: "duration" };
  const distanceText = input.distance.trim().replace(",", ".");
  const distance = distanceText === "" ? 0 : Number(distanceText);
  if (!Number.isFinite(distance) || distance < 0 || distance > 2000) {
    return { status: "error", error: "distance" };
  }
  const meters =
    distance * (input.units === "imperial" ? METERS_PER_MILE : 1000);

  const start = utcFromLocal(`${input.date}T${input.time}`, input.timeZone);
  try {
    const { duplicates } = await storeUploads(user.id, [
      {
        source: "manual",
        sourceId: randomUUID(),
        name: input.name,
        sport: input.sport,
        sportType: input.sport,
        indoor: false,
        startTime: start.toISOString(),
        startLocal: localInZone(start, input.timeZone),
        movingSeconds: seconds,
        elapsedSeconds: seconds,
        distanceM: Math.round(meters * 10) / 10,
        elevationM: null,
        avgWatts: null,
        weightedAvgWatts: null,
        powerBests: null,
      },
    ]);
    refresh();
    return {
      status: "saved",
      duplicate: duplicates > 0,
      month: input.date.slice(0, 7),
      id: randomUUID(),
    };
  } catch (error) {
    console.error("[uploads] manual workout failed", error);
    return { status: "error", error: "failed" };
  }
}

export type DeleteUploadsState =
  | { status: "idle" }
  | { status: "done"; count: number }
  | { status: "error" };

/** Removes every uploaded and typed-in workout (e.g. after uploading the wrong file). */
export async function removeUploads(
  _prev: DeleteUploadsState,
): Promise<DeleteUploadsState> {
  const user = await getCurrentUser();
  try {
    const count = await deleteUploads(user.id);
    refresh();
    return { status: "done", count };
  } catch (error) {
    console.error("[uploads] delete failed", error);
    return { status: "error" };
  }
}
