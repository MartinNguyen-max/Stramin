import { and, eq, gte, lte, sql } from "drizzle-orm";
import { isSameWorkout, START_TOLERANCE_MS } from "@/lib/analytics/dedupe";
import { getAdminDb } from "@/lib/db/client";
import { activities } from "@/lib/db/schema";
import type { ImportedActivity } from "@/lib/import/types";
import { activityRef } from "../activities/activity-url";

/**
 * Uploaded workouts (CON-10, CON-11, ADR 0014). Server only: the admin database connection, always filtered
 * by the user id from the session. Stored with provider "upload" and id "<source>:<id>", so uploading the same
 * file again updates the rows instead of adding new ones.
 */

const UPSERT_CHUNK = 200;

/**
 * Stores the workouts and returns how many were already in Stramin from another source (Strava, Garmin or
 * another upload). Those are stored too, and shown once (CON-9): if one source goes away, the other remains.
 */
export async function storeUploads(
  userId: string,
  list: ImportedActivity[],
): Promise<{ saved: number; duplicates: number }> {
  const db = getAdminDb();
  const now = new Date();
  const rows = list.map((activity) => ({
    userId,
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
        },
      });
  }
  return { saved: rows.length, duplicates };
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

/** Deletes every uploaded workout of the user. Strava and Garmin workouts stay. */
export async function deleteUploads(userId: string): Promise<number> {
  const deleted = await getAdminDb()
    .delete(activities)
    .where(
      and(eq(activities.userId, userId), eq(activities.provider, "upload")),
    )
    .returning({ id: activities.id });
  return deleted.length;
}
