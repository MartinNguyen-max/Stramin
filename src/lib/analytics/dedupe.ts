import type { Source } from "../preferences";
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
  /** Shown from the source the user prefers for names (SET-8). */
  name?: string;
};

/** The user's choices for a workout that came from both (SET-8). */
export type SourcePreferences = { data: Source; names: Source };

export const DEFAULT_SOURCES: SourcePreferences = {
  data: "garmin",
  names: "strava",
};

/** Garmin or Strava (API or their export), or null for other files and typed-in workouts. */
export function sourceOf(id: string): Source | null {
  if (id.startsWith("garmin:") || id.startsWith("upload:garmin:")) {
    return "garmin";
  }
  if (/^\d+$/.test(id) || id.startsWith("upload:strava:")) return "strava";
  return null;
}

/**
 * Which copy's data is shown, highest first (SET-8). Preferring Garmin: Garmin's own data, Garmin's export,
 * files, Strava, Strava's export. Preferring Strava: Strava, Strava's export, Garmin, Garmin's export, files.
 * A workout typed in by hand is always last.
 */
export function sourceRank(id: string, prefer: Source = "garmin"): number {
  const source = sourceOf(id);
  const exported = id.startsWith("upload:");
  if (source === prefer) return exported ? 5 : 6;
  if (id.startsWith("upload:file:")) return prefer === "garmin" ? 4 : 2;
  if (source !== null) {
    const base = prefer === "garmin" ? 3 : 4;
    return exported ? base - 1 : base;
  }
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
function isBetterCopy(
  a: DedupeFields,
  b: DedupeFields,
  prefer: Source,
): boolean {
  const rank = sourceRank(a.id, prefer) - sourceRank(b.id, prefer);
  if (rank !== 0) return rank > 0;
  return a.distanceMeters > b.distanceMeters;
}

/**
 * Keeps one activity per workout: the one from the best source (`sourceRank`, the user's choice). `merge` can
 * fill in what the kept copy lacks from the others, e.g. Strava's exact best efforts. The name comes from the
 * source the user prefers for names.
 * The result is in order of start time.
 */
export function dedupeActivities<T extends DedupeFields>(
  list: T[],
  merge: (kept: T, others: T[]) => T = (kept) => kept,
  sources: SourcePreferences = DEFAULT_SOURCES,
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
      isBetterCopy(activity, best, sources.data) ? activity : best,
    );
    const merged = merge(
      kept,
      group.filter((activity) => activity !== kept),
    );
    // The name from the source the user prefers for names, when that copy has one (SET-8).
    const named = group.find(
      (activity) => sourceOf(activity.id) === sources.names && activity.name,
    );
    return named && sourceOf(kept.id) !== sources.names
      ? { ...merged, name: named.name }
      : merged;
  });
}
