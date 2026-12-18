import { describe, expect, test } from "vitest";
import type { BestEffort } from "@/lib/analytics/best-efforts";
import {
  maxZone,
  personalPaces,
  stepCadence,
  stepPace,
  stepPower,
  stepSeconds,
  workoutAveragePower,
  workoutSeconds,
} from "./plan";
import { WORKOUTS } from "./workouts";

const efforts: BestEffort[] = [
  {
    sport: "run",
    distance: 5000,
    seconds: 19 * 60 + 57,
    date: null,
    source: "manual",
  },
  {
    sport: "swim",
    distance: 1000,
    seconds: 1200,
    date: null,
    source: "manual",
  },
];

describe("personalPaces", () => {
  test("running paces from the best VDOT, swim pace from the 1 km", () => {
    const paces = personalPaces(efforts);
    expect(paces.runBasis?.level).toBeCloseTo(50, 0);
    expect(paces.swimPer100).toBe(120);
  });

  test("nothing without best efforts", () => {
    const paces = personalPaces([]);
    expect(paces.run).toBeNull();
    expect(paces.swimPer100).toBeNull();
  });
});

describe("steps", () => {
  const paces = personalPaces(efforts);

  test("12 × 400 m at repetition pace for VDOT 50: about 1:28 per 400 m", () => {
    const seconds = stepSeconds(
      "run",
      { meters: 400 },
      { pace: "repetition" },
      paces,
    );
    expect(seconds).toBeGreaterThan(86);
    expect(seconds).toBeLessThan(91);
  });

  test("swim zones add to the base pace", () => {
    expect(stepPace("swim", { zone: 4 }, paces)).toBe(123);
    expect(stepPace("swim", { zone: 2 }, paces)).toBe(135);
  });

  test("bike steps have no pace", () => {
    expect(stepPace("bike", { zone: 2 }, paces)).toBeNull();
  });
});

describe("workouts", () => {
  test("every workout has a sensible duration and its zone", () => {
    const paces = personalPaces([]);
    for (const workout of WORKOUTS) {
      const seconds = workoutSeconds(workout, paces);
      expect(seconds, workout.id).toBeGreaterThan(15 * 60);
      expect(seconds, workout.id).toBeLessThan(3 * 3600);
    }
    const intervals = WORKOUTS.find((w) => w.id === "intervals-400");
    expect(intervals && maxZone(intervals)).toBe(5);
  });

  test("ids are unique", () => {
    const ids = WORKOUTS.map((w) => w.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("blocks and distance (owner feedback T1, T3)", () => {
  test("repeats are expanded into blocks, without a rest after the last one", async () => {
    const { workoutSegments } = await import("./plan");
    const intervals = WORKOUTS.find((w) => w.id === "intervals-400");
    if (!intervals) throw new Error("missing workout");
    const segments = workoutSegments(intervals, personalPaces(efforts));
    // Warm-up, 12 × 400 m, 11 recoveries, cool-down.
    expect(segments).toHaveLength(1 + 12 + 11 + 1);
    expect(segments[1].zone).toBe(5);
    expect(segments[2].zone).toBe(1);
  });

  test("distance: exact for distance steps, from the pace for time steps", async () => {
    const { workoutMeters } = await import("./plan");
    const longRun = WORKOUTS.find((w) => w.id === "long-run");
    const ride = WORKOUTS.find((w) => w.id === "bike-endurance");
    if (!longRun || !ride) throw new Error("missing workout");
    expect(workoutMeters(longRun, personalPaces(efforts))).toBe(16_000);
    expect(workoutMeters(ride, personalPaces(efforts))).toBeNull();
    const easy = WORKOUTS.find((w) => w.id === "easy-run");
    if (!easy) throw new Error("missing workout");
    // 45 min at an easy pace of about 5:20/km is roughly 8–9 km.
    const meters = workoutMeters(easy, personalPaces(efforts)) ?? 0;
    expect(meters).toBeGreaterThan(7500);
    expect(meters).toBeLessThan(9500);
  });
});

describe("bike power targets", () => {
  const power = [
    {
      duration: 1200,
      watts: 280,
      source: "ride" as const,
      activityId: "1",
      date: "2026-10-01",
    },
  ];

  test("the whole workout's average power is weighted by time", () => {
    const paces = personalPaces(efforts, power);
    // 15 min at 65 % and 3 × 12 min at 100 %: (15·65 + 36·100) / 51 ≈ 89.7 % of 266 W.
    const workout = {
      id: "test",
      sport: "bike" as const,
      effort: "hard" as const,
      text: "templates.vo2" as const,
      steps: [
        {
          type: "warmup" as const,
          amount: { seconds: 900 },
          target: { zone: 2 as const },
        },
        {
          type: "repeat" as const,
          reps: 3,
          work: { amount: { seconds: 720 }, target: { zone: 4 as const } },
        },
      ],
    };
    expect(workoutAveragePower(workout, paces)).toEqual({
      percent: 90,
      watts: 239,
    });
    expect(workoutAveragePower(workout, personalPaces(efforts))).toEqual({
      percent: 90,
      watts: null,
    });
    expect(workoutAveragePower({ ...workout, sport: "run" }, paces)).toBeNull();
  });

  test("FTP is 95 % of the best 20 minutes", () => {
    const paces = personalPaces(efforts, power);
    expect(paces.ftp).toBe(266);
    expect(paces.ftpBasis).toEqual({ watts: 280 });
    expect(personalPaces(efforts).ftp).toBeNull();
  });

  test("a zone gives one % of FTP, and watts with an FTP", () => {
    const paces = personalPaces(efforts, power);
    expect(stepPower("bike", { zone: 2 }, paces)).toEqual({
      percent: 65,
      watts: 175,
    });
    expect(stepPower("bike", { zone: 1 }, paces)).toEqual({
      percent: 50,
      watts: 135,
    });
    expect(stepPower("bike", { zone: 4 }, personalPaces(efforts))).toEqual({
      percent: 100,
      watts: null,
    });
    expect(stepPower("run", { pace: "easy" }, paces)).toBeNull();
  });
});

describe("bike cadence (owner feedback 2026-12-18)", () => {
  test("a zone's usual cadence, or the step's own", () => {
    expect(stepCadence("bike", { zone: 2 })).toEqual([85, 95]);
    expect(stepCadence("bike", { zone: 5 })).toEqual([95, 105]);
    expect(stepCadence("bike", { zone: 3 }, [60, 70])).toEqual([60, 70]);
    expect(stepCadence("run", { zone: 3 })).toBeNull();
  });

  test("the cadence workouts go low and high", () => {
    const low = WORKOUTS.find((w) => w.id === "bike-low-cadence");
    const high = WORKOUTS.find((w) => w.id === "bike-high-cadence");
    const work = (id: typeof low) =>
      id?.steps.find((step) => step.type === "repeat");
    const lowWork = work(low);
    const highWork = work(high);
    expect(lowWork?.type === "repeat" && lowWork.work.cadence).toEqual([
      60, 70,
    ]);
    expect(highWork?.type === "repeat" && highWork.work.cadence).toEqual([
      110, 120,
    ]);
  });
});
