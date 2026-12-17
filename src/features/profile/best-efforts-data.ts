import { and, eq } from "drizzle-orm";
import { hasTrainingData, loadEffortData } from "@/features/activities/data";
import type { CurrentUser } from "@/features/auth/current-user";
import {
  type BestEffort,
  type EffortActivity,
  type EffortSport,
  estimateBestEfforts,
  type ManualEffort,
  mergeBestEfforts,
} from "@/lib/analytics/best-efforts";
import {
  bestPowerAcross,
  type ManualPower,
  mergePowerBests,
  type PowerBest,
} from "@/lib/analytics/power";
import { withRls } from "@/lib/db/rls";
import { personalBests, personalPowerBests } from "@/lib/db/schema";

export type BestEffortsResult = {
  efforts: BestEffort[];
  /** All activities (volume checks, progress), or null when there is no training data. */
  activities: EffortActivity[] | null;
  /** False when the manual values can't be read (the table doesn't exist yet). */
  manualAvailable: boolean;
  /** Best bike power per duration (BE-3), from rides with a power meter, and the user's own values (BE-8). */
  power: PowerBest[];
  /** False when the own power values can't be read (the table doesn't exist yet). */
  manualPowerAvailable: boolean;
};

/**
 * The user's best efforts: Strava's own best efforts and estimates from their history, plus their own
 * values, which win (BE-6, BE-7, ADR 0011, ADR 0013). Also the best bike power. Used by Profile, Goals
 * and Training.
 */
export async function loadBestEfforts(
  user: CurrentUser,
): Promise<BestEffortsResult> {
  // The own values load while the connections are checked (performance, 2026-11-12).
  const [data, manual, manualPower] = await Promise.all([
    hasTrainingData(user).then((has) => (has ? loadEffortData(user) : null)),
    listManualEfforts(user).catch((error) => {
      console.error("[best efforts] manual values unavailable", error);
      return null;
    }),
    listManualPower(user).catch((error) => {
      console.error("[best efforts] own power unavailable", error);
      return null;
    }),
  ]);
  return {
    efforts: mergeBestEfforts(
      data ? estimateBestEfforts(data.activities) : [],
      manual ?? [],
    ),
    activities: data?.activities ?? null,
    manualAvailable: manual !== null,
    power: mergePowerBests(
      data ? bestPowerAcross(data.rides) : [],
      manualPower ?? [],
    ),
    manualPowerAvailable: manualPower !== null,
  };
}

export async function listManualPower(
  user: CurrentUser,
): Promise<ManualPower[]> {
  const rows = await withRls(user.claims, (tx) =>
    tx
      .select()
      .from(personalPowerBests)
      .where(eq(personalPowerBests.userId, user.id)),
  );
  return rows.map((row) => ({
    duration: row.durationS,
    watts: row.watts,
    date: row.achievedOn,
  }));
}

export async function saveManualPower(
  user: CurrentUser,
  power: ManualPower,
): Promise<void> {
  const values = {
    watts: Math.round(power.watts),
    achievedOn: power.date,
    updatedAt: new Date(),
  };
  await withRls(user.claims, (tx) =>
    tx
      .insert(personalPowerBests)
      .values({ userId: user.id, durationS: power.duration, ...values })
      .onConflictDoUpdate({
        target: [personalPowerBests.userId, personalPowerBests.durationS],
        set: values,
      }),
  );
}

export async function deleteManualPower(
  user: CurrentUser,
  duration: number,
): Promise<void> {
  await withRls(user.claims, (tx) =>
    tx
      .delete(personalPowerBests)
      .where(
        and(
          eq(personalPowerBests.userId, user.id),
          eq(personalPowerBests.durationS, duration),
        ),
      ),
  );
}

export async function listManualEfforts(
  user: CurrentUser,
): Promise<ManualEffort[]> {
  const rows = await withRls(user.claims, (tx) =>
    tx.select().from(personalBests).where(eq(personalBests.userId, user.id)),
  );
  return rows.map((row) => ({
    sport: row.sport,
    distance: row.distanceM,
    seconds: row.seconds,
    date: row.achievedOn,
  }));
}

export async function saveManualEffort(
  user: CurrentUser,
  effort: ManualEffort,
): Promise<void> {
  const values = {
    seconds: Math.round(effort.seconds),
    achievedOn: effort.date,
    updatedAt: new Date(),
  };
  await withRls(user.claims, (tx) =>
    tx
      .insert(personalBests)
      .values({
        userId: user.id,
        sport: effort.sport,
        distanceM: effort.distance,
        ...values,
      })
      .onConflictDoUpdate({
        target: [
          personalBests.userId,
          personalBests.sport,
          personalBests.distanceM,
        ],
        set: values,
      }),
  );
}

export async function deleteManualEffort(
  user: CurrentUser,
  sport: EffortSport,
  distance: number,
): Promise<void> {
  await withRls(user.claims, (tx) =>
    tx
      .delete(personalBests)
      .where(
        and(
          eq(personalBests.userId, user.id),
          eq(personalBests.sport, sport),
          eq(personalBests.distanceM, distance),
        ),
      ),
  );
}
