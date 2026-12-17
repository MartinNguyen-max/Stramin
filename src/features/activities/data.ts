import { and, asc, eq, gte, lt } from "drizzle-orm";
import { cache } from "react";
import type { CurrentUser } from "@/features/auth/current-user";
import { getGarminConnection } from "@/features/garmin/connection";
import { getStravaConnection } from "@/features/strava/connection";
import type { EffortActivity } from "@/lib/analytics/best-efforts";
import type { CalendarActivity } from "@/lib/analytics/calendar";
import {
  DEFAULT_SOURCES,
  dedupeActivities,
  type SourcePreferences,
} from "@/lib/analytics/dedupe";
import { addDays } from "@/lib/dates";
import { withRls } from "@/lib/db/rls";
import { activities, type ConnectionRow, profiles } from "@/lib/db/schema";
import { activityRef } from "./activity-url";

/** Days before and after a range that are read too, so a duplicate just outside it is still found. */
const DEDUPE_MARGIN_DAYS = 1;

/** The columns every read needs: the calendar fields plus what duplicate detection compares (CON-9). */
const baseColumns = {
  provider: activities.provider,
  providerActivityId: activities.providerActivityId,
  name: activities.name,
  sport: activities.sport,
  startTime: activities.startTime,
  startLocal: activities.startLocal,
  movingSeconds: activities.movingSeconds,
  elapsedSeconds: activities.elapsedSeconds,
  distanceMeters: activities.distanceM,
  indoor: activities.isIndoor,
};

type BaseRow = Omit<CalendarActivity, "id"> & {
  provider: (typeof activities.$inferSelect)["provider"];
  providerActivityId: string;
  startTime: Date;
  elapsedSeconds: number;
};

/**
 * The user's choice for workouts from both Strava and Garmin (SET-8). Once per request; the defaults when
 * the profile can't be read, so the calendar still shows.
 */
export const getSourcePreferences = cache(
  async (user: CurrentUser): Promise<SourcePreferences> => {
    try {
      const [row] = await withRls(user.claims, (tx) =>
        tx
          .select({
            data: profiles.dataSource,
            names: profiles.nameSource,
          })
          .from(profiles)
          .where(eq(profiles.userId, user.id)),
      );
      return row ?? DEFAULT_SOURCES;
    } catch (error) {
      console.error("[activities] source choice unavailable", error);
      return DEFAULT_SOURCES;
    }
  },
);

/** Gives each row its app id and start in ms, hides duplicates (CON-9, SET-8) and sorts by local start. */
function dedupeRows<T extends BaseRow>(
  rows: T[],
  sources: SourcePreferences,
  merge?: (
    kept: T & { id: string; startMs: number },
    others: (T & { id: string; startMs: number })[],
  ) => T & { id: string; startMs: number },
) {
  const list = rows.map((row) => ({
    ...row,
    id: activityRef(row.provider, row.providerActivityId),
    startMs: row.startTime.getTime(),
  }));
  return dedupeActivities(list, merge, sources).sort((a, b) =>
    a.startLocal.localeCompare(b.startLocal),
  );
}

/**
 * The user's activities from our database (NFR-3): pages never wait for Strava or Garmin. The same workout
 * from several sources is shown once (CON-9). With a `range` ("YYYY-MM-DD", inclusive, local days), only
 * those days (HOME-10). Runs as the user (RLS).
 */
export async function loadActivities(
  user: CurrentUser,
  range?: { from: string; to: string },
): Promise<CalendarActivity[]> {
  const sourcesLoading = getSourcePreferences(user);
  const rows = await withRls(user.claims, (tx) =>
    tx
      .select(baseColumns)
      .from(activities)
      .where(
        and(
          eq(activities.userId, user.id),
          range
            ? gte(
                activities.startLocal,
                addDays(range.from, -DEDUPE_MARGIN_DAYS),
              )
            : undefined,
          range
            ? lt(
                activities.startLocal,
                addDays(range.to, 1 + DEDUPE_MARGIN_DAYS),
              )
            : undefined,
        ),
      )
      .orderBy(asc(activities.startLocal)),
  );
  const end = range ? addDays(range.to, 1) : null;
  return dedupeRows(rows, await sourcesLoading)
    .filter(
      (row) =>
        !range ||
        (row.startLocal >= range.from && end !== null && row.startLocal < end),
    )
    .map((row) => ({
      id: row.id,
      name: row.name,
      sport: row.sport,
      startLocal: row.startLocal,
      movingSeconds: row.movingSeconds,
      distanceMeters: row.distanceMeters,
      indoor: row.indoor,
    }));
}

/** True when the user has at least one stored activity (e.g. uploaded, without any connection). */
async function hasActivities(user: CurrentUser): Promise<boolean> {
  const rows = await withRls(user.claims, (tx) =>
    tx
      .select({ id: activities.id })
      .from(activities)
      .where(eq(activities.userId, user.id))
      .limit(1),
  );
  return rows.length > 0;
}

/** What the UI may know about the Strava connection: never the tokens. */
export type StravaStatus =
  /** `unavailable`: the status couldn't be read (database error). */
  | { connected: false; unavailable?: boolean }
  | {
      connected: true;
      athleteName: string | null;
      importState: ConnectionRow["importState"];
      importedCount: number;
      /** ISO string, or null before the first sync. */
      lastSyncAt: string | null;
      lastError: string | null;
    };

/** The user's Strava status, once per request. */
export const getStravaStatus = cache(
  async (userId: string): Promise<StravaStatus> => {
    let connection: ConnectionRow | undefined;
    try {
      connection = await getStravaConnection(userId);
    } catch (error) {
      // Show a "try again" note instead of an error page, and never a wrong "Connect Strava" (H11).
      console.error("[strava] status unavailable", error);
      return { connected: false, unavailable: true };
    }
    if (!connection) return { connected: false };
    return {
      connected: true,
      athleteName: connection.athleteName,
      importState: connection.importState,
      importedCount: connection.importedCount,
      lastSyncAt: connection.lastSyncAt?.toISOString() ?? null,
      lastError: connection.lastError,
    };
  },
);

/** What the UI may know about the Garmin connection: never the tokens. */
export type GarminStatus =
  | { connected: false; unavailable?: boolean }
  | {
      connected: true;
      /** ISO string of the last workout Garmin sent, or null before the first. */
      lastSyncAt: string | null;
      /** The user didn't allow Garmin to share activities. */
      permissionMissing: boolean;
      lastError: string | null;
    };

/** The user's Garmin status, once per request. */
export const getGarminStatus = cache(
  async (userId: string): Promise<GarminStatus> => {
    let connection: ConnectionRow | undefined;
    try {
      connection = await getGarminConnection(userId);
    } catch (error) {
      console.error("[garmin] status unavailable", error);
      return { connected: false, unavailable: true };
    }
    if (!connection) return { connected: false };
    return {
      connected: true,
      lastSyncAt: connection.lastSyncAt?.toISOString() ?? null,
      permissionMissing: connection.lastError === "permission",
      lastError:
        connection.lastError === "permission" ? null : connection.lastError,
    };
  },
);

/**
 * True when there is something to show: a Strava or Garmin connection, or uploaded workouts.
 * Otherwise the pages show "Connect" instead of an empty calendar.
 */
export const hasTrainingData = cache(
  async (user: CurrentUser): Promise<boolean> => {
    const [strava, garmin] = await Promise.all([
      getStravaStatus(user.id),
      getGarminStatus(user.id),
    ]);
    if (strava.connected || garmin.connected) return true;
    return hasActivities(user);
  },
);

/** Activities when there is training data, otherwise null (the page shows "Connect"). */
export async function loadActivitiesIfConnected(
  user: CurrentUser,
  range?: { from: string; to: string },
): Promise<CalendarActivity[] | null> {
  if (!(await hasTrainingData(user))) return null;
  return loadActivities(user, range);
}

/** What Profile, Goals and Training need for best efforts and power (BE-1..7, ADR 0013). */
export type EffortData = {
  activities: EffortActivity[];
  rides: {
    id: string;
    startLocal: string;
    powerBests: Record<string, number> | null;
  }[];
};

/**
 * All activities with their elapsed time, Strava's own best efforts and power bests, duplicates hidden (CON-9).
 * Falls back to the calendar fields when the newer columns don't exist yet (database not updated).
 */
export async function loadEffortData(user: CurrentUser): Promise<EffortData> {
  try {
    const sourcesLoading = getSourcePreferences(user);
    const rows = await withRls(user.claims, (tx) =>
      tx
        .select({
          ...baseColumns,
          exactEfforts: activities.bestEfforts,
          powerBests: activities.powerBests,
        })
        .from(activities)
        .where(eq(activities.userId, user.id))
        .orderBy(asc(activities.startLocal)),
    );
    // A duplicate shown from Garmin keeps Strava's exact best efforts and power, when only Strava had them.
    const list = dedupeRows(rows, await sourcesLoading, (kept, others) => ({
      ...kept,
      exactEfforts:
        kept.exactEfforts ??
        others.find((o) => o.exactEfforts)?.exactEfforts ??
        null,
      powerBests:
        kept.powerBests ?? others.find((o) => o.powerBests)?.powerBests ?? null,
    }));
    return {
      activities: list.map((row) => ({
        id: row.id,
        name: row.name,
        sport: row.sport,
        startLocal: row.startLocal,
        movingSeconds: row.movingSeconds,
        elapsedSeconds: row.elapsedSeconds,
        distanceMeters: row.distanceMeters,
        indoor: row.indoor,
        exactEfforts: row.exactEfforts,
      })),
      rides: list
        .filter((row) => row.sport === "bike" && row.powerBests)
        .map((row) => ({
          id: row.id,
          startLocal: row.startLocal,
          powerBests: row.powerBests,
        })),
    };
  } catch (error) {
    console.error("[activities] effort data unavailable, using basics", error);
    const basic = await loadActivities(user);
    return {
      activities: basic.map((activity) => ({
        ...activity,
        elapsedSeconds: activity.movingSeconds,
      })),
      rides: [],
    };
  }
}
