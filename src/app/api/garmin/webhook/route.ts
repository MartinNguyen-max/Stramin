import { timingSafeEqual } from "node:crypto";
import { after, type NextRequest, NextResponse } from "next/server";
import { handleGarminPush } from "@/features/garmin/sync";

/** Processing continues after the answer, so give it time. */
export const maxDuration = 60;

function fromGarmin(request: NextRequest): boolean {
  const expected = process.env.GARMIN_CLIENT_ID?.trim();
  const given = request.headers.get("garmin-client-id") ?? "";
  if (!expected) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Garmin pushes new and edited activities, permission changes and deregistrations here (CON-7, ADR 0014).
 * Garmin needs a 200 within 30 seconds, so we answer at once and process the push afterwards.
 * Garmin retries a push that didn't get a 200.
 */
export async function POST(request: NextRequest) {
  if (!fromGarmin(request)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  after(async () => {
    try {
      await handleGarminPush(body as Record<string, unknown>);
    } catch (error) {
      console.error("[garmin] push failed", error);
    }
  });
  return NextResponse.json({ ok: true });
}
