import { isIndoorStrava, sportFromStrava } from "@/lib/analytics/sports";
import { localInZone } from "@/lib/local-time";
import { parseCsv } from "./csv";
import { cleanNumbers, type ImportedActivity } from "./types";

/**
 * Strava's data export (CON-10): `activities.csv` in the ZIP from strava.com → Settings → My Account →
 * Download or delete your account. The user's own file, so Strava's 7-day API cache rule doesn't apply.
 *
 * Strava writes the file in the account's language: English ("Activity ID", "Nov 2, 2026, 6:15:00 AM",
 * "Virtual Ride") or e.g. Danish ("Aktivitets-id", "2. nov. 2026, 06.15.00", "Virtuel cykeltur"). The dates
 * are UTC in every language, and the columns are always in the same order. So: English and Danish headers
 * by name, any other language by position.
 *
 * Columns used: id, date, name, type, "Elapsed Time" and "Moving Time" (seconds), "Distance" (the first is
 * km, the second meters), "Elevation Gain", "Average Watts", "Weighted Average Power", and "Tag" (English
 * words like "riding|virtual" in every language, used when the type isn't known), and "Filename" (the workout's
 * file in the ZIP, e.g. "activities/123.fit.gz": rides with power are read from it for their power curve).
 */

/** Month names by their first three letters: English, Danish/Norwegian, Swedish, German, Dutch… */
const MONTHS: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  mär: 2,
  mrz: 2,
  apr: 3,
  may: 4,
  maj: 4,
  mai: 4,
  mei: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  okt: 9,
  nov: 10,
  dec: 11,
  dez: 11,
};

function utc(
  year: string,
  month: number,
  day: string,
  hour: number,
  minute: string,
  second: string | undefined,
): Date | null {
  if (month < 0 || month > 11) return null;
  const date = new Date(
    Date.UTC(
      Number(year),
      month,
      Number(day),
      hour,
      Number(minute),
      Number(second ?? 0),
    ),
  );
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Strava's "Activity Date" (UTC) → a Date, or null. English "Nov 2, 2026, 6:15:00 AM", Danish
 * "2. nov. 2026, 06.15.00", numeric "02.11.2026 06:15:00" or "2026-11-02 06:15:00".
 */
export function parseStravaDate(value: string): Date | null {
  const text = value.replace(/[\u00a0\u202f]/g, " ").trim();
  const monthOf = (name: string) =>
    MONTHS[name.slice(0, 3).toLowerCase()] ?? -1;

  const english = text.match(
    /^(\p{L}{3,})\.? (\d{1,2}),? (\d{4}),? (\d{1,2})[:.](\d{2})(?:[:.](\d{2}))? ?([AaPp][Mm])?$/u,
  );
  if (english) {
    const [, mon, day, year, h, m, s, ampm] = english;
    let hour = Number(h);
    if (ampm) {
      const pm = ampm.toLowerCase() === "pm";
      if (hour === 12) hour = pm ? 12 : 0;
      else if (pm) hour += 12;
    }
    return utc(year, monthOf(mon), day, hour, m, s);
  }
  const dayFirst = text.match(
    /^(\d{1,2})\.? (\p{L}{3,})\.? (\d{4}),? (\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?$/u,
  );
  if (dayFirst) {
    const [, day, mon, year, h, m, s] = dayFirst;
    return utc(year, monthOf(mon), day, Number(h), m, s);
  }
  const numeric = text.match(
    /^(\d{1,2})[./-](\d{1,2})[./-](\d{4}),? (\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?$/,
  );
  if (numeric) {
    const [, day, month, year, h, m, s] = numeric;
    return utc(year, Number(month) - 1, day, Number(h), m, s);
  }
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
  if (iso) {
    const [, year, month, day, h, m, s] = iso;
    return utc(year, Number(month) - 1, day, Number(h), m, s);
  }
  return null;
}

/** Strava's Danish activity types → its English ones (the English export's names). */
const DANISH_TYPES: Record<string, string> = {
  løb: "Run",
  trailløb: "Trail Run",
  "virtuelt løb": "Virtual Run",
  cykeltur: "Ride",
  "virtuel cykeltur": "Virtual Ride",
  gravelcykeltur: "Gravel Ride",
  mountainbiketur: "Mountain Bike Ride",
  elcykeltur: "E-Bike Ride",
  "e-mountainbiketur": "E-Mountain Bike Ride",
  svømning: "Swim",
  styrketræning: "Weight Training",
  træning: "Workout",
  gåtur: "Walk",
  vandring: "Hike",
  roning: "Rowing",
  fodbold: "Soccer",
  trappemaskine: "Stair-Stepper",
  crosstræner: "Elliptical",
};

/** The English type, from the Danish name or, for other languages, from the tags ("riding|virtual"). */
function englishType(type: string, tags: string): string {
  const danish = DANISH_TYPES[type.toLowerCase()];
  if (danish) return danish;
  if (sportFromStrava(type.replace(/[\s-]+/g, "")) !== "other") return type;
  const tag = new Set(tags.toLowerCase().split("|"));
  const virtual = tag.has("virtual") ? "Virtual " : "";
  if (tag.has("running")) return `${virtual}Run`;
  if (tag.has("riding")) return `${virtual}Ride`;
  return type;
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

/** Header names in English and Danish. Lower case. */
const HEADERS = {
  id: ["activity id", "aktivitets-id"],
  date: ["activity date", "aktivitetsdato"],
  name: ["activity name", "aktivitetsnavn"],
  type: ["activity type", "aktivitetstype"],
  elapsed: ["elapsed time", "varighed"],
  moving: ["moving time", "tid i bevægelse"],
  distance: ["distance"],
  elevation: ["elevation gain", "samlet stigning"],
  watts: ["average watts", "gennemsnitlig watt"],
  weighted: ["weighted average power", "vægtet gennemsnitseffekt"],
  trainer: ["trainer"],
  tag: ["tag", "activity tag"],
  file: ["filename", "filnavn"],
};

/** Where Strava puts each column, in every language. */
const POSITIONS = {
  id: 0,
  date: 1,
  name: 2,
  type: 3,
  elapsed: 5,
  moving: 16,
  distanceKm: 6,
  distanceM: 17,
  elevation: 20,
  watts: 33,
  weighted: 46,
  file: 12,
  trainer: -1,
  tag: -1,
};

type Columns = typeof POSITIONS;

function columnsByName(names: string[]): Columns | null {
  const first = (aliases: string[]) =>
    Math.max(...aliases.map((alias) => names.indexOf(alias)));
  const last = (aliases: string[]) =>
    Math.max(...aliases.map((alias) => names.lastIndexOf(alias)));
  const columns = {
    id: first(HEADERS.id),
    date: first(HEADERS.date),
    name: first(HEADERS.name),
    type: first(HEADERS.type),
    elapsed: first(HEADERS.elapsed),
    moving: first(HEADERS.moving),
    distanceKm: first(HEADERS.distance),
    distanceM: last(HEADERS.distance),
    elevation: first(HEADERS.elevation),
    watts: first(HEADERS.watts),
    weighted: first(HEADERS.weighted),
    trainer: first(HEADERS.trainer),
    tag: first(HEADERS.tag),
    file: first(HEADERS.file),
  };
  return columns.id < 0 || columns.date < 0 || columns.type < 0
    ? null
    : columns;
}

/** A header in another language: Strava's column order, if the first row looks like Strava's. */
function columnsByPosition(names: string[], row: string[] | undefined) {
  if (names.length <= POSITIONS.weighted || !row) return null;
  const looksRight =
    /^\d+$/.test(row[POSITIONS.id]?.trim() ?? "") &&
    parseStravaDate(row[POSITIONS.date] ?? "") !== null;
  return looksRight ? { ...POSITIONS, tag: names.lastIndexOf("tag") } : null;
}

/**
 * Reads activities.csv. Rows that can't be read are counted, not fatal. `files`: each activity's file in the ZIP
 * by Strava id, when it has one.
 */
export function parseStravaExport(
  csv: string,
  timeZone: string,
): {
  activities: ImportedActivity[];
  skipped: number;
  files: Map<string, string>;
} {
  const files = new Map<string, string>();
  const [header, ...rows] = parseCsv(csv);
  if (!header) return { activities: [], skipped: 0, files };
  const names = header.map((name) => name.trim().toLowerCase());
  const column = columnsByName(names) ?? columnsByPosition(names, rows[0]);
  if (!column) throw new Error("Not Strava's activities.csv");

  const activities: ImportedActivity[] = [];
  let skipped = 0;
  for (const row of rows) {
    const cell = (index: number) => (index >= 0 ? row[index] : undefined);
    const id = cell(column.id)?.trim() ?? "";
    const start = parseStravaDate(cell(column.date) ?? "");
    if (!/^\d+$/.test(id) || !start) {
      skipped++;
      continue;
    }
    const type = englishType(
      cell(column.type)?.trim() || "Workout",
      cell(column.tag) ?? "",
    );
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
    const file = cell(column.file)?.trim();
    if (file) files.set(id, file);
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
  return { activities, skipped, files };
}
