/**
 * Local start times for activities. Stramin stores a workout's local wall-clock time the way Strava gives it:
 * "2026-11-02T07:15:00Z" (the athlete's clock, written with a Z). Pure, no server-only imports.
 */

/** "2026-11-02T07:15:00Z" from a Date whose UTC fields hold the wall clock. */
function wallClock(date: Date): string {
  return `${date.toISOString().slice(0, 19)}Z`;
}

/** The local start from a UTC time plus an offset in seconds (Garmin's startTimeOffsetInSeconds). */
export function localFromOffset(
  utcSeconds: number,
  offsetSeconds: number,
): string {
  return wallClock(new Date((utcSeconds + offsetSeconds) * 1000));
}

/** The local start of a UTC instant in a time zone such as "Europe/Copenhagen". */
export function localInZone(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((entry) => entry.type === type)?.value ?? "00";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}:${part("second")}Z`;
}

/**
 * The UTC instant of a local wall-clock time ("2026-11-02T07:15" or with seconds) in a time zone.
 * Used for workouts typed in by hand. Two passes handle the offset changing around the clock change.
 */
export function utcFromLocal(local: string, timeZone: string): Date {
  const wall = new Date(
    `${local.length === 16 ? `${local}:00` : local.slice(0, 19)}Z`,
  );
  let guess = wall.getTime();
  for (let pass = 0; pass < 2; pass++) {
    const shown = new Date(localInZone(new Date(guess), timeZone)).getTime();
    guess += wall.getTime() - shown;
  }
  return new Date(guess);
}
