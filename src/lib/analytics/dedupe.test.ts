import { describe, expect, it } from "vitest";
import { type DedupeFields, dedupeActivities, isSameWorkout } from "./dedupe";

const start = Date.parse("2026-11-02T06:15:00Z");

function activity(overrides: Partial<DedupeFields>): DedupeFields {
  return {
    id: "1",
    sport: "run",
    startMs: start,
    movingSeconds: 3000,
    elapsedSeconds: 3100,
    distanceMeters: 10_000,
    ...overrides,
  };
}

describe("duplicate detection", () => {
  it("matches the same run from Strava and Garmin", () => {
    const strava = activity({ id: "111" });
    const garmin = activity({
      id: "garmin:222",
      startMs: start + 20_000,
      elapsedSeconds: 3090,
      distanceMeters: 10_040,
    });
    expect(isSameWorkout(strava, garmin)).toBe(true);
  });

  it("keeps workouts that differ in start, sport, time or distance", () => {
    const run = activity({});
    expect(isSameWorkout(run, activity({ startMs: start + 10 * 60_000 }))).toBe(
      false,
    );
    expect(isSameWorkout(run, activity({ sport: "bike" }))).toBe(false);
    expect(
      isSameWorkout(
        run,
        activity({ movingSeconds: 1200, elapsedSeconds: 1200 }),
      ),
    ).toBe(false);
    expect(isSameWorkout(run, activity({ distanceMeters: 5000 }))).toBe(false);
  });

  it("lets 'other' and a missing distance match", () => {
    const strength = activity({ sport: "strength", distanceMeters: 0 });
    expect(
      isSameWorkout(strength, activity({ sport: "other", distanceMeters: 0 })),
    ).toBe(true);
    expect(isSameWorkout(activity({}), activity({ distanceMeters: 0 }))).toBe(
      true,
    );
  });

  it("shows Garmin's copy and keeps the rest", () => {
    const list = [
      activity({ id: "111" }),
      activity({ id: "upload:strava:111", startMs: start + 1000 }),
      activity({ id: "garmin:222", startMs: start + 2000 }),
      activity({ id: "333", startMs: start + 86_400_000 }),
    ];
    const result = dedupeActivities(list);
    expect(result.map((item) => item.id)).toEqual(["garmin:222", "333"]);
  });

  it("can fill in what the kept copy lacks", () => {
    type WithEfforts = DedupeFields & { efforts: number[] | null };
    const list: WithEfforts[] = [
      { ...activity({ id: "111" }), efforts: [1200] },
      { ...activity({ id: "garmin:222" }), efforts: null },
    ];
    const [kept] = dedupeActivities(list, (best, others) => ({
      ...best,
      efforts: best.efforts ?? others.find((o) => o.efforts)?.efforts ?? null,
    }));
    expect(kept).toMatchObject({ id: "garmin:222", efforts: [1200] });
  });
});
