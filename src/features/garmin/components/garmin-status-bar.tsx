"use client";

import { Upload } from "lucide-react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useEffect } from "react";
import type { GarminStatus } from "@/features/activities/data";
import { Link, useRouter } from "@/i18n/navigation";

/** "Last workout 5 minutes ago" counts on this often. */
const TICK_MS = 30_000;
/** The page reloads its data this often while visible, and when it becomes visible again (like Strava, S1). */
const LIVE_MS = 5 * 60_000;

/**
 * Above the calendar when Garmin is connected (CON-7): when the last workout arrived, with "Garmin" named
 * (NFR-5b), and a link to upload older workouts. With `live`, the page reloads by itself so pushed workouts
 * show up (when Strava is connected, its bar already does this).
 */
export function GarminStatusBar({
  status,
  live,
}: {
  status: Extract<GarminStatus, { connected: true }>;
  live: boolean;
}) {
  const t = useTranslations("Garmin");
  const format = useFormatter();
  const router = useRouter();
  const now = useNow({ updateInterval: TICK_MS });

  useEffect(() => {
    if (!live) return;
    const reloadIfVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const timer = setInterval(reloadIfVisible, LIVE_MS);
    document.addEventListener("visibilitychange", reloadIfVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", reloadIfVisible);
    };
  }, [live, router]);

  const last = status.lastSyncAt ? new Date(status.lastSyncAt) : null;
  const reference = last && last > now ? last : now;
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 text-xs text-muted-foreground">
      {status.permissionMissing ? (
        <span role="alert" className="text-destructive">
          {t("permissionMissing")}
        </span>
      ) : (
        <span>
          {last
            ? t("barLast", { time: format.relativeTime(last, reference) })
            : t("barWaiting")}
        </span>
      )}
      <Link
        href="/upload"
        className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium text-foreground hover:bg-muted"
      >
        <Upload className="size-3.5" />
        {t("upload")}
      </Link>
    </div>
  );
}
