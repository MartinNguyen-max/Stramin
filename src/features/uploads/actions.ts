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
import {
  createUpload,
  deleteUpload,
  deleteUploads,
  listUploads,
  storeUploads,
  type UploadSummary,
} from "./store";

const METERS_PER_MILE = 1609.344;

export type ImportResult =
  | { status: "done"; saved: number; duplicates: number }
  | { status: "error"; error: "invalid" | "failed" };

const uploadIdSchema = z.uuid();

/** Starts an upload of files (CON-12): the batches that follow belong to it, so it can be undone as one. */
export async function startUpload(
  fileNames: unknown,
): Promise<{ status: "started"; id: string } | { status: "error" }> {
  const user = await getCurrentUser();
  const names = z.array(z.string().max(300)).max(1000).safeParse(fileNames);
  if (!names.success) return { status: "error" };
  try {
    const id = await createUpload(user.id, "files", names.data.join(", "));
    return { status: "started", id };
  } catch (error) {
    console.error("[uploads] could not start", error);
    return { status: "error" };
  }
}

/**
 * Stores a batch of workouts the browser read from uploaded files (CON-10), as part of an upload started with
 * startUpload. The browser sends summaries only; they're validated again here.
 */
export async function importActivities(
  uploadId: unknown,
  batch: unknown,
): Promise<ImportResult> {
  const user = await getCurrentUser();
  const parsed = importBatchSchema.safeParse(batch);
  const upload = uploadIdSchema.safeParse(uploadId);
  if (!parsed.success || !upload.success) {
    return { status: "error", error: "invalid" };
  }
  // Typed-in workouts go through addManualActivity.
  if (parsed.data.some((activity) => activity.source === "manual")) {
    return { status: "error", error: "invalid" };
  }
  try {
    const result = await storeUploads(user.id, upload.data, parsed.data);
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
    const uploadId = await createUpload(user.id, "manual", input.name || null);
    const { duplicates } = await storeUploads(user.id, uploadId, [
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

/** How many uploads a page of the list shows (CON-12). */
const UPLOADS_PAGE = 6;

/** The next page of the user's uploads, after the upload with id `after`. */
export async function loadUploads(
  after: unknown,
): Promise<{ uploads: UploadSummary[]; more: boolean }> {
  const user = await getCurrentUser();
  const cursor = uploadIdSchema.optional().safeParse(after ?? undefined);
  if (!cursor.success) return { uploads: [], more: false };
  const rows = await listUploads(user.id, UPLOADS_PAGE + 1, cursor.data);
  return {
    uploads: rows.slice(0, UPLOADS_PAGE),
    more: rows.length > UPLOADS_PAGE,
  };
}

export type UndoUploadResult =
  | { status: "done"; count: number }
  | { status: "error" };

/** Undoes one upload: removes the workouts that came with it (CON-12). Other uploads stay. */
export async function undoUpload(id: unknown): Promise<UndoUploadResult> {
  const user = await getCurrentUser();
  const parsed = uploadIdSchema.safeParse(id);
  if (!parsed.success) return { status: "error" };
  try {
    const count = await deleteUpload(user.id, parsed.data);
    refresh();
    return { status: "done", count };
  } catch (error) {
    console.error("[uploads] undo failed", error);
    return { status: "error" };
  }
}
