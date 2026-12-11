/**
 * Where a workout can be opened (ACT-4), from its id in the app. No server-only imports, so client components
 * can use it too.
 *
 * Ids in the app: a Strava activity keeps its plain Strava id ("123"), a Garmin activity is "garmin:456",
 * and an uploaded one is "upload:<source>:<id>" (see `activityRef`).
 */

export type ActivitySite = "strava" | "garmin";

export type ActivityProvider = "strava" | "garmin" | "upload";

/** The app's id for a stored activity. Strava ids stay plain, so older links and pages keep working. */
export function activityRef(
  provider: ActivityProvider,
  providerActivityId: string,
): string {
  return provider === "strava"
    ? providerActivityId
    : `${provider}:${providerActivityId}`;
}

export function stravaActivityUrl(id: string): string {
  return `https://www.strava.com/activities/${id}`;
}

export function garminActivityUrl(id: string): string {
  return `https://connect.garmin.com/modern/activity/${id}`;
}

/** The page on Strava or Garmin Connect, or null (a file or a workout typed in by hand). */
export function activityLink(
  ref: string,
): { site: ActivitySite; url: string } | null {
  if (/^\d+$/.test(ref)) return { site: "strava", url: stravaActivityUrl(ref) };
  const [provider, first, second] = ref.split(":");
  const id = provider === "garmin" ? first : second;
  const site = provider === "garmin" ? "garmin" : first;
  if (!id || !/^\d+$/.test(id)) return null;
  if (provider !== "garmin" && provider !== "upload") return null;
  if (site === "strava") return { site, url: stravaActivityUrl(id) };
  if (site === "garmin") return { site, url: garminActivityUrl(id) };
  return null;
}
