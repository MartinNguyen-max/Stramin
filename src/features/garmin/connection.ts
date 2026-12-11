import { and, eq } from "drizzle-orm";
import { decryptToken, encryptToken } from "@/lib/crypto/tokens";
import { getAdminDb, retryOnConnectionError } from "@/lib/db/client";
import { activities, type ConnectionRow, connections } from "@/lib/db/schema";
import {
  deleteRegistration,
  type GarminTokens,
  refreshTokens,
} from "@/lib/garmin/oauth";

/**
 * Stored Garmin connections (CON-7, PRIV-4). Server only: the admin database connection, so every function
 * filters by user id or Garmin user id itself. Tokens are encrypted and only decrypted to call Garmin.
 */

/** Refresh the access token when it expires within this margin. */
const REFRESH_MARGIN_MS = 10 * 60 * 1000;

export class GarminTakenError extends Error {
  constructor() {
    super("This Garmin account is already connected to another account");
    this.name = "GarminTakenError";
  }
}

export async function getGarminConnection(
  userId: string,
): Promise<ConnectionRow | undefined> {
  const [row] = await retryOnConnectionError(() =>
    getAdminDb()
      .select()
      .from(connections)
      .where(
        and(eq(connections.userId, userId), eq(connections.provider, "garmin")),
      ),
  );
  return row;
}

export async function getConnectionByGarminUser(
  garminUserId: string,
): Promise<ConnectionRow | undefined> {
  const [row] = await getAdminDb()
    .select()
    .from(connections)
    .where(
      and(
        eq(connections.provider, "garmin"),
        eq(connections.providerAthleteId, garminUserId),
      ),
    );
  return row;
}

export async function listGarminConnections(): Promise<ConnectionRow[]> {
  return getAdminDb()
    .select()
    .from(connections)
    .where(eq(connections.provider, "garmin"));
}

/** Saves (or replaces) the user's Garmin connection after OAuth. Garmin pushes the activities. */
export async function saveGarminConnection(
  userId: string,
  garminUserId: string,
  tokens: GarminTokens,
  permissions: string[],
): Promise<ConnectionRow> {
  const other = await getConnectionByGarminUser(garminUserId);
  if (other && other.userId !== userId) throw new GarminTakenError();

  const values = {
    providerAthleteId: garminUserId,
    athleteName: null,
    accessTokenEnc: encryptToken(tokens.access_token),
    refreshTokenEnc: encryptToken(tokens.refresh_token),
    expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
    scopes: permissions.join(","),
    // Nothing to import: Garmin sends new activities by itself.
    importState: "done" as const,
    importedCount: 0,
    lastError: null,
  };
  const [row] = await getAdminDb()
    .insert(connections)
    .values({ userId, provider: "garmin", ...values })
    .onConflictDoUpdate({
      target: [connections.userId, connections.provider],
      set: values,
    })
    .returning();
  return row;
}

export async function updateGarminConnection(
  id: string,
  fields: Partial<Pick<ConnectionRow, "lastSyncAt" | "lastError" | "scopes">>,
): Promise<void> {
  await getAdminDb()
    .update(connections)
    .set(fields)
    .where(eq(connections.id, id));
}

/**
 * A valid access token, refreshed when it's (nearly) expired. Garmin returns a new refresh token every time,
 * so the row is locked while refreshing: two refreshes at once would lose one of them.
 */
export async function garminAccessToken(
  connection: ConnectionRow,
): Promise<string> {
  if (connection.expiresAt.getTime() - Date.now() > REFRESH_MARGIN_MS) {
    return decryptToken(connection.accessTokenEnc);
  }
  return getAdminDb().transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(connections)
      .where(eq(connections.id, connection.id))
      .for("update");
    if (!current) throw new Error("Connection is gone");
    if (current.expiresAt.getTime() - Date.now() > REFRESH_MARGIN_MS) {
      return decryptToken(current.accessTokenEnc);
    }
    const tokens = await refreshTokens(decryptToken(current.refreshTokenEnc));
    await tx
      .update(connections)
      .set({
        accessTokenEnc: encryptToken(tokens.access_token),
        refreshTokenEnc: encryptToken(tokens.refresh_token),
        expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
      })
      .where(eq(connections.id, connection.id));
    return tokens.access_token;
  });
}

/**
 * Removes the connection and the activities Garmin sent (like Strava, CON-2). Uploaded files stay.
 * With `revoke`, the registration at Garmin is ended first (not when Garmin told us it already ended).
 */
export async function removeGarminConnection(
  connection: ConnectionRow,
  { revoke }: { revoke: boolean },
): Promise<void> {
  if (revoke) {
    try {
      await deleteRegistration(await garminAccessToken(connection));
    } catch (error) {
      console.warn(
        "[garmin] ending the registration failed; deleting anyway",
        error,
      );
    }
  }
  await getAdminDb().transaction(async (tx) => {
    await tx
      .delete(activities)
      .where(
        and(
          eq(activities.userId, connection.userId),
          eq(activities.provider, "garmin"),
        ),
      );
    await tx.delete(connections).where(eq(connections.id, connection.id));
  });
}
