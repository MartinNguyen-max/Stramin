import { type NextRequest, NextResponse } from "next/server";
import {
  buildAuthorizeUrl,
  createPkce,
  garminConfig,
  PKCE_COOKIE,
} from "@/lib/garmin/oauth";
import { supabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

/** Only allow returning to our own pages. */
function safeNext(next: string | null): string {
  return next?.startsWith("/") && !next.startsWith("//") ? next : "/settings";
}

/**
 * Starts "Connect Garmin" (CON-7). Only for logged-in users: the connection belongs to their account.
 * Stores the PKCE verifier, state, user and `?next=` in a short-lived, httpOnly cookie and sends the user to
 * Garmin's consent page.
 */
export async function GET(request: NextRequest) {
  const next = safeNext(request.nextUrl.searchParams.get("next"));

  // Garmin returns to one fixed address. Start there, so the cookie is on the same site as the callback.
  const callbackOrigin = new URL(garminConfig().redirectUri).origin;
  if (request.nextUrl.origin !== callbackOrigin) {
    const url = new URL(request.nextUrl.pathname, callbackOrigin);
    url.search = request.nextUrl.search;
    return NextResponse.redirect(url);
  }

  const { data } = supabaseConfig()
    ? await (await createClient()).auth.getClaims()
    : { data: null };
  if (!data?.claims?.sub) {
    return NextResponse.redirect(new URL("/login", request.nextUrl.origin));
  }

  const { verifier, challenge, state } = createPkce();
  const response = NextResponse.redirect(buildAuthorizeUrl(challenge, state));
  response.cookies.set(
    PKCE_COOKIE,
    JSON.stringify({ verifier, state, next, user: data.claims.sub }),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/garmin",
      maxAge: 600,
    },
  );
  return response;
}
