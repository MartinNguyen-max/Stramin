/** Stramin's sport categories (SPT-1). */
export const SPORTS = ["swim", "bike", "run", "strength", "other"] as const;
export type Sport = (typeof SPORTS)[number];

const STRAVA_SPORT_MAP: Record<string, Sport> = {
  Run: "run",
  TrailRun: "run",
  VirtualRun: "run",
  Ride: "bike",
  VirtualRide: "bike",
  GravelRide: "bike",
  MountainBikeRide: "bike",
  Swim: "swim",
  WeightTraining: "strength",
};

/** Maps a Strava `sport_type` to a Stramin sport (SPT-2). Unknown types, e-bikes and CrossFit → other. */
export function sportFromStrava(sportType: string): Sport {
  return STRAVA_SPORT_MAP[sportType] ?? "other";
}

/** Indoor = virtual activities or activities recorded on a trainer/treadmill (SPT-3). */
export function isIndoorStrava(sportType: string, trainer: boolean): boolean {
  return trainer || sportType.startsWith("Virtual");
}

const GARMIN_RUN = new Set([
  "RUNNING",
  "STREET_RUNNING",
  "TRACK_RUNNING",
  "TRAIL_RUNNING",
  "ULTRA_RUN",
  "OBSTACLE_RUN",
  "INDOOR_RUNNING",
  "TREADMILL_RUNNING",
  "VIRTUAL_RUN",
]);
const GARMIN_BIKE = new Set([
  "CYCLING",
  "ROAD_BIKING",
  "GRAVEL_CYCLING",
  "MOUNTAIN_BIKING",
  "CYCLOCROSS",
  "TRACK_CYCLING",
  "RECUMBENT_CYCLING",
  "ENDURO_MTB",
  "DOWNHILL_BIKING",
  "BMX",
  "INDOOR_CYCLING",
  "VIRTUAL_RIDE",
]);
const GARMIN_SWIM = new Set([
  "SWIMMING",
  "LAP_SWIMMING",
  "OPEN_WATER_SWIMMING",
]);
const GARMIN_INDOOR = new Set([
  "INDOOR_RUNNING",
  "TREADMILL_RUNNING",
  "VIRTUAL_RUN",
  "INDOOR_CYCLING",
  "VIRTUAL_RIDE",
  "LAP_SWIMMING",
]);

/** Garmin's own type in one spelling: the API sends "TRAIL_RUNNING", the export "trail_running". */
function garminKey(activityType: string): string {
  return activityType
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
}

/**
 * Maps a Garmin activity type to a Stramin sport (SPT-2). Used for the Garmin API and Garmin's data export.
 * E-bikes, transitions and everything else → other. A MULTI_SPORT parent is never stored (its legs are).
 */
export function sportFromGarmin(activityType: string): Sport {
  const key = garminKey(activityType);
  if (GARMIN_RUN.has(key)) return "run";
  if (GARMIN_BIKE.has(key)) return "bike";
  if (GARMIN_SWIM.has(key)) return "swim";
  if (key === "STRENGTH_TRAINING") return "strength";
  return "other";
}

/** Treadmill, trainer, virtual and pool activities count as indoor (SPT-3). */
export function isIndoorGarmin(activityType: string): boolean {
  return GARMIN_INDOOR.has(garminKey(activityType));
}

/**
 * Maps a FIT file's sport and sub sport (as the FIT SDK names them, e.g. "running" + "treadmill")
 * to a Stramin sport and the indoor flag (SPT-2, SPT-3).
 */
export function sportFromFit(
  sport: string,
  subSport = "",
): { sport: Sport; indoor: boolean } {
  const sub = subSport.toLowerCase();
  const indoor =
    sub === "treadmill" ||
    sub === "indoorcycling" ||
    sub === "indoorrunning" ||
    sub === "virtualactivity" ||
    sub === "lapswimming" ||
    sub === "indoorrowing";
  switch (sport.toLowerCase()) {
    case "running":
      return { sport: "run", indoor };
    case "cycling":
      return { sport: sub.startsWith("ebike") ? "other" : "bike", indoor };
    case "swimming":
      return { sport: "swim", indoor };
    case "training":
      return {
        sport: sub === "strengthtraining" ? "strength" : "other",
        indoor,
      };
    default:
      return { sport: "other", indoor };
  }
}
