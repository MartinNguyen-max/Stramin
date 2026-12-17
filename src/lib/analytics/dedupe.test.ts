import { describe, expect, it } from "vitest";
import {
  type DedupeFields,
  dedupeActivities,
  isSameWorkout,
  sourceRank,
} from "./dedupe";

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

  it("matches a copy whose time counts a pause (owner's run, 2026-12-12)", () => {
    const strava = activity({
      id: "upload:strava:21320829705",
      startMs: start,
      movingSeconds: 4538,
      elapsedSeconds: 5978,
      distanceMeters: 16_890.9,
    });
    const garmin = activity({
      id: "garmin:25373711942",
      startMs: start,
      movingSeconds: 4516,
      elapsedSeconds: 4538,
      distanceMeters: 16_890.9,
    });
    expect(isSameWorkout(strava, garmin)).toBe(true);
    expect(dedupeActivities([strava, garmin]).map((a) => a.id)).toEqual([
      "garmin:25373711942",
    ]);
  });

  it("matches the same start even when time and distance differ", () => {
    const run = activity({});
    expect(
      isSameWorkout(
        run,
        activity({ movingSeconds: 1200, elapsedSeconds: 1200 }),
      ),
    ).toBe(true);
    expect(isSameWorkout(run, activity({ distanceMeters: 5000 }))).toBe(true);
    expect(
      isSameWorkout(run, activity({ startMs: start + 4 * 60_000 + 59_000 })),
    ).toBe(true);
  });

  it("keeps workouts that start apart, differ in sport or follow each other", () => {
    const run = activity({});
    expect(isSameWorkout(run, activity({ startMs: start + 6 * 60_000 }))).toBe(
      false,
    );
    expect(isSameWorkout(run, activity({ sport: "bike" }))).toBe(false);
    // A 2-minute warm-up saved on its own, then the run 3 minutes later.
    const warmUp = activity({ movingSeconds: 120, elapsedSeconds: 120 });
    expect(
      isSameWorkout(warmUp, activity({ startMs: start + 3 * 60_000 })),
    ).toBe(false);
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

  it("from the same source, shows the copy with a distance", () => {
    const list = [
      activity({ id: "upload:strava:1", sport: "bike", distanceMeters: 0 }),
      activity({
        id: "upload:strava:2",
        sport: "bike",
        startMs: start + 87_000,
        distanceMeters: 29_632,
      }),
    ];
    expect(dedupeActivities(list).map((item) => item.id)).toEqual([
      "upload:strava:2",
    ]);
  });

  it("follows the user's choice of data and name (SET-8)", () => {
    const list = [
      activity({
        id: "upload:strava:21320829705",
        name: "Løb om eftermiddagen",
        elapsedSeconds: 5978,
      }),
      activity({ id: "garmin:25373711942", name: "Aarhus Løb" }),
    ];
    // Default: Garmin's data, Strava's name.
    expect(dedupeActivities(list)).toEqual([
      { ...list[1], name: "Løb om eftermiddagen" },
    ]);
    // Strava's data and Garmin's name.
    expect(
      dedupeActivities(list, undefined, { data: "strava", names: "garmin" }),
    ).toEqual([{ ...list[0], name: "Aarhus Løb" }]);
    // Garmin for both.
    expect(
      dedupeActivities(list, undefined, { data: "garmin", names: "garmin" }),
    ).toEqual([list[1]]);
  });

  it("ranks sources by the user's choice, typed-in workouts last", () => {
    const ids = [
      "garmin:1",
      "upload:garmin:2",
      "upload:file:3",
      "4",
      "upload:strava:5",
      "upload:manual:6",
    ];
    const order = (prefer: "garmin" | "strava") =>
      [...ids].sort((a, b) => sourceRank(b, prefer) - sourceRank(a, prefer));
    expect(order("garmin")).toEqual(ids);
    expect(order("strava")).toEqual([
      "4",
      "upload:strava:5",
      "garmin:1",
      "upload:garmin:2",
      "upload:file:3",
      "upload:manual:6",
    ]);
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
