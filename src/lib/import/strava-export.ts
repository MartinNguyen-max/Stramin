import { isIndoorStrava, sportFromStrava } from "@/lib/analytics/sports";
import { localInZone } from "@/lib/local-time";
import { parseCsv } from "./csv";
import { cleanNumbers, type ImportedActivity } from "./types";

/**
 * Strava's data export (CON-10): `activities.csv` in the ZIP from strava.com → Settings → My Account →
 * Download or delete your account. The user's own file, so Strava's 7-day API cache rule doesn't apply.
 *
 * Columns used: "Activity ID", "Activity Date" (UTC, e.g. "Nov 2, 2026, 6:15:00 AM"), "Activity Name",
 * "Activity Type" ("Virtual Ride"), "Elapsed Time" and "Moving Time" (seconds), "Distance" (the first is km,
 * the second meters), "Elevation Gain", "Average Watts", "Weighted Average Power".
 */

const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

/** "Nov 2, 2026, 6:15:00 AM" (UTC) or "2026-11-02 06:15:00" → a Date, or null. */
export function parseStravaDate(value: string): Date | null {
  const text = value.replace(/[  ]/g, " ").trim();
  const english = text.match(
    /^([A-Za-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4}),? (\d{1,2}):(\d{2})(?::(\d{2}))? ?([AaPp][Mm])?$/,
  );
  if (english) {
    const [, mon, day, year, h, m, s, ampm] = english;
    const month = MONTHS.indexOf(mon.toLowerCase());
    if (month < 0) return null;
    let hour = Number(h);
    if (ampm) {
      const pm = ampm.toLowerCase() === "pm";
      if (hour === 12) hour = pm ? 12 : 0;
      else if (pm) hour += 12;
    }
    return new Date(
      Date.UTC(
        Number(year),
        month,
        Number(day),
        hour,
        Number(m),
        Number(s ?? 0),
      ),
    );
  }
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
  if (iso) {
    const [, year, month, day, h, m, s] = iso;
    return new Date(
      Date.UTC(+year, +month - 1, +day, Number(h), Number(m), Number(s)),
    );
  }
  return null;
}

/** "10.02", "10,02" or "1,234.5" → a number (NaN when empty). */
function number(value: string | undefined): number {
  if (!value?.trim()) return Number.NaN;
  const text = value.trim();
  const normalized =
    text.includes(",") && !text.includes(".")
      ? text.replace(",", ".")
      : text.replace(/,/g, "");
  return Number(normalized);
}

/** Reads activities.csv. Rows that can't be read are counted, not fatal. */
export function parseStravaExport(
  csv: string,
  timeZone: string,
): { activities: ImportedActivity[]; skipped: number } {
  const [header, ...rows] = parseCsv(csv);
  if (!header) return { activities: [], skipped: 0 };
  const names = header.map((name) => name.trim().toLowerCase());
  const first = (name: string) => names.indexOf(name);
  const last = (name: string) => names.lastIndexOf(name);
  const column = {
    id: first("activity id"),
    date: first("activity date"),
    name: first("activity name"),
    type: first("activity type"),
    elapsed: first("elapsed time"),
    moving: first("moving time"),
    distanceKm: first("distance"),
    distanceM: last("distance"),
    elevation: first("elevation gain"),
    watts: first("average watts"),
    weighted: first("weighted average power"),
    trainer: first("trainer"),
  };
  if (column.id < 0 || column.date < 0 || column.type < 0) {
    throw new Error("Not Strava's activities.csv");
  }

  const activities: ImportedActivity[] = [];
  let skipped = 0;
  for (const row of rows) {
    const cell = (index: number) => (index >= 0 ? row[index] : undefined);
    const id = cell(column.id)?.trim() ?? "";
    const start = parseStravaDate(cell(column.date) ?? "");
    const type = cell(column.type)?.trim() || "Workout";
    if (!/^\d+$/.test(id) || !start) {
      skipped++;
      continue;
    }
    const sportType = type.replace(/[\s-]+/g, "");
    // Two "Distance" columns: the second is meters. With only one, it's km.
    const meters =
      column.distanceM !== column.distanceKm
        ? number(cell(column.distanceM))
        : number(cell(column.distanceKm)) * 1000;
    const elapsed = number(cell(column.elapsed));
    const moving = number(cell(column.moving));
    const trainer = ["1", "true"].includes(
      (cell(column.trainer) ?? "").trim().toLowerCase(),
    );
    activities.push(
      cleanNumbers({
        source: "strava",
        sourceId: id,
        name: cell(column.name)?.trim() || type,
        sport: sportFromStrava(sportType),
        sportType: type,
        indoor: isIndoorStrava(sportType, trainer),
        startTime: start.toISOString(),
        startLocal: localInZone(start, timeZone),
        movingSeconds: Number.isFinite(moving) ? moving : elapsed,
        elapsedSeconds: Number.isFinite(elapsed) ? elapsed : moving,
        distanceM: Number.isFinite(meters) ? meters : 0,
        elevationM: number(cell(column.elevation)),
        avgWatts: number(cell(column.watts)),
        weightedAvgWatts: number(cell(column.weighted)),
        powerBests: null,
      }),
    );
  }
  return { activities, skipped };
}
