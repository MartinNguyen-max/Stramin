import { Decoder, Stream } from "@garmin/fitsdk";
import { bestPowers, POWER_DURATIONS } from "@/lib/analytics/power";
import { sportFromFit } from "@/lib/analytics/sports";
import { localFromOffset, localInZone } from "@/lib/local-time";
import { cleanNumbers, type ImportedActivity } from "./types";

/**
 * A FIT file (the original file from a Garmin or other device, CON-10), read with Garmin's FIT SDK.
 * One activity per session: a multisport file gives one per leg (transitions are skipped).
 */

/** Seconds between 1970-01-01 and the FIT epoch (1989-12-31). */
const FIT_EPOCH_S = 631065600;

function seconds(value: unknown): number | null {
  if (value instanceof Date) return value.getTime() / 1000;
  if (typeof value === "number") return value + FIT_EPOCH_S;
  return null;
}

type Session = {
  startTime?: unknown;
  sport?: unknown;
  subSport?: unknown;
  totalElapsedTime?: number;
  totalTimerTime?: number;
  totalMovingTime?: number;
  totalDistance?: number;
  totalAscent?: number;
  avgPower?: number;
  normalizedPower?: number;
};

type Record_ = { timestamp?: unknown; power?: number };

export function parseFit(
  buffer: ArrayBuffer,
  timeZone: string,
): ImportedActivity[] {
  const decoder = new Decoder(Stream.fromArrayBuffer(buffer));
  if (!decoder.isFIT()) throw new Error("Not a FIT file");
  const { messages } = decoder.read({ mergeHeartRates: false });
  const sessions = (messages.sessionMesgs ?? []) as Session[];
  const records = (messages.recordMesgs ?? []) as Record_[];
  const activity = messages.activityMesgs?.[0] as
    | { timestamp?: unknown; localTimestamp?: unknown }
    | undefined;

  // The device's offset from UTC, when the file has it.
  const utc = seconds(activity?.timestamp);
  const local = seconds(activity?.localTimestamp);
  const offset = utc != null && local != null ? local - utc : null;

  const result: ImportedActivity[] = [];
  for (const session of sessions) {
    const start = seconds(session.startTime);
    const sportName = String(session.sport ?? "generic");
    const subSport = String(session.subSport ?? "");
    if (start == null || sportName === "transition") continue;
    const { sport, indoor } = sportFromFit(sportName, subSport);
    const elapsed = session.totalElapsedTime ?? session.totalTimerTime ?? 0;
    const end = start + elapsed;

    // Best power per duration from this session's power data (BE-3). Some apps (e.g. MOWL) record power every
    // second but leave the session's average out, so the records decide.
    let powerBests: Record<string, number> | null = null;
    let recordAverage: number | null = null;
    if (sport === "bike") {
      const time: number[] = [];
      const watts: number[] = [];
      for (const record of records) {
        const at = seconds(record.timestamp);
        if (at == null || at < start || at > end) continue;
        time.push(at - start);
        watts.push(record.power ?? 0);
      }
      if (watts.some((value) => value > 0)) {
        const bests = bestPowers(time, watts, POWER_DURATIONS);
        if (Object.keys(bests).length > 0) powerBests = bests;
        recordAverage =
          watts.reduce((sum, value) => sum + value, 0) / watts.length;
      }
    }

    const startDate = new Date(start * 1000);
    result.push(
      cleanNumbers({
        source: "file",
        sourceId: `${startDate.toISOString().slice(0, 19)}-${sport}`,
        name: "",
        sport,
        sportType:
          subSport && subSport !== "generic"
            ? `${sportName} ${subSport}`
            : sportName,
        indoor,
        startTime: startDate.toISOString(),
        startLocal:
          offset != null
            ? localFromOffset(start, offset)
            : localInZone(startDate, timeZone),
        movingSeconds:
          session.totalMovingTime ?? session.totalTimerTime ?? elapsed,
        elapsedSeconds: elapsed,
        distanceM: session.totalDistance ?? 0,
        elevationM: session.totalAscent ?? null,
        avgWatts: session.avgPower ?? recordAverage,
        weightedAvgWatts: session.normalizedPower ?? null,
        powerBests,
      }),
    );
  }
  return result;
}
