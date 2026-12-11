import { sql } from "drizzle-orm";
import { getAdminDb } from "@/lib/db/client";
import { activities, type ConnectionRow } from "@/lib/db/schema";
import {
  fromGarminDetails,
  fromGarminSummary,
  type GarminActivityValues,
  type GarminDetails,
  type GarminSummary,
} from "@/lib/garmin/activities";
import { fetchUserId, requestActivityBackfill } from "@/lib/garmin/oauth";
import {
  garminAccessToken,
  getConnectionByGarminUser,
  listGarminConnections,
  removeGarminConnection,
  updateGarminConnection,
} from "./connection";

/**
 * Garmin sync (CON-7, ADR 0014): Garmin pushes new and edited activities to /api/garmin/webhook, and they're
 * stored as they come. Server only.
 */

/** How far back to ask for right after connecting, so the latest workouts show up at once. */
const BACKFILL_DAYS = 30;

type Push = Record<string, unknown>;

/** Stores one activity. A summary never overwrites the moving time and power the details brought. */
async function upsertGarminActivity(
  userId: string,
  values: GarminActivityValues,
  withDetails: boolean,
): Promise<void> {
  const now = new Date();
  const summaryFields = {
    name: sql`excluded.name`,
    sport: sql`excluded.sport`,
    sportType: sql`excluded.sport_type`,
    isIndoor: sql`excluded.is_indoor`,
    startTime: sql`excluded.start_time`,
    startLocal: sql`excluded.start_local`,
    elapsedSeconds: sql`excluded.elapsed_seconds`,
    distanceM: sql`excluded.distance_m`,
    elevationM: sql`excluded.elevation_m`,
    fetchedAt: sql`excluded.fetched_at`,
  };
  await getAdminDb()
    .insert(activities)
    .values({
      userId,
      provider: "garmin",
      ...values,
      detailsFetchedAt: withDetails ? now : null,
      fetchedAt: now,
    })
    .onConflictDoUpdate({
      target: [
        activities.userId,
        activities.provider,
        activities.providerActivityId,
      ],
      set: withDetails
        ? {
            ...summaryFields,
            movingSeconds: sql`excluded.moving_seconds`,
            avgWatts: sql`excluded.avg_watts`,
            deviceWatts: sql`excluded.device_watts`,
            powerBests: sql`excluded.power_bests`,
            detailsFetchedAt: sql`excluded.details_fetched_at`,
          }
        : {
            ...summaryFields,
            movingSeconds: sql`case when "activities"."details_fetched_at" is null then excluded.moving_seconds else "activities"."moving_seconds" end`,
          },
    });
}

function items(push: Push, key: string): Record<string, unknown>[] {
  const list = push[key];
  return Array.isArray(list)
    ? list.filter((item): item is Record<string, unknown> =>
        Boolean(item && typeof item === "object"),
      )
    : [];
}

/**
 * Garmin says the user ended the registration. Webhook calls aren't signed, so it's checked first: while
 * our token still works, the registration is still there and nothing is deleted.
 */
async function handleDeregistration(connection: ConnectionRow): Promise<void> {
  try {
    await fetchUserId(await garminAccessToken(connection));
    console.warn("[garmin] deregistration ignored: the token still works");
    return;
  } catch {
    // The token no longer works: the registration really ended.
  }
  await removeGarminConnection(connection, { revoke: false });
}

/** Handles one push from Garmin. Unknown users and summary types are ignored. */
export async function handleGarminPush(push: Push): Promise<void> {
  const cache = new Map<string, ConnectionRow | null>();
  const connectionFor = async (garminUserId: unknown) => {
    if (typeof garminUserId !== "string" || !garminUserId) return null;
    if (!cache.has(garminUserId)) {
      cache.set(
        garminUserId,
        (await getConnectionByGarminUser(garminUserId)) ?? null,
      );
    }
    return cache.get(garminUserId) ?? null;
  };
  const received = new Set<ConnectionRow>();

  const summaries = [
    ...items(push, "activities"),
    ...items(push, "manuallyUpdatedActivities"),
  ];
  for (const item of summaries) {
    const connection = await connectionFor(item.userId);
    const values = fromGarminSummary(item as GarminSummary);
    if (!connection || !values) continue;
    await upsertGarminActivity(connection.userId, values, false);
    received.add(connection);
  }

  for (const item of items(push, "activityDetails")) {
    const connection = await connectionFor(item.userId);
    const values = fromGarminDetails(item as GarminDetails);
    if (!connection || !values) continue;
    await upsertGarminActivity(connection.userId, values, true);
    received.add(connection);
  }

  for (const item of items(push, "userPermissionsChange")) {
    const connection = await connectionFor(item.userId);
    if (!connection) continue;
    const permissions = Array.isArray(item.permissions)
      ? item.permissions.filter((p): p is string => typeof p === "string")
      : [];
    await updateGarminConnection(connection.id, {
      scopes: permissions.join(","),
      lastError: permissions.includes("ACTIVITY_EXPORT") ? null : "permission",
    });
  }

  for (const item of items(push, "deregistrations")) {
    const connection = await connectionFor(item.userId);
    if (connection) await handleDeregistration(connection);
  }

  for (const connection of received) {
    await updateGarminConnection(connection.id, {
      lastSyncAt: new Date(),
      lastError: null,
    });
  }
}

/**
 * Right after connecting: asks Garmin to send the last month again, so the latest workouts show up at once.
 * Not every Garmin access level allows this; then nothing happens and new workouts still arrive as usual.
 */
export async function requestRecentActivities(
  connection: ConnectionRow,
): Promise<void> {
  const to = new Date();
  const from = new Date(to.getTime() - BACKFILL_DAYS * 24 * 3600 * 1000);
  try {
    const status = await requestActivityBackfill(
      await garminAccessToken(connection),
      from,
      to,
    );
    console.info("[garmin] recent activities requested", status);
  } catch (error) {
    console.warn("[garmin] recent activities request failed", error);
  }
}

/**
 * The hourly job's Garmin part: keeps every connection's tokens fresh. Garmin's refresh token lasts about
 * three months and is replaced on every refresh, so a daily refresh keeps the connection alive for good.
 */
export async function runGarminJobs(
  deadline: number,
): Promise<{ connections: number; refreshed: number; errors: number }> {
  const list = await listGarminConnections();
  let refreshed = 0;
  let errors = 0;
  for (const connection of list) {
    if (Date.now() > deadline) break;
    if (connection.expiresAt.getTime() > Date.now()) continue;
    try {
      await garminAccessToken(connection);
      refreshed++;
    } catch (error) {
      errors++;
      const message = error instanceof Error ? error.message : String(error);
      console.error("[garmin] token refresh failed", connection.id, message);
      await updateGarminConnection(connection.id, {
        lastError: message.slice(0, 500),
      });
    }
  }
  return { connections: list.length, refreshed, errors };
}
