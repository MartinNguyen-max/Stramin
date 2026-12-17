import { describe, expect, it } from "vitest";
import { parseCsv } from "./csv";
import { parseGarminExport } from "./garmin-export";
import { parseStravaDate, parseStravaExport } from "./strava-export";
import { importedActivitySchema } from "./types";
import { parseGpx, parseTcx, sportFromText } from "./xml-activity";

const ZONE = "Europe/Copenhagen";

describe("parseCsv", () => {
  it("reads quoted fields with commas, quotes and line breaks", () => {
    const rows = parseCsv('a,b,c\r\n1,"x, ""y""\nz",3\n');
    expect(rows).toEqual([
      ["a", "b", "c"],
      ["1", 'x, "y"\nz', "3"],
    ]);
  });
});

describe("Strava export", () => {
  it("reads Strava's date format as UTC", () => {
    expect(parseStravaDate("Nov 2, 2026, 6:15:00 AM")?.toISOString()).toBe(
      "2026-11-02T06:15:00.000Z",
    );
    expect(parseStravaDate("Nov 2, 2026, 12:05:00 PM")?.toISOString()).toBe(
      "2026-11-02T12:05:00.000Z",
    );
    expect(parseStravaDate("2026-11-02 06:15:00")?.toISOString()).toBe(
      "2026-11-02T06:15:00.000Z",
    );
  });

  it("reads activities.csv with its two Distance columns", () => {
    const csv = [
      "Activity ID,Activity Date,Activity Name,Activity Type,Activity Description,Elapsed Time,Distance,Elapsed Time,Moving Time,Distance,Elevation Gain,Average Watts",
      '111,"Nov 2, 2026, 6:15:00 AM",Morning Run,Run,"Easy, nice",3100,"10.02",3100,3000,10023.4,45,',
      '222,"Nov 3, 2026, 5:00:00 PM",Zwift,Virtual Ride,,3600,"30.5",3600,3600,30500,200,215.5',
      "bad,,,,,,,,,,,",
    ].join("\n");
    const { activities, skipped } = parseStravaExport(csv, ZONE);
    expect(skipped).toBe(1);
    expect(activities).toHaveLength(2);
    expect(activities[0]).toMatchObject({
      source: "strava",
      sourceId: "111",
      sport: "run",
      startLocal: "2026-11-02T07:15:00Z",
      movingSeconds: 3000,
      elapsedSeconds: 3100,
      distanceM: 10023.4,
      elevationM: 45,
      avgWatts: null,
    });
    expect(activities[1]).toMatchObject({
      sport: "bike",
      indoor: true,
      avgWatts: 215.5,
    });
    for (const activity of activities) {
      expect(importedActivitySchema.safeParse(activity).success).toBe(true);
    }
  });

  it("reads Danish and numeric dates as UTC", () => {
    expect(parseStravaDate("16. dec. 2026, 17.05.34")?.toISOString()).toBe(
      "2026-12-16T17:05:34.000Z",
    );
    expect(parseStravaDate("2. maj 2026, 06.15.00")?.toISOString()).toBe(
      "2026-05-02T06:15:00.000Z",
    );
    expect(parseStravaDate("02.11.2026 06:15:00")?.toISOString()).toBe(
      "2026-11-02T06:15:00.000Z",
    );
    expect(parseStravaDate("32. foo 2026, 06.15.00")).toBeNull();
  });

  // Strava writes activities.csv in the account's language, always in the same column order.
  const DANISH_HEADER = [
    "Aktivitets-id",
    "Aktivitetsdato",
    "Aktivitetsnavn",
    "Aktivitetstype",
    "Beskrivelse af aktiviteten",
    "Varighed",
    "Distance",
    ...Array.from({ length: 8 }, (_, i) => `x${i}`),
    "Varighed",
    "Tid i bevægelse",
    "Distance",
    "Maks. hastighed",
    "Gennemsnitlig hastighed",
    "Samlet stigning",
    ...Array.from({ length: 12 }, (_, i) => `y${i}`),
    "Gennemsnitlig watt",
    ...Array.from({ length: 12 }, (_, i) => `z${i}`),
    "Vægtet gennemsnitseffekt",
    "Tag",
  ];
  function row(cells: Record<number, string>): string {
    return DANISH_HEADER.map((_, i) => cells[i] ?? "").join(",");
  }
  const danishRows = [
    row({
      0: "21369024430",
      1: '"16. dec. 2026, 17.05.34"',
      2: "Kick intervaller",
      3: "Løb",
      5: "4232",
      6: '"12,29"',
      15: "4232.0",
      16: "3610.0",
      17: "12296.5",
      20: "79.0",
      33: "360.0",
      46: "361.0",
      47: "running",
    }),
    row({
      0: "21335786810",
      1: '"13. dec. 2026, 17.43.30"',
      2: "MyWhoosh",
      3: "Virtuel cykeltur",
      5: "7225",
      16: "7225.0",
      17: "54487.1",
      47: "riding|virtual",
    }),
  ];

  it("reads a Danish activities.csv", () => {
    const csv = [DANISH_HEADER.join(","), ...danishRows].join("\n");
    const { activities, skipped } = parseStravaExport(csv, ZONE);
    expect(skipped).toBe(0);
    expect(activities[0]).toMatchObject({
      sourceId: "21369024430",
      name: "Kick intervaller",
      sport: "run",
      sportType: "Run",
      startTime: "2026-12-16T17:05:34.000Z",
      movingSeconds: 3610,
      elapsedSeconds: 4232,
      distanceM: 12296.5,
      elevationM: 79,
      avgWatts: 360,
      weightedAvgWatts: 361,
    });
    expect(activities[1]).toMatchObject({
      sport: "bike",
      sportType: "Virtual Ride",
      indoor: true,
      distanceM: 54487.1,
    });
  });

  it("reads another language by column position, and the type from the tags", () => {
    const header = DANISH_HEADER.map((_, i) => `Spalte ${i}`);
    header[header.length - 1] = "Tag";
    const csv = [
      header.join(","),
      ...danishRows.map((line) =>
        line.replace("Virtuel cykeltur", "Virtuelle Radfahrt"),
      ),
    ].join("\n");
    const { activities } = parseStravaExport(csv, ZONE);
    expect(activities).toHaveLength(2);
    expect(activities[0]).toMatchObject({ sport: "run", distanceM: 12296.5 });
    expect(activities[1]).toMatchObject({
      sport: "bike",
      sportType: "Virtual Ride",
      indoor: true,
    });
  });

  it("refuses a file that isn't activities.csv", () => {
    expect(() => parseStravaExport("a,b\n1,2", ZONE)).toThrow();
  });
});

describe("Garmin export", () => {
  it("reads summarizedActivities.json (ms and cm) and skips multisport parents", () => {
    const start = Date.parse("2026-11-02T06:15:00Z");
    const json = [
      {
        summarizedActivitiesExport: [
          {
            activityId: 999,
            name: "Copenhagen Running",
            activityType: "running",
            startTimeGmt: start,
            startTimeLocal: start + 3_600_000,
            duration: 3_050_000,
            elapsedDuration: 3_100_000,
            movingDuration: 3_000_000,
            distance: 1_002_340,
            elevationGain: 4500,
          },
          {
            activityId: 1000,
            activityType: "multi_sport",
            startTimeGmt: start,
            parent: true,
          },
        ],
      },
    ];
    const { activities } = parseGarminExport(json, ZONE);
    expect(activities).toHaveLength(1);
    expect(activities[0]).toMatchObject({
      source: "garmin",
      sourceId: "999",
      sport: "run",
      startLocal: "2026-11-02T07:15:00Z",
      movingSeconds: 3000,
      elapsedSeconds: 3100,
      distanceM: 10023.4,
      elevationM: 45,
    });
  });
});

describe("GPX and TCX", () => {
  it("names sports from free text", () => {
    expect(sportFromText("running")).toBe("run");
    expect(sportFromText("Biking")).toBe("bike");
    expect(sportFromText("open water swimming")).toBe("swim");
    expect(sportFromText("yoga")).toBe("other");
  });

  it("works out distance and time from a GPX track", () => {
    const gpx = `<?xml version="1.0"?>
      <gpx xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Lunch Run</name><type>running</type><trkseg>
        <trkpt lat="55.6761" lon="12.5683"><time>2026-11-02T11:00:00Z</time></trkpt>
        <trkpt lat="55.6770" lon="12.5683"><time>2026-11-02T11:00:30Z</time></trkpt>
        <trkpt lat="55.6779" lon="12.5683"><time>2026-11-02T11:01:00Z</time></trkpt>
      </trkseg></trk></gpx>`;
    const [activity] = parseGpx(gpx, ZONE);
    expect(activity).toMatchObject({
      name: "Lunch Run",
      sport: "run",
      elapsedSeconds: 60,
      movingSeconds: 60,
      startLocal: "2026-11-02T12:00:00Z",
    });
    expect(activity.distanceM).toBeGreaterThan(190);
    expect(activity.distanceM).toBeLessThan(210);
  });

  it("reads laps from a TCX file", () => {
    const tcx = `<?xml version="1.0"?>
      <TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
        <Activities><Activity Sport="Biking"><Id>2026-11-02T16:00:00Z</Id>
          <Lap StartTime="2026-11-02T16:00:00Z"><TotalTimeSeconds>1800</TotalTimeSeconds><DistanceMeters>15000</DistanceMeters></Lap>
          <Lap StartTime="2026-11-02T16:30:00Z"><TotalTimeSeconds>1800</TotalTimeSeconds><DistanceMeters>16000</DistanceMeters></Lap>
        </Activity></Activities>
      </TrainingCenterDatabase>`;
    const [activity] = parseTcx(tcx, ZONE);
    expect(activity).toMatchObject({
      sport: "bike",
      movingSeconds: 3600,
      distanceM: 31000,
      startTime: "2026-11-02T16:00:00.000Z",
    });
  });

  it("reads a ride's power curve from TCX trackpoints", () => {
    // 90 seconds: 30 s at 100 W, 60 s at 300 W.
    const points = Array.from({ length: 91 }, (_, i) => {
      const time = new Date(Date.UTC(2026, 10, 2, 16, 0, i)).toISOString();
      const watts = i < 30 ? 100 : 300;
      return `<Trackpoint><Time>${time}</Time><Extensions><TPX><Watts>${watts}</Watts></TPX></Extensions></Trackpoint>`;
    }).join("");
    const tcx = `<?xml version="1.0"?>
      <TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
        <Activities><Activity Sport="Biking"><Id>2026-11-02T16:00:00Z</Id>
          <Lap StartTime="2026-11-02T16:00:00Z"><TotalTimeSeconds>90</TotalTimeSeconds><Track>${points}</Track></Lap>
        </Activity></Activities>
      </TrainingCenterDatabase>`;
    const [activity] = parseTcx(tcx, ZONE);
    expect(activity.powerBests).toEqual({ "60": 300 });
  });
});
