import { timingSafeEqual } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { runGarminJobs } from "@/features/garmin/sync";
import { runSyncJobs } from "@/features/strava/sync";

export const maxDuration = 60;

/** Leave room before Vercel stops the function. */
const BUDGET_MS = 45_000;

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization") ?? "";
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(header);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * The hourly sync job (ADR 0012), called by Supabase Cron with `Authorization: Bearer <CRON_SECRET>`.
 * Imports, refreshes and cleans up Strava data for every connection (CON-3, CON-8, NFR-4), and keeps the
 * Garmin tokens fresh (ADR 0014).
 */
async function run(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const deadline = Date.now() + BUDGET_MS;
  // Garmin first: a few quick token refreshes, which a slow Strava run must not crowd out.
  const garmin = await runGarminJobs(deadline).catch((error: unknown) => {
    console.error("[jobs] garmin failed", error);
    return { error: String(error) };
  });
  const report = await runSyncJobs(deadline);
  console.info("[jobs] sync", JSON.stringify({ ...report, garmin }));
  return NextResponse.json({ ...report, garmin });
}

export { run as GET, run as POST };
