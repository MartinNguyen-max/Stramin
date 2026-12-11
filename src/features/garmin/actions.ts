"use server";

import { refresh } from "next/cache";
import { getCurrentUser } from "@/features/auth/current-user";
import { getGarminConnection, removeGarminConnection } from "./connection";

export type GarminActionState =
  | { status: "idle" }
  | { status: "done" }
  | { status: "error"; error: "notConnected" | "failed" };

/** Disconnect (like CON-2): ends the registration at Garmin and deletes the workouts Garmin sent. */
export async function disconnectGarmin(
  _prev: GarminActionState,
): Promise<GarminActionState> {
  const user = await getCurrentUser();
  const connection = await getGarminConnection(user.id);
  if (!connection) return { status: "error", error: "notConnected" };
  try {
    await removeGarminConnection(connection, { revoke: true });
  } catch (error) {
    console.error("[garmin] disconnect failed", error);
    return { status: "error", error: "failed" };
  }
  refresh();
  return { status: "done" };
}
