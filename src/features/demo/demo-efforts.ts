import type { Goal } from "@/features/goals/data";
import { totalTime } from "@/features/goals/triathlon";
import type { WeeklyGoal } from "@/features/goals/weekly";
import {
  type BestEffort,
  type EffortActivity,
  estimateBestEfforts,
  mergeBestEfforts,
} from "@/lib/analytics/best-efforts";
import { bestPowerAcross, type PowerBest } from "@/lib/analytics/power";
import { loadDemoActivities } from "./demo-activities";

/**
 * Demo best efforts: estimated from the demo history (with a few short pauses on runs), a "manual"
 * 5 km race like a real user would add, and power from the indoor rides.
 */
export async function demoBestEfforts(today: string): Promise<{
  efforts: BestEffort[];
  activities: EffortActivity[];
  power: PowerBest[];
}> {
  const activities: EffortActivity[] = (await loadDemoActivities(today)).map(
    (activity) => ({
      ...activity,
      elapsedSeconds: Math.round(activity.movingSeconds * 1.02),
    }),
  );
  const efforts = mergeBestEfforts(estimateBestEfforts(activities), [
    { sport: "run", distance: 5000, seconds: 20 * 60 + 41, date: "2026-05-17" },
  ]);

  // Indoor rides have power: a steady rider with an FTP of about 270 W.
  const rides = activities
    .filter((activity) => activity.sport === "bike" && activity.indoor)
    .map((activity, index) => {
      const form = 0.9 + ((index * 37) % 10) / 100;
      return {
        id: activity.id,
        startLocal: activity.startLocal,
        powerBests: {
          "60": Math.round(400 * form),
          "300": Math.round(330 * form),
          "1200": Math.round(285 * form),
          "3600": Math.round(255 * form),
        },
      };
    });
  return { efforts, activities, power: bestPowerAcross(rides) };
}

const HALF_SPLITS = {
  swim: 38 * 60,
  bike: 2 * 3600 + 40 * 60,
  run: 1 * 3600 + 45 * 60,
  transitions: 6 * 60,
};

/** Demo goals: one close, one bigger, one on the bike, and a half Ironman. */
export const DEMO_GOALS: Goal[] = [
  { id: "demo-goal-1", sport: "run", distance: 10_000, target: 42 * 60 },
  { id: "demo-goal-2", sport: "run", distance: 21_098, target: 95 * 60 },
  { id: "demo-goal-3", sport: "bike", distance: 40_000, target: 70 * 60 },
  {
    id: "demo-goal-4",
    sport: "triathlon",
    race: "half",
    target: totalTime(HALF_SPLITS),
    splits: HALF_SPLITS,
  },
];

/** The demo's weekly goal: hours and running set, swim as a time, bike left to the average week. */
export const DEMO_WEEKLY_GOAL: WeeklyGoal = {
  totalSeconds: 8 * 3600,
  sports: { run: { meters: 30_000 }, swim: { seconds: 90 * 60 } },
};
