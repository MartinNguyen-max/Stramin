import { bestPowers, POWER_DURATIONS } from "@/lib/analytics/power";
import type { Sport } from "@/lib/analytics/sports";
import { localInZone } from "@/lib/local-time";
import { cleanNumbers, type ImportedActivity } from "./types";

/**
 * GPX and TCX files (CON-10). Read with the browser's DOMParser. Distance is worked out from the track here,
 * so only the summary is sent to the server: no GPS points (privacy policy).
 */

/** "running", "Biking", "VirtualRide", "9" … → a sport. Unknown → other. */
export function sportFromText(text: string): Sport {
  const value = text.toLowerCase();
  if (/run|jog|walk.*run/.test(value)) return "run";
  if (/bik|cycl|ride/.test(value) && !/e-?bike/.test(value)) return "bike";
  if (/swim/.test(value)) return "swim";
  if (/strength|weight/.test(value)) return "strength";
  return "other";
}

function isIndoorText(text: string): boolean {
  return /treadmill|indoor|virtual|trainer/i.test(text);
}

/** Meters between two points (haversine). */
function distance(a: [number, number], b: [number, number]): number {
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad;
  const dLon = (b[1] - a[1]) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** Children by local name, so namespaces (gpx:, ns3:) don't matter. */
function all(root: Document | Element, name: string): Element[] {
  return Array.from(root.getElementsByTagNameNS("*", name));
}

function text(root: Document | Element, name: string): string {
  return all(root, name)[0]?.textContent?.trim() ?? "";
}

function summary(
  start: Date,
  timeZone: string,
  fields: Omit<
    ImportedActivity,
    "source" | "sourceId" | "startTime" | "startLocal" | "powerBests"
  >,
  powerBests: Record<string, number> | null = null,
): ImportedActivity {
  return cleanNumbers({
    ...fields,
    source: "file",
    sourceId: `${start.toISOString().slice(0, 19)}-${fields.sport}`,
    startTime: start.toISOString(),
    startLocal: localInZone(start, timeZone),
    powerBests,
  });
}

/** Best power per duration (BE-3) from a ride's trackpoints with watts, or null. */
function tcxPowerBests(
  activity: Element,
  start: Date,
): Record<string, number> | null {
  const time: number[] = [];
  const watts: number[] = [];
  for (const point of all(activity, "Trackpoint")) {
    const at = Date.parse(text(point, "Time"));
    if (!Number.isFinite(at)) continue;
    time.push((at - start.getTime()) / 1000);
    watts.push(Number(text(point, "Watts")) || 0);
  }
  if (!watts.some((value) => value > 0)) return null;
  const bests = bestPowers(time, watts, POWER_DURATIONS);
  return Object.keys(bests).length > 0 ? bests : null;
}

/** Below this speed between two points the athlete counts as standing still. */
const MOVING_SPEED = 0.5;
/** A gap this long between points is a pause, not movement. */
const MAX_GAP_S = 60;

export function parseGpx(xml: string, timeZone: string): ImportedActivity[] {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (all(doc, "gpx").length === 0) throw new Error("Not a GPX file");
  const result: ImportedActivity[] = [];
  for (const track of all(doc, "trk")) {
    const points = all(track, "trkpt")
      .map((point) => ({
        at: Date.parse(text(point, "time")),
        lat: Number(point.getAttribute("lat")),
        lon: Number(point.getAttribute("lon")),
      }))
      .filter((point) => Number.isFinite(point.at));
    if (points.length < 2) continue;
    let meters = 0;
    let moving = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const step = Number.isFinite(a.lat + a.lon + b.lat + b.lon)
        ? distance([a.lat, a.lon], [b.lat, b.lon])
        : 0;
      const seconds = (b.at - a.at) / 1000;
      meters += step;
      if (
        seconds > 0 &&
        seconds <= MAX_GAP_S &&
        step / seconds >= MOVING_SPEED
      ) {
        moving += seconds;
      }
    }
    const type = text(track, "type");
    const name = text(track, "name");
    const start = new Date(points[0].at);
    const elapsed = (points[points.length - 1].at - points[0].at) / 1000;
    result.push(
      summary(start, timeZone, {
        name,
        sport: sportFromText(`${type} ${name}`),
        sportType: type || "GPX",
        indoor: isIndoorText(type),
        movingSeconds: moving || elapsed,
        elapsedSeconds: elapsed,
        distanceM: meters,
        elevationM: null,
        avgWatts: null,
        weightedAvgWatts: null,
      }),
    );
  }
  return result;
}

export function parseTcx(xml: string, timeZone: string): ImportedActivity[] {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (all(doc, "TrainingCenterDatabase").length === 0) {
    throw new Error("Not a TCX file");
  }
  const result: ImportedActivity[] = [];
  for (const activity of all(doc, "Activity")) {
    const laps = all(activity, "Lap");
    const first = laps[0]?.getAttribute("StartTime") ?? text(activity, "Id");
    const start = new Date(Date.parse(first));
    if (Number.isNaN(start.getTime())) continue;
    const times = all(activity, "Time")
      .map((node) => Date.parse(node.textContent ?? ""))
      .filter(Number.isFinite);
    const timer = laps.reduce(
      (sum, lap) => sum + (Number(text(lap, "TotalTimeSeconds")) || 0),
      0,
    );
    const meters = laps.reduce(
      (sum, lap) =>
        sum +
        (Number(
          Array.from(lap.children).find((c) => c.localName === "DistanceMeters")
            ?.textContent,
        ) || 0),
      0,
    );
    const watts = all(activity, "Watts")
      .map((node) => Number(node.textContent))
      .filter((value) => Number.isFinite(value));
    const elapsed =
      times.length > 1 ? (Math.max(...times) - start.getTime()) / 1000 : timer;
    const sportAttr = activity.getAttribute("Sport") ?? "Other";
    const name = text(activity, "Notes");
    const sport = sportFromText(`${sportAttr} ${name}`);
    result.push(
      summary(
        start,
        timeZone,
        {
          name,
          sport,
          sportType: sportAttr,
          indoor: isIndoorText(name),
          movingSeconds: timer || elapsed,
          elapsedSeconds: Math.max(elapsed, timer),
          distanceM: meters,
          elevationM: null,
          avgWatts:
            watts.length > 0
              ? watts.reduce((sum, value) => sum + value, 0) / watts.length
              : null,
          weightedAvgWatts: null,
        },
        sport === "bike" && watts.length > 0
          ? tcxPowerBests(activity, start)
          : null,
      ),
    );
  }
  return result;
}
