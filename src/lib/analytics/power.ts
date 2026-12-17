/**
 * Bike power (BE-3): best average watts over fixed durations, from a ride's power stream. Pure functions.
 */

/** 1 min, 5 min, 20 min, 60 min. 20 minutes is the classic FTP test. */
export const POWER_DURATIONS = [60, 300, 1200, 3600] as const;

/** FTP is estimated as 95 % of the best 20-minute power. */
export const FTP_SHARE = 0.95;

/**
 * Best average watts for each duration. The stream is resampled to one value per second (each sample
 * holds until the next), so rides with gaps or irregular recording are handled.
 */
export function bestPowers(
  time: number[],
  watts: number[],
  durations: readonly number[] = POWER_DURATIONS,
): Record<string, number> {
  const result: Record<string, number> = {};
  if (time.length < 2 || time.length !== watts.length) return result;

  const total = Math.floor(time.at(-1) ?? 0);
  const perSecond = new Float64Array(total);
  for (let i = 0; i < time.length; i++) {
    const from = Math.floor(time[i]);
    const to = i + 1 < time.length ? Math.floor(time[i + 1]) : total;
    const value = Number.isFinite(watts[i]) ? Math.max(0, watts[i]) : 0;
    for (let t = from; t < to && t < total; t++) perSecond[t] = value;
  }

  // Prefix sums make every window an O(1) lookup.
  const prefix = new Float64Array(total + 1);
  for (let t = 0; t < total; t++) prefix[t + 1] = prefix[t] + perSecond[t];

  for (const duration of durations) {
    if (duration > total) continue;
    let best = 0;
    for (let start = 0; start + duration <= total; start++) {
      const sum = prefix[start + duration] - prefix[start];
      if (sum > best) best = sum;
    }
    result[String(duration)] = Math.round(best / duration);
  }
  return result;
}

export type PowerBest = {
  duration: number;
  watts: number;
  /** "YYYY-MM-DD"; a value entered by hand may have none. */
  date: string | null;
  /** From a ride (`activityId` is the ride) or entered by hand (BE-8). */
  source: "ride" | "manual";
  activityId?: string;
  /** For a value entered by hand: the best from rides, when there is one. */
  rideWatts?: number;
};

/** A value entered by hand (BE-8). */
export type ManualPower = {
  duration: number;
  watts: number;
  date: string | null;
};

export function isPowerDuration(duration: number): boolean {
  return (POWER_DURATIONS as readonly number[]).includes(duration);
}

/** The user's own values win over the rides' best, like the running times (BE-7, BE-8). */
export function mergePowerBests(
  rides: PowerBest[],
  manual: ManualPower[],
): PowerBest[] {
  const result: PowerBest[] = [];
  for (const duration of POWER_DURATIONS) {
    const ride = rides.find((entry) => entry.duration === duration);
    const own = manual.find((entry) => entry.duration === duration);
    if (own) {
      result.push({
        duration,
        watts: own.watts,
        date: own.date,
        source: "manual",
        rideWatts: ride?.watts,
      });
    } else if (ride) {
      result.push(ride);
    }
  }
  return result;
}

/** The best value per duration across rides (BE-3). */
export function bestPowerAcross(
  rides: {
    id: string;
    startLocal: string;
    powerBests?: Record<string, number> | null;
  }[],
): PowerBest[] {
  const result: PowerBest[] = [];
  for (const duration of POWER_DURATIONS) {
    let best: PowerBest | undefined;
    for (const ride of rides) {
      const watts = ride.powerBests?.[String(duration)];
      if (watts && (!best || watts > best.watts)) {
        best = {
          duration,
          watts,
          source: "ride",
          activityId: ride.id,
          date: ride.startLocal.slice(0, 10),
        };
      }
    }
    if (best) result.push(best);
  }
  return result;
}
