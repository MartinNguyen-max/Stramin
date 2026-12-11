import { bestPowers } from "@/lib/analytics/power";
import { isIndoorGarmin, sportFromGarmin } from "@/lib/analytics/sports";
import { localFromOffset } from "@/lib/local-time";

/**
 * Garmin's activity pushes (CON-7, ADR 0014), mapped to our activity row. Pure, unit tested.
 * GPS positions in the details are never read or stored (privacy policy).
 */

export type GarminSummary = {
  userId?: string;
  summaryId?: string;
  activityId?: number | string;
  activityName?: string;
  activityType?: string;
  startTimeInSeconds?: number;
  startTimeOffsetInSeconds?: number;
  durationInSeconds?: number;
  distanceInMeters?: number;
  totalElevationGainInMeters?: number;
  isParent?: boolean;
  manual?: boolean;
};

export type GarminSample = {
  startTimeInSeconds?: number;
  powerInWatts?: number;
  timerDurationInSeconds?: number;
  movingDurationInSeconds?: number;
};

/** An `activityDetails` push: the summary plus samples (about one per second). */
export type GarminDetails = {
  userId?: string;
  summaryId?: string;
  activityId?: number | string;
  summary?: GarminSummary;
  samples?: GarminSample[];
};

export type GarminActivityValues = {
  providerActivityId: string;
  name: string;
  sport: ReturnType<typeof sportFromGarmin>;
  sportType: string;
  isIndoor: boolean;
  startTime: Date;
  startLocal: string;
  movingSeconds: number;
  elapsedSeconds: number;
  distanceM: number;
  elevationM: number | null;
  avgWatts: number | null;
  deviceWatts: boolean;
  powerBests: Record<string, number> | null;
};

/** Garmin's activity id: the summary id without a "-detail" ending when there's no activityId. */
function activityIdOf(item: {
  activityId?: number | string;
  summaryId?: string;
}) {
  const id = item.activityId ?? item.summaryId?.replace(/-detail$/, "");
  return id == null ? null : String(id);
}

/**
 * The row values for a pushed activity, or null when it shouldn't be stored: a multisport parent
 * (its legs come as their own activities) or a push without a start time.
 */
export function fromGarminSummary(
  summary: GarminSummary,
  activityId = activityIdOf(summary),
): GarminActivityValues | null {
  const start = summary.startTimeInSeconds;
  if (!activityId || start == null || summary.isParent) return null;
  const type = summary.activityType ?? "OTHER";
  if (type.toUpperCase() === "MULTI_SPORT") return null;
  const duration = Math.round(summary.durationInSeconds ?? 0);
  return {
    providerActivityId: activityId,
    name:
      (summary.activityName ?? "").trim().slice(0, 200) ||
      type.charAt(0) + type.slice(1).toLowerCase().replace(/_/g, " "),
    sport: sportFromGarmin(type),
    sportType: type,
    isIndoor: isIndoorGarmin(type),
    startTime: new Date(start * 1000),
    startLocal: localFromOffset(start, summary.startTimeOffsetInSeconds ?? 0),
    movingSeconds: duration,
    elapsedSeconds: duration,
    distanceM: summary.distanceInMeters ?? 0,
    elevationM: summary.totalElevationGainInMeters ?? null,
    avgWatts: null,
    deviceWatts: false,
    powerBests: null,
  };
}

/** Like `fromGarminSummary`, with moving time and power from the samples. */
export function fromGarminDetails(
  details: GarminDetails,
): GarminActivityValues | null {
  if (!details.summary) return null;
  const values = fromGarminSummary(details.summary, activityIdOf(details));
  if (!values) return null;
  const samples = details.samples ?? [];
  const last = samples.at(-1);
  const moving = last?.movingDurationInSeconds ?? last?.timerDurationInSeconds;
  if (moving != null && moving > 0) {
    values.movingSeconds = Math.min(Math.round(moving), values.elapsedSeconds);
  }

  const start = details.summary.startTimeInSeconds ?? 0;
  const time: number[] = [];
  const watts: number[] = [];
  for (const sample of samples) {
    if (sample.powerInWatts == null || sample.startTimeInSeconds == null) {
      continue;
    }
    time.push(sample.startTimeInSeconds - start);
    watts.push(sample.powerInWatts);
  }
  if (watts.length > 60) {
    values.avgWatts =
      Math.round((watts.reduce((sum, w) => sum + w, 0) / watts.length) * 10) /
      10;
    values.deviceWatts = true;
    if (values.sport === "bike") {
      const bests = bestPowers(time, watts);
      if (Object.keys(bests).length > 0) values.powerBests = bests;
    }
  }
  return values;
}
