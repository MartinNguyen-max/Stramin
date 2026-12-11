import { describe, expect, it } from "vitest";
import { fromGarminDetails, fromGarminSummary } from "./activities";

const start = Date.parse("2026-11-02T06:15:00Z") / 1000;

describe("Garmin pushes", () => {
  it("maps an activity summary", () => {
    const values = fromGarminSummary({
      summaryId: "5001968355",
      activityId: 5001968355,
      activityType: "TREADMILL_RUNNING",
      activityName: "Treadmill",
      startTimeInSeconds: start,
      startTimeOffsetInSeconds: 3600,
      durationInSeconds: 1800,
      distanceInMeters: 5000,
    });
    expect(values).toMatchObject({
      providerActivityId: "5001968355",
      sport: "run",
      isIndoor: true,
      startLocal: "2026-11-02T07:15:00Z",
      movingSeconds: 1800,
      distanceM: 5000,
    });
  });

  it("skips multisport parents but keeps their legs", () => {
    expect(
      fromGarminSummary({
        activityId: 1,
        activityType: "MULTI_SPORT",
        startTimeInSeconds: start,
        isParent: true,
      }),
    ).toBeNull();
    expect(
      fromGarminSummary({
        activityId: 2,
        activityType: "CYCLING",
        startTimeInSeconds: start,
      })?.sport,
    ).toBe("bike");
  });

  it("takes moving time and power from the details", () => {
    const samples = Array.from({ length: 1200 }, (_, i) => ({
      startTimeInSeconds: start + i,
      powerInWatts: 200,
      movingDurationInSeconds: i,
    }));
    const values = fromGarminDetails({
      summaryId: "77-detail",
      activityId: 77,
      summary: {
        activityType: "ROAD_BIKING",
        startTimeInSeconds: start,
        durationInSeconds: 1300,
        distanceInMeters: 10_000,
      },
      samples,
    });
    expect(values).toMatchObject({
      providerActivityId: "77",
      movingSeconds: 1199,
      avgWatts: 200,
      deviceWatts: true,
    });
    expect(values?.powerBests?.["60"]).toBe(200);
  });
});
