import { cookies } from "next/headers";
import { resolveTimeZone, TIME_ZONE_COOKIE } from "./time-zone";

/**
 * The time zone for this request (SET-7): the chosen one, else the device's cookie, else UTC.
 * A zone chosen in Settings (`chosen`) wins; signed-in pages get it through `getPreferences`.
 */
export async function requestTimeZone(chosen?: string | null): Promise<string> {
  const device = (await cookies()).get(TIME_ZONE_COOKIE)?.value;
  return resolveTimeZone(chosen, device ? safeDecode(device) : undefined);
}

function safeDecode(raw: string): string | undefined {
  try {
    return decodeURIComponent(raw);
  } catch {
    return undefined;
  }
}
