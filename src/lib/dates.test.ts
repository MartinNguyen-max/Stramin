import { describe, expect, it } from "vitest";
import { today } from "./dates";

describe("today", () => {
  // 00:30 in Copenhagen on 5 Dec (winter, UTC+1) is still 4 Dec in UTC: the bug of 2026-12-05.
  const justAfterDanishMidnight = new Date("2026-12-04T23:30:00Z");

  it("uses the given time zone, not UTC", () => {
    expect(today("Europe/Copenhagen", justAfterDanishMidnight)).toBe(
      "2026-12-05",
    );
    expect(today("UTC", justAfterDanishMidnight)).toBe("2026-12-04");
  });

  it("follows summer time (UTC+2)", () => {
    expect(today("Europe/Copenhagen", new Date("2026-07-01T22:30:00Z"))).toBe(
      "2026-07-02",
    );
  });

  it("goes back a day west of UTC", () => {
    expect(today("America/New_York", new Date("2026-01-01T03:00:00Z"))).toBe(
      "2025-12-31",
    );
  });
});
