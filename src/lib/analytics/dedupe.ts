import type { Sport } from "./sports";

/**
 * Duplicate detection (CON-9, ADR 0014): the same workout can arrive from Strava, Garmin and uploaded files.
 * Everything is stored as it arrives, and duplicates are hidden when the data is read, so nothing is lost
 * and the rules can change later. Pure, unit tested.
 */

/** Two starts this close can be the same workout. */
export const START_TOLERANCE_MS = 5 * 60 * 1000;
/** A workout without a duration (typed in without one) still lasts this long when checking overlap. */
const MIN_DURATION_MS = 60 * 1000;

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

/** The longest time the workout took: some services count pauses, others don't. */
function durationMs(activity: DedupeFields): number {
  return Math.max(
    MIN_DURATION_MS,
    Math.max(activity.elapsedSeconds, activity.movingSeconds) * 1000,
  );
}

/**
 * True when two activities are the same workout (owner feedback 2026-12-17: the start is the strongest sign).
 * The same workout when:
 * - they start at most 5 minutes apart,
 * - the sport is the same ("other" matches any sport: services name some workouts differently), and
 * - they overlap in time: one didn't end before the other started.
 * Durations and distances are not compared: pauses and GPS make them differ between services (a paused watch
 * made Strava's copy 24 minutes longer), and nobody does two workouts of one sport at the same time.
 */
export function isSameWorkout(a: DedupeFields, b: DedupeFields): boolean {
  if (Math.abs(a.startMs - b.startMs) > START_TOLERANCE_MS) return false;
  if (a.sport !== b.sport && a.sport !== "other" && b.sport !== "other") {
    return false;
  }
  const [first, second] = a.startMs <= b.startMs ? [a, b] : [b, a];
  return second.startMs < first.startMs + durationMs(first);
}

/**
 * The better source wins; from the same source (e.g. a trainer app and a watch both uploaded to Strava), the
 * copy with the longer distance: the other one often has none.
 */
function isBetterCopy(a: DedupeFields, b: DedupeFields): boolean {
  const rank = sourceRank(a.id) - sourceRank(b.id);
  if (rank !== 0) return rank > 0;
  return a.distanceMeters > b.distanceMeters;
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
      isBetterCopy(activity, best) ? activity : best,
    );
    return merge(
      kept,
      group.filter((activity) => activity !== kept),
    );
  });
}
