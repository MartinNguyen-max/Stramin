/** User preference options (SET-1..3). Kept free of database imports, so client components can use them. */
export const UNITS = ["metric", "imperial"] as const;
export const WEEK_STARTS = ["monday", "sunday"] as const;
export const LOCALES = ["en", "da"] as const;
/** Where a workout came from, when the same one comes from both (SET-8): which copy's data and name show. */
export const SOURCES = ["garmin", "strava"] as const;

export type Units = (typeof UNITS)[number];
export type WeekStart = (typeof WEEK_STARTS)[number];
export type Source = (typeof SOURCES)[number];
