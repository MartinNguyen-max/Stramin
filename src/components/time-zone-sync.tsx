"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { deviceTimeZone, TIME_ZONE_COOKIE } from "@/lib/time-zone";

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

/**
 * Tells the server the device's time zone (SET-7), so "today" is the user's own day and not the
 * server's (UTC). Writes it to a cookie and refreshes the page once when it was missing or has
 * changed (a first visit, or after travelling), so the page is rendered again with the right day.
 */
export function TimeZoneSync() {
  const router = useRouter();
  useEffect(() => {
    const zone = deviceTimeZone();
    if (!zone || readCookie(TIME_ZONE_COOKIE) === zone) return;
    const secure = window.location.protocol === "https:" ? "; secure" : "";
    // biome-ignore lint/suspicious/noDocumentCookie: a plain, non-sensitive setting; the Cookie Store API isn't in Safari yet.
    document.cookie = `${TIME_ZONE_COOKIE}=${encodeURIComponent(zone)}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax${secure}`;
    router.refresh();
  }, [router]);
  return null;
}

function readCookie(name: string): string | undefined {
  const entry = document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${name}=`));
  if (!entry) return undefined;
  try {
    return decodeURIComponent(entry.slice(name.length + 1));
  } catch {
    return undefined;
  }
}
