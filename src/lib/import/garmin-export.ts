import { isIndoorGarmin, sportFromGarmin } from "@/lib/analytics/sports";
import { localFromOffset, localInZone } from "@/lib/local-time";
import { cleanNumbers, type ImportedActivity } from "./types";

/**
 * Garmin's data export (CON-10): `DI_CONNECT/DI-Connect-Fitness/*_summarizedActivities.json` in the ZIP
 * from Garmin's "Export your data". Times are in milliseconds, distance and elevation in centimeters.
 */

type GarminExportActivity = {
  activityId?: number | string;
  name?: string;
  activityType?: string | { typeKey?: string };
  startTimeGmt?: number;
  startTimeLocal?: number;
  duration?: number;
  elapsedDuration?: number;
  movingDuration?: number;
  distance?: number;
  elevationGain?: number;
  avgPower?: number;
  normPower?: number;
  parent?: boolean;
};

function typeKey(value: GarminExportActivity["activityType"]): string {
  if (typeof value === "string") return value;
  return value?.typeKey ?? "other";
}

function list(json: unknown): GarminExportActivity[] {
  // The file is [{ "summarizedActivitiesExport": [...] }]; accept the inner list too.
  const outer = Array.isArray(json) ? json : [json];
  return outer.flatMap((entry) => {
    if (entry && typeof entry === "object") {
      const inner = (entry as Record<string, unknown>)
        .summarizedActivitiesExport;
      if (Array.isArray(inner)) return inner as GarminExportActivity[];
      if ("activityId" in entry) return [entry as GarminExportActivity];
    }
    return [];
  });
}

export function parseGarminExport(
  json: unknown,
  timeZone: string,
): { activities: ImportedActivity[]; skipped: number } {
  const activities: ImportedActivity[] = [];
  let skipped = 0;
  for (const item of list(json)) {
    const id = String(item.activityId ?? "");
    const type = typeKey(item.activityType);
    const start = Number(item.startTimeGmt);
    if (!/^\d+$/.test(id) || !Number.isFinite(start)) {
      skipped++;
      continue;
    }
    // A multisport parent holds the legs, which come as their own activities.
    if (item.parent || type.toLowerCase() === "multi_sport") continue;
    const startDate = new Date(start);
    const local = Number(item.startTimeLocal);
    const elapsed = (item.elapsedDuration ?? item.duration ?? 0) / 1000;
    const timer = (item.duration ?? item.elapsedDuration ?? 0) / 1000;
    // Moving time when it looks right, else the timer time (older exports lack or garble it).
    const movingRaw = (item.movingDuration ?? 0) / 1000;
    const moving = movingRaw >= timer * 0.3 ? movingRaw : timer;
    activities.push(
      cleanNumbers({
        source: "garmin",
        sourceId: id,
        name: item.name?.trim() || type,
        sport: sportFromGarmin(type),
        sportType: type,
        indoor: isIndoorGarmin(type),
        startTime: startDate.toISOString(),
        startLocal: Number.isFinite(local)
          ? localFromOffset(start / 1000, (local - start) / 1000)
          : localInZone(startDate, timeZone),
        movingSeconds: moving,
        elapsedSeconds: elapsed,
        distanceM: (item.distance ?? 0) / 100,
        elevationM:
          item.elevationGain != null ? item.elevationGain / 100 : null,
        avgWatts: item.avgPower ?? null,
        weightedAvgWatts: item.normPower ?? null,
        powerBests: null,
      }),
    );
  }
  return { activities, skipped };
}
