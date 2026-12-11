import type { Sport } from "./sports";

/**
 * Duplicate detection (CON-9, ADR 0014): the same workout can arrive from Strava, Garmin and uploaded files.
 * Everything is stored as it arrives, and duplicates are hidden when the data is read, so nothing is lost
 * and the rules can change later. Pure, unit tested.
 */

/** Two starts this close can be the same workout. */
export const START_TOLERANCE_MS = 5 * 60 * 1000;
/** Durations and distances may differ this much (devices and services round and trim differently). */
const SHARE_TOLERANCE = 0.15;
const SECONDS_TOLERANCE = 180;
const METERS_TOLERANCE = 300;
/** Below this, a distance counts as missing (strength, or a workout typed in without one). */
const MIN_DISTANCE_M = 100;

export type DedupeFields = {
  /** The app id (see `activityRef`): tells where the activity came from. */
  id: string;
  sport: Sport;
  /** UTC start in milliseconds. */
  startMs: number;
  movingSeconds: number;
  elapsedSeconds: number;
  distanceMeters: number;
};

/**
 * Which copy is shown, highest first: Garmin's own data, then Garmin's export, files, Strava, Strava's
 * export and last a workout typed in by hand.
 */
export function sourceRank(id: string): number {
  if (id.startsWith("garmin:")) return 6;
  if (id.startsWith("upload:garmin:")) return 5;
  if (id.startsWith("upload:file:")) return 4;
  if (/^\d+$/.test(id)) return 3;
  if (id.startsWith("upload:strava:")) return 2;
  return 1;
}

function close(a: number, b: number, share: number, absolute: number) {
  return Math.abs(a - b) <= Math.max(Math.max(a, b) * share, absolute);
}

function duration(activity: DedupeFields): number {
  return Math.max(activity.elapsedSeconds, activity.movingSeconds);
}

/** True when two activities are the same workout. */
export function isSameWorkout(a: DedupeFields, b: DedupeFields): boolean {
  if (Math.abs(a.startMs - b.startMs) > START_TOLERANCE_MS) return false;
  // Services name some workouts differently ("Workout" vs strength): "other" matches any sport.
  if (a.sport !== b.sport && a.sport !== "other" && b.sport !== "other") {
    return false;
  }
  if (!close(duration(a), duration(b), SHARE_TOLERANCE, SECONDS_TOLERANCE)) {
    return false;
  }
  const bothDistances =
    a.distanceMeters >= MIN_DISTANCE_M && b.distanceMeters >= MIN_DISTANCE_M;
  return (
    !bothDistances ||
    close(a.distanceMeters, b.distanceMeters, SHARE_TOLERANCE, METERS_TOLERANCE)
  );
}

/**
 * Keeps one activity per workout: the one from the best source (`sourceRank`). `merge` can fill in what
 * the kept copy lacks from the others, e.g. Strava's exact best efforts.
 * The result is in order of start time.
 */
export function dedupeActivities<T extends DedupeFields>(
  list: T[],
  merge: (kept: T, others: T[]) => T = (kept) => kept,
): T[] {
  const sorted = [...list].sort((a, b) => a.startMs - b.startMs);
  const groups: T[][] = [];
  for (const activity of sorted) {
    let target: T[] | undefined;
    // Groups are in order of their first start, so stop once they're too far back.
    for (let index = groups.length - 1; index >= 0; index--) {
      const group = groups[index];
      if (activity.startMs - group[0].startMs > START_TOLERANCE_MS * 2) break;
      if (group.some((member) => isSameWorkout(member, activity))) {
        target = group;
        break;
      }
    }
    if (target) target.push(activity);
    else groups.push([activity]);
  }
  return groups.map((group) => {
    if (group.length === 1) return group[0];
    const kept = group.reduce((best, activity) =>
      sourceRank(activity.id) > sourceRank(best.id) ? activity : best,
    );
    return merge(
      kept,
      group.filter((activity) => activity !== kept),
    );
  });
}
