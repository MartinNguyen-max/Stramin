import {
  and,
  count,
  desc,
  eq,
  gte,
  lt,
  lte,
  max,
  min,
  ne,
  sql,
} from "drizzle-orm";
import { isSameWorkout, START_TOLERANCE_MS } from "@/lib/analytics/dedupe";
import { getAdminDb } from "@/lib/db/client";
import { activities, type UPLOAD_KINDS, uploads } from "@/lib/db/schema";
import type { ImportedActivity } from "@/lib/import/types";
import { activityRef } from "../activities/activity-url";

/**
 * Uploaded workouts (CON-10, CON-11, ADR 0014). Server only: the admin database connection, always filtered
 * by the user id from the session. Stored with provider "upload" and id "<source>:<id>", so uploading the same
 * file again updates the rows instead of adding new ones. Each workout points to its upload (CON-12): a
 * workout uploaded again moves to the newest upload.
 */

const UPSERT_CHUNK = 200;

/**
 * Stores the workouts and returns how many were already in Stramin from another source (Strava, Garmin or
 * another upload). Those are stored too, and shown once (CON-9): if one source goes away, the other remains.
 */
/** Starts an upload; its workouts are stored with storeUploads. */
export async function createUpload(
  userId: string,
  kind: (typeof UPLOAD_KINDS)[number],
  label: string | null,
): Promise<string> {
  const [row] = await getAdminDb()
    .insert(uploads)
    .values({ userId, kind, label: label?.slice(0, 200) || null })
    .returning({ id: uploads.id });
  return row.id;
}

export async function storeUploads(
  userId: string,
  uploadId: string,
  list: ImportedActivity[],
): Promise<{ saved: number; duplicates: number }> {
  const db = getAdminDb();
  const [owned] = await db
    .select({ id: uploads.id })
    .from(uploads)
    .where(and(eq(uploads.id, uploadId), eq(uploads.userId, userId)));
  if (!owned) throw new Error("Not the user's upload");
  const now = new Date();
  const rows = list.map((activity) => ({
    userId,
    uploadId,
    provider: "upload" as const,
    providerActivityId: `${activity.source}:${activity.sourceId}`,
    name: activity.name || activity.sportType,
    sport: activity.sport,
    sportType: activity.sportType,
    isIndoor: activity.indoor,
    startTime: new Date(activity.startTime),
    startLocal: activity.startLocal,
    movingSeconds: activity.movingSeconds,
    elapsedSeconds: activity.elapsedSeconds,
    distanceM: activity.distanceM,
    elevationM: activity.elevationM,
    avgWatts: activity.avgWatts,
    weightedAvgWatts: activity.weightedAvgWatts,
    deviceWatts: activity.avgWatts != null,
    powerBests: activity.powerBests,
    detailsFetchedAt: activity.powerBests ? now : null,
    fetchedAt: now,
  }));

  const duplicates = await countDuplicates(userId, rows);

  for (let i = 0; i < rows.length; i += UPSERT_CHUNK) {
    await db
      .insert(activities)
      .values(rows.slice(i, i + UPSERT_CHUNK))
      .onConflictDoUpdate({
        target: [
          activities.userId,
          activities.provider,
          activities.providerActivityId,
        ],
        set: {
          name: sql`excluded.name`,
          sport: sql`excluded.sport`,
          sportType: sql`excluded.sport_type`,
          isIndoor: sql`excluded.is_indoor`,
          startTime: sql`excluded.start_time`,
          startLocal: sql`excluded.start_local`,
          movingSeconds: sql`excluded.moving_seconds`,
          elapsedSeconds: sql`excluded.elapsed_seconds`,
          distanceM: sql`excluded.distance_m`,
          elevationM: sql`excluded.elevation_m`,
          avgWatts: sql`excluded.avg_watts`,
          weightedAvgWatts: sql`excluded.weighted_avg_watts`,
          deviceWatts: sql`excluded.device_watts`,
          powerBests: sql`excluded.power_bests`,
          detailsFetchedAt: sql`excluded.details_fetched_at`,
          fetchedAt: sql`excluded.fetched_at`,
          uploadId: sql`excluded.upload_id`,
        },
      });
  }
  await deleteEmptyUploads(userId, uploadId);
  return { saved: rows.length, duplicates };
}

/**
 * Housekeeping: uploads whose workouts were all uploaded again later (they moved to the newer upload). The list
 * hides empty uploads anyway, so only those older than a day go: an upload that just started has none yet.
 */
async function deleteEmptyUploads(
  userId: string,
  current: string,
): Promise<void> {
  await getAdminDb()
    .delete(uploads)
    .where(
      and(
        eq(uploads.userId, userId),
        ne(uploads.id, current),
        lt(uploads.createdAt, sql`now() - interval '1 day'`),
        sql`not exists (select 1 from ${activities} where ${activities.uploadId} = ${uploads.id})`,
      ),
    );
}

/** How many of the new rows match a workout the user already has under another id. */
async function countDuplicates(
  userId: string,
  rows: {
    providerActivityId: string;
    sport: ImportedActivity["sport"];
    startTime: Date;
    movingSeconds: number;
    elapsedSeconds: number;
    distanceM: number;
  }[],
): Promise<number> {
  if (rows.length === 0) return 0;
  const times = rows.map((row) => row.startTime.getTime());
  const from = new Date(Math.min(...times) - START_TOLERANCE_MS);
  const to = new Date(Math.max(...times) + START_TOLERANCE_MS);
  const existing = await getAdminDb()
    .select({
      provider: activities.provider,
      providerActivityId: activities.providerActivityId,
      sport: activities.sport,
      startTime: activities.startTime,
      movingSeconds: activities.movingSeconds,
      elapsedSeconds: activities.elapsedSeconds,
      distanceM: activities.distanceM,
    })
    .from(activities)
    .where(
      and(
        eq(activities.userId, userId),
        gte(activities.startTime, from),
        lte(activities.startTime, to),
      ),
    );
  const others = existing.map((row) => ({
    id: activityRef(row.provider, row.providerActivityId),
    sport: row.sport,
    startMs: row.startTime.getTime(),
    movingSeconds: row.movingSeconds,
    elapsedSeconds: row.elapsedSeconds,
    distanceMeters: row.distanceM,
  }));
  let count = 0;
  for (const row of rows) {
    const id = activityRef("upload", row.providerActivityId);
    const candidate = {
      id,
      sport: row.sport,
      startMs: row.startTime.getTime(),
      movingSeconds: row.movingSeconds,
      elapsedSeconds: row.elapsedSeconds,
      distanceMeters: row.distanceM,
    };
    if (
      others.some((other) => other.id !== id && isSameWorkout(other, candidate))
    ) {
      count++;
    }
  }
  return count;
}

export async function countUploads(userId: string): Promise<number> {
  const [row] = await getAdminDb()
    .select({ count: sql<number>`count(*)::int` })
    .from(activities)
    .where(
      and(eq(activities.userId, userId), eq(activities.provider, "upload")),
    );
  return row?.count ?? 0;
}

/** Deletes every uploaded workout of the user, and the list of uploads. Strava and Garmin workouts stay. */
export async function deleteUploads(userId: string): Promise<number> {
  const db = getAdminDb();
  const deleted = await db
    .delete(activities)
    .where(
      and(eq(activities.userId, userId), eq(activities.provider, "upload")),
    )
    .returning({ id: activities.id });
  await db.delete(uploads).where(eq(uploads.userId, userId));
  return deleted.length;
}

/** Undoes one upload: deletes its workouts and the upload. Returns how many workouts were deleted. */
export async function deleteUpload(
  userId: string,
  uploadId: string,
): Promise<number> {
  const db = getAdminDb();
  const deleted = await db
    .delete(activities)
    .where(
      and(eq(activities.userId, userId), eq(activities.uploadId, uploadId)),
    )
    .returning({ id: activities.id });
  await db
    .delete(uploads)
    .where(and(eq(uploads.userId, userId), eq(uploads.id, uploadId)));
  return deleted.length;
}

export type UploadSummary = {
  id: string;
  kind: (typeof UPLOAD_KINDS)[number];
  label: string | null;
  /** ISO 8601. */
  createdAt: string;
  count: number;
  /** The first and last workout's local start, "2026-11-02T07:15:00Z". */
  firstStart: string;
  lastStart: string;
};

/** The user's uploads, newest first, with how many workouts each still has. `after`: the last upload shown. */
export async function listUploads(
  userId: string,
  limit: number,
  after?: string,
): Promise<UploadSummary[]> {
  const rows = await getAdminDb()
    .select({
      id: uploads.id,
      kind: uploads.kind,
      label: uploads.label,
      createdAt: uploads.createdAt,
      count: count(activities.id),
      firstStart: min(activities.startLocal),
      lastStart: max(activities.startLocal),
    })
    .from(uploads)
    .innerJoin(activities, eq(activities.uploadId, uploads.id))
    .where(
      and(
        eq(uploads.userId, userId),
        after
          ? sql`(${uploads.createdAt}, ${uploads.id}) < (select u.created_at, u.id from ${uploads} u where u.id = ${after} and u.user_id = ${userId})`
          : undefined,
      ),
    )
    .groupBy(uploads.id)
    .orderBy(desc(uploads.createdAt), desc(uploads.id))
    .limit(limit);
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    label: row.label,
    createdAt: row.createdAt.toISOString(),
    count: row.count,
    firstStart: row.firstStart ?? "",
    lastStart: row.lastStart ?? "",
  }));
}
