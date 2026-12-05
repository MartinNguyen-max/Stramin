import { describe, expect, it } from "vitest";
import { isValidTimeZone, resolveTimeZone, timeZoneOptions } from "./time-zone";

describe("isValidTimeZone", () => {
  it("accepts real zones", () => {
    expect(isValidTimeZone("Europe/Copenhagen")).toBe(true);
    expect(isValidTimeZone("UTC")).toBe(true);
  });

  it("rejects anything else", () => {
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
    expect(isValidTimeZone(null)).toBe(false);
    expect(isValidTimeZone(42)).toBe(false);
  });
});

describe("resolveTimeZone", () => {
  it("prefers the chosen zone", () => {
    expect(resolveTimeZone("America/New_York", "Europe/Copenhagen")).toBe(
      "America/New_York",
    );
  });

  it("uses the device's zone when none is chosen", () => {
    expect(resolveTimeZone(null, "Europe/Copenhagen")).toBe(
      "Europe/Copenhagen",
    );
  });

  it("skips invalid zones and falls back to UTC", () => {
    expect(resolveTimeZone("Nope/Nope", "Also/Wrong")).toBe("UTC");
    expect(resolveTimeZone(undefined, undefined)).toBe("UTC");
  });
});

describe("timeZoneOptions", () => {
  it("lists zones sorted, with a missing one added", () => {
    const zones = timeZoneOptions(["UTC"]);
    expect(zones).toContain("Europe/Copenhagen");
    expect(zones).toContain("UTC");
    expect([...zones].sort()).toEqual(zones);
  });
});
