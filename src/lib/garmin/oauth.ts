import { createHash, randomBytes } from "node:crypto";

/**
 * Garmin OAuth2 with PKCE and the few Garmin API calls Stramin makes (CON-7, ADR 0014). Server only: the client
 * secret never reaches the browser. Activities are pushed to our webhook; we never poll for them.
 */

const AUTHORIZE_URL = "https://connect.garmin.com/oauth2Confirm";
const TOKEN_URL = "https://diauth.garmin.com/di-oauth2-service/oauth/token";
const API_BASE = "https://apis.garmin.com/partner-gateway/rest";
const WELLNESS_BASE = "https://apis.garmin.com/wellness-api/rest";

export const PKCE_COOKIE = "garmin_pkce";

function requireEnv(name: string): string {
  // Trimmed: a value pasted into Vercel can carry a newline, which breaks the exact match Garmin needs.
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} is not set. See .env.example.`);
  }
  return value;
}

export function garminConfig() {
  return {
    clientId: requireEnv("GARMIN_CLIENT_ID"),
    clientSecret: requireEnv("GARMIN_CLIENT_SECRET"),
    redirectUri: requireEnv("GARMIN_REDIRECT_URI"),
  };
}

/** Random, URL-safe string (43+ chars as PKCE requires). */
function randomUrlSafe(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function createPkce() {
  const verifier = randomUrlSafe(48);
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const state = randomUrlSafe(16);
  return { verifier, challenge, state };
}

export function buildAuthorizeUrl(challenge: string, state: string): string {
  const { clientId, redirectUri } = garminConfig();
  const url = new URL(AUTHORIZE_URL);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    code_challenge: challenge,
    code_challenge_method: "S256",
    redirect_uri: redirectUri,
    state,
  }).toString();
  return url.toString();
}

export type GarminTokens = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  refresh_token_expires_in: number;
};

async function tokenRequest(
  params: Record<string, string>,
): Promise<GarminTokens> {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
  });
  if (!response.ok) {
    throw new Error(
      `Garmin token request failed: ${response.status} ${(await response.text()).slice(0, 200)}`,
    );
  }
  return response.json();
}

export function exchangeCode(
  code: string,
  verifier: string,
): Promise<GarminTokens> {
  const { clientId, clientSecret, redirectUri } = garminConfig();
  return tokenRequest({
    grant_type: "authorization_code",
    client_id: clientId,
    client_secret: clientSecret,
    code,
    code_verifier: verifier,
    redirect_uri: redirectUri,
  });
}

/** A new access token. Garmin also returns a new refresh token every time: store it. */
export function refreshTokens(refreshToken: string): Promise<GarminTokens> {
  const { clientId, clientSecret } = garminConfig();
  return tokenRequest({
    grant_type: "refresh_token",
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
  });
}

async function garminGet<T>(path: string, accessToken: string): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) {
    throw new Error(`Garmin GET ${path} failed: ${response.status}`);
  }
  return response.json();
}

export function fetchUserId(accessToken: string) {
  return garminGet<{ userId: string }>("/user/id", accessToken);
}

export function fetchPermissions(accessToken: string) {
  return garminGet<{ permissions: string[] }>("/user/permissions", accessToken);
}

/** Ends the registration at Garmin. Required when the user disconnects or deletes their account. */
export async function deleteRegistration(accessToken: string): Promise<void> {
  const response = await fetch(`${API_BASE}/user/registration`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok && response.status !== 404) {
    throw new Error(`Garmin DELETE registration failed: ${response.status}`);
  }
}

/**
 * Asks Garmin to send the activities recorded between two times again, as pushes to our webhook.
 * Not every access level allows it: the status is returned and the caller decides (202 = accepted).
 */
export async function requestActivityBackfill(
  accessToken: string,
  from: Date,
  to: Date,
): Promise<number> {
  const url = new URL(`${WELLNESS_BASE}/backfill/activities`);
  url.search = new URLSearchParams({
    summaryStartTimeInSeconds: String(Math.floor(from.getTime() / 1000)),
    summaryEndTimeInSeconds: String(Math.floor(to.getTime() / 1000)),
  }).toString();
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return response.status;
}
