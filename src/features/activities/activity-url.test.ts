import { describe, expect, it } from "vitest";
import { activityLink, activityRef } from "./activity-url";

describe("activity links", () => {
  it("keeps Strava ids plain and prefixes the rest", () => {
    expect(activityRef("strava", "123")).toBe("123");
    expect(activityRef("garmin", "456")).toBe("garmin:456");
    expect(activityRef("upload", "strava:789")).toBe("upload:strava:789");
  });

  it("links Strava and Garmin activities, wherever they came from", () => {
    expect(activityLink("123")?.url).toBe(
      "https://www.strava.com/activities/123",
    );
    expect(activityLink("garmin:456")).toEqual({
      site: "garmin",
      url: "https://connect.garmin.com/modern/activity/456",
    });
    expect(activityLink("upload:strava:789")?.site).toBe("strava");
    expect(activityLink("upload:garmin:1")?.site).toBe("garmin");
  });

  it("has no link for files, hand-typed workouts and demo data", () => {
    expect(activityLink("upload:file:2026-11-02T07:15:00Z-run")).toBeNull();
    expect(activityLink("upload:manual:abc")).toBeNull();
    expect(activityLink("demo-1")).toBeNull();
  });
});
