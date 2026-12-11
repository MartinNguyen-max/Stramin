import { describe, expect, it } from "vitest";
import { localFromOffset, localInZone, utcFromLocal } from "./local-time";

describe("local start times", () => {
  it("adds Garmin's offset to the UTC start", () => {
    // 2026-11-02 06:15 UTC, one hour ahead on the device.
    expect(localFromOffset(1793600100, 3600)).toBe("2026-11-02T07:15:00Z");
  });

  it("shows a UTC instant in a time zone, summer and winter", () => {
    expect(
      localInZone(new Date("2026-07-01T05:00:00Z"), "Europe/Copenhagen"),
    ).toBe("2026-07-01T07:00:00Z");
    expect(
      localInZone(new Date("2026-12-01T05:00:00Z"), "Europe/Copenhagen"),
    ).toBe("2026-12-01T06:00:00Z");
  });

  it("finds the UTC instant of a wall-clock time", () => {
    expect(
      utcFromLocal("2026-07-01T07:00", "Europe/Copenhagen").toISOString(),
    ).toBe("2026-07-01T05:00:00.000Z");
    expect(utcFromLocal("2026-12-01T06:00:30", "UTC").toISOString()).toBe(
      "2026-12-01T06:00:30.000Z",
    );
  });
});
