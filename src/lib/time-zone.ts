/**
 * Time zone helpers (SET-7). No server-only imports, so client components can use them too.
 * The zone in use: the one chosen in Settings, else the device's own (the `stramin-tz` cookie), else UTC.
 */

/** The device's time zone, written by the browser (TimeZoneSync) and read on the server. */
export const TIME_ZONE_COOKIE = "stramin-tz";

/** Used when nothing is known yet: a first visit, before the browser has written its zone. */
export const FALLBACK_TIME_ZONE = "UTC";

/** True for a time zone the runtime knows, such as "Europe/Copenhagen". */
export function isValidTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || value.length === 0 || value.length > 64) {
    return false;
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** The zone to use: the chosen one, else the device's, else UTC. Anything invalid is skipped. */
export function resolveTimeZone(
  chosen: string | null | undefined,
  device: string | null | undefined,
): string {
  if (isValidTimeZone(chosen)) return chosen;
  if (isValidTimeZone(device)) return device;
  return FALLBACK_TIME_ZONE;
}

/** The browser's own time zone. Browser only. */
export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** Every time zone the browser knows, for the Settings dropdown, with `include` added if it's missing. */
export function timeZoneOptions(include: string[] = []): string[] {
  const zones = new Set(Intl.supportedValuesOf("timeZone"));
  for (const zone of include) {
    if (isValidTimeZone(zone)) zones.add(zone);
  }
  return [...zones].sort();
}
