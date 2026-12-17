import {
  BlobReader,
  configure,
  type FileEntry,
  TextWriter,
  Uint8ArrayWriter,
  ZipReader,
} from "@zip.js/zip.js";
import { parseFit } from "@/lib/import/fit";
import { parseGarminExport } from "@/lib/import/garmin-export";
import { parseStravaExport } from "@/lib/import/strava-export";
import type { ImportedActivity } from "@/lib/import/types";
import { parseGpx, parseTcx } from "@/lib/import/xml-activity";

/**
 * Reads uploaded files in the browser (CON-10): Strava's or Garmin's data export ZIP, or single workout files
 * (.fit, .gpx, .tcx, also gzipped). Only the parts needed are read, so a multi-GB export ZIP works.
 * Browser only.
 */

/** A ZIP of loose workout files is read up to this many files. */
const MAX_FILES_IN_ZIP = 3000;

export type ReadResult = {
  activities: ImportedActivity[];
  /** Files (or files inside a ZIP) that couldn't be read. */
  failed: string[];
};

configure({ useWebWorkers: false });

function extension(name: string): string {
  const lower = name.toLowerCase().replace(/\.gz$/, "");
  return lower.slice(lower.lastIndexOf(".") + 1);
}

function baseName(name: string): string {
  const file = name.split("/").pop() ?? name;
  return file.replace(/\.gz$/i, "").replace(/\.[^.]+$/, "");
}

async function gunzip(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * One workout file's bytes → its activities. The file name becomes the name when the file has none, unless
 * it's only a number (Strava's and Garmin's files are named by id): then the sport type is shown instead.
 */
async function readWorkoutFile(
  name: string,
  bytes: Uint8Array,
  timeZone: string,
): Promise<ImportedActivity[]> {
  const data = name.toLowerCase().endsWith(".gz") ? await gunzip(bytes) : bytes;
  const type = extension(name);
  const text = () => new TextDecoder().decode(data);
  let list: ImportedActivity[];
  if (type === "fit") {
    const buffer = data.buffer.slice(
      data.byteOffset,
      data.byteOffset + data.byteLength,
    ) as ArrayBuffer;
    list = parseFit(buffer, timeZone);
  } else if (type === "gpx") {
    list = parseGpx(text(), timeZone);
  } else if (type === "tcx") {
    list = parseTcx(text().trim(), timeZone);
  } else {
    throw new Error(`Unsupported file: ${name}`);
  }
  return list.map((activity) => ({
    ...activity,
    name: activity.name || (/^\d+$/.test(baseName(name)) ? "" : baseName(name)),
  }));
}

function isWorkoutFile(name: string): boolean {
  return ["fit", "gpx", "tcx"].includes(extension(name));
}

/**
 * activities.csv has only average watts. A ride with power gets its best power per duration (BE-3, FTP) from
 * its file in the ZIP. A file that can't be read just leaves the ride without a power curve.
 */
async function addPowerCurves(
  activities: ImportedActivity[],
  files: Map<string, string>,
  entries: FileEntry[],
  timeZone: string,
  onProgress: (label: string) => void,
): Promise<void> {
  const byName = new Map(
    entries.map((entry) => [entry.filename.toLowerCase(), entry]),
  );
  for (const activity of activities) {
    if (activity.sport !== "bike" || activity.avgWatts == null) continue;
    const name = files.get(activity.sourceId)?.toLowerCase();
    const entry = name ? byName.get(name) : undefined;
    if (!entry) continue;
    onProgress(entry.filename);
    try {
      const bytes = await entry.getData(new Uint8ArrayWriter());
      const read = await readWorkoutFile(entry.filename, bytes, timeZone);
      activity.powerBests =
        read.find((session) => session.powerBests)?.powerBests ?? null;
    } catch (error) {
      console.warn("[uploads] no power curve from", entry.filename, error);
    }
  }
}

async function readZip(
  file: File,
  timeZone: string,
  onProgress: (label: string) => void,
): Promise<ReadResult> {
  const reader = new ZipReader(new BlobReader(file));
  try {
    const entries = (await reader.getEntries()).filter(
      (entry): entry is FileEntry => !entry.directory,
    );
    const name = (entry: FileEntry) => entry.filename.toLowerCase();

    // Strava's export: one activities.csv at the top has everything we need.
    const stravaCsv = entries.find(
      (entry) =>
        name(entry) === "activities.csv" ||
        name(entry).endsWith("/activities.csv"),
    );
    if (stravaCsv) {
      onProgress(stravaCsv.filename);
      try {
        const csv = await stravaCsv.getData(new TextWriter());
        const { activities, skipped, files } = parseStravaExport(csv, timeZone);
        await addPowerCurves(activities, files, entries, timeZone, onProgress);
        return {
          activities,
          failed: skipped > 0 ? [`activities.csv (${skipped})`] : [],
        };
      } catch (error) {
        // Not readable (an unknown layout): the workout files in the ZIP still are.
        console.warn("[uploads] could not read activities.csv", error);
      }
    }

    // Garmin's export: one or more summarizedActivities.json files.
    const garminFiles = entries.filter((entry) =>
      /summarizedactivities\.json$/.test(name(entry)),
    );
    if (garminFiles.length > 0) {
      const result: ReadResult = { activities: [], failed: [] };
      for (const entry of garminFiles) {
        onProgress(entry.filename);
        try {
          const json = JSON.parse(await entry.getData(new TextWriter()));
          result.activities.push(
            ...parseGarminExport(json, timeZone).activities,
          );
        } catch {
          result.failed.push(entry.filename);
        }
      }
      return result;
    }

    // Any other ZIP: the workout files in it.
    const files = entries
      .filter((entry) => isWorkoutFile(entry.filename))
      .slice(0, MAX_FILES_IN_ZIP);
    const result: ReadResult = { activities: [], failed: [] };
    for (const entry of files) {
      onProgress(entry.filename);
      try {
        const bytes = await entry.getData(new Uint8ArrayWriter());
        result.activities.push(
          ...(await readWorkoutFile(entry.filename, bytes, timeZone)),
        );
      } catch {
        result.failed.push(entry.filename);
      }
    }
    if (files.length === 0) result.failed.push(file.name);
    return result;
  } finally {
    await reader.close();
  }
}

/** Reads every chosen file. A file that can't be read is listed, the rest still counts. */
export async function readFiles(
  files: File[],
  timeZone: string,
  onProgress: (label: string) => void,
): Promise<ReadResult> {
  const result: ReadResult = { activities: [], failed: [] };
  for (const file of files) {
    onProgress(file.name);
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith(".zip")) {
        const part = await readZip(file, timeZone, onProgress);
        result.activities.push(...part.activities);
        result.failed.push(...part.failed);
      } else if (lower.endsWith(".csv")) {
        result.activities.push(
          ...parseStravaExport(await file.text(), timeZone).activities,
        );
      } else if (lower.endsWith(".json")) {
        result.activities.push(
          ...parseGarminExport(JSON.parse(await file.text()), timeZone)
            .activities,
        );
      } else if (isWorkoutFile(lower)) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        result.activities.push(
          ...(await readWorkoutFile(file.name, bytes, timeZone)),
        );
      } else {
        result.failed.push(file.name);
      }
    } catch (error) {
      console.warn("[uploads] could not read", file.name, error);
      result.failed.push(file.name);
    }
  }
  // The same workout twice in one upload (e.g. a file chosen twice) is sent once.
  const seen = new Set<string>();
  result.activities = result.activities.filter((activity) => {
    const key = `${activity.source}:${activity.sourceId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return result;
}
