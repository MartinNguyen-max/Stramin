/** Strava's "Download or delete your account" page, where the archive is ordered (needs a login). */
export const STRAVA_EXPORT_URL =
  "https://www.strava.com/athlete/delete_your_account";

/** Garmin's data management page, where the data export is ordered (needs a login). */
export function garminExportUrl(locale: string): string {
  return `https://www.garmin.com/${locale === "da" ? "da-DK" : "en-US"}/account/datamanagement/`;
}
