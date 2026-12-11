import { after, type NextRequest, NextResponse } from "next/server";
import {
  GarminTakenError,
  saveGarminConnection,
} from "@/features/garmin/connection";
import { requestRecentActivities } from "@/features/garmin/sync";
import {
  exchangeCode,
  fetchPermissions,
  fetchUserId,
  PKCE_COOKIE,
} from "@/lib/garmin/oauth";
import { supabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

/**
 * Garmin redirects here after the user approved (CON-7). Exchanges the code (server side), stores the encrypted
 * tokens and sends the user back. From then on Garmin pushes every new workout to /api/garmin/webhook.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const origin = request.nextUrl.origin;

  let saved: {
    verifier?: string;
    state?: string;
    next?: string;
    user?: string;
  } = {};
  try {
    saved = JSON.parse(request.cookies.get(PKCE_COOKIE)?.value ?? "{}");
  } catch {
    // Invalid cookie: handled as a state mismatch below.
  }
  const next = saved.next ?? "/settings";
  const finish = (result: string) => {
    const url = new URL(next, origin);
    url.searchParams.set("garmin", result);
    const response = NextResponse.redirect(url);
    response.cookies.delete({ name: PKCE_COOKIE, path: "/api/garmin" });
    return response;
  };

  // The user pressed "Cancel" on Garmin.
  if (params.get("error")) return finish("denied");

  const code = params.get("code");
  if (
    !code ||
    !saved.verifier ||
    !params.get("state") ||
    params.get("state") !== saved.state
  ) {
    return finish("failed");
  }

  // The same user that started the connection must still be logged in.
  const { data } = supabaseConfig()
    ? await (await createClient()).auth.getClaims()
    : { data: null };
  const userId = data?.claims?.sub;
  if (!userId || userId !== saved.user) return finish("failed");

  try {
    const tokens = await exchangeCode(code, saved.verifier);
    const { userId: garminUserId } = await fetchUserId(tokens.access_token);
    const permissions = await fetchPermissions(tokens.access_token)
      .then((result) => result.permissions)
      .catch((error: unknown) => {
        console.warn("[garmin] permissions check failed", error);
        return [] as string[];
      });
    const connection = await saveGarminConnection(
      userId,
      garminUserId,
      tokens,
      permissions,
    );
    // The latest workouts, so the user doesn't wait for the next one (works where Garmin allows it).
    after(() => requestRecentActivities(connection));
    // Without permission to share activities, nothing will arrive: tell the user.
    if (permissions.length > 0 && !permissions.includes("ACTIVITY_EXPORT")) {
      return finish("permission");
    }
  } catch (error) {
    if (error instanceof GarminTakenError) return finish("taken");
    console.error("[garmin] callback failed", error);
    return finish("failed");
  }

  return finish("connected");
}
