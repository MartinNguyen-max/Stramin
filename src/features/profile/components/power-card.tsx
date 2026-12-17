"use client";

import { ExternalLink, Pencil } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { activityLink } from "@/features/activities/activity-url";
import { SPORT_BG } from "@/features/activities/sport-style";
import { localToday } from "@/features/events/countdown";
import {
  FTP_SHARE,
  POWER_DURATIONS,
  type PowerBest,
} from "@/lib/analytics/power";
import { toDisplayDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import {
  type PowerFormState,
  resetPowerBest,
  savePowerBest,
} from "../best-effort-actions";

const idle: PowerFormState = { status: "idle" };

/**
 * Best bike power per duration and the FTP estimate (BE-3, owner feedback P3). With `editable`, each duration
 * can be set by hand, and the own value wins over the rides' best (BE-8).
 */
export function PowerCard({
  power,
  editable = false,
}: {
  power: PowerBest[];
  editable?: boolean;
}) {
  const t = useTranslations("Profile.power");
  const format = useFormatter();
  const [editing, setEditing] = useState<number | null>(null);
  const twenty = power.find((entry) => entry.duration === 1200);
  // With editing, every duration shows, so an empty one can be filled in.
  const durations = editable
    ? POWER_DURATIONS
    : POWER_DURATIONS.filter((d) => power.some((e) => e.duration === d));

  return (
    <section className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="flex items-center gap-2 font-semibold">
          <span className={cn("size-2.5 rounded-full", SPORT_BG.bike)} />
          {t("title")}
        </h3>
        {twenty && (
          <span className="text-right">
            <span className="block text-2xl font-bold tabular-nums">
              {t("ftp", { watts: Math.round(twenty.watts * FTP_SHARE) })}
            </span>
            <span className="text-xs text-muted-foreground">
              {t("ftpNote")}
            </span>
          </span>
        )}
      </div>
      {durations.length > 0 ? (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {durations.map((duration) => {
            const entry = power.find((e) => e.duration === duration);
            const label = t(`durations.${duration}` as "durations.60");
            return (
              <li
                key={duration}
                className={cn(
                  "flex flex-col gap-0.5 rounded-xl bg-muted/50 p-3",
                  editing === duration && "ring-2 ring-primary",
                )}
              >
                <span className="flex items-center justify-between text-xs text-muted-foreground">
                  {label}
                  {editable && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditing(editing === duration ? null : duration)
                      }
                      aria-label={t("edit", { duration: label })}
                      aria-expanded={editing === duration}
                      className="-m-1 rounded-md p-1 hover:bg-muted hover:text-foreground"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                  )}
                </span>
                <span className="text-lg font-semibold tabular-nums">
                  {entry ? `${entry.watts} W` : "–"}
                </span>
                {entry && (
                  <span className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                    {entry.date &&
                      format.dateTime(toDisplayDate(entry.date), {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    {entry.source === "manual" ? (
                      <span className="rounded-full bg-muted px-1.5 py-0.5 font-medium text-foreground">
                        {t("manual")}
                      </span>
                    ) : (
                      entry.activityId && (
                        <RideLink id={entry.activityId} label={t("viewRide")} />
                      )
                    )}
                  </span>
                )}
                {entry?.source === "manual" && entry.rideWatts && (
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {t("fromRides", { watts: entry.rideWatts })}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{t("none")}</p>
      )}
      {editing !== null && (
        <PowerForm
          key={editing}
          duration={editing}
          label={t(`durations.${editing}` as "durations.60")}
          entry={power.find((e) => e.duration === editing)}
          onDone={() => setEditing(null)}
        />
      )}
    </section>
  );
}

function PowerForm({
  duration,
  label,
  entry,
  onDone,
}: {
  duration: number;
  label: string;
  entry?: PowerBest;
  onDone: () => void;
}) {
  const t = useTranslations("Profile.power");
  const [state, saveAction, saving] = useActionState(
    async (prev: PowerFormState, formData: FormData) => {
      const result = await savePowerBest(prev, formData);
      if (result.status === "saved") onDone();
      return result;
    },
    idle,
  );
  const [resetState, resetAction, resetting] = useActionState(
    async (prev: PowerFormState, formData: FormData) => {
      const result = await resetPowerBest(prev, formData);
      if (result.status === "saved") onDone();
      return result;
    },
    idle,
  );
  const error =
    state.status === "error"
      ? state.error
      : resetState.status === "error"
        ? resetState.error
        : null;

  return (
    <form
      action={saveAction}
      className="flex flex-wrap items-end gap-2 rounded-xl bg-muted/50 p-3"
    >
      <p className="w-full text-sm font-medium">
        {t("editTitle", { duration: label })}
      </p>
      <input type="hidden" name="duration" value={duration} />
      <div className="flex flex-col gap-1">
        <Label htmlFor={`watts-${duration}`} className="text-xs">
          {t("wattsLabel")}
        </Label>
        <Input
          id={`watts-${duration}`}
          name="watts"
          required
          inputMode="numeric"
          pattern="[0-9]+"
          defaultValue={entry?.watts ?? ""}
          placeholder="245"
          className="w-24"
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`power-date-${duration}`} className="text-xs">
          {t("dateLabel")}
        </Label>
        <Input
          id={`power-date-${duration}`}
          name="date"
          type="date"
          max={localToday()}
          defaultValue={entry?.source === "manual" ? (entry.date ?? "") : ""}
          className="w-auto"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving || resetting}>
          {t("save")}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          {t("cancel")}
        </Button>
        {entry?.source === "manual" && (
          <Button
            type="submit"
            variant="outline"
            formAction={resetAction}
            disabled={saving || resetting}
          >
            {entry.rideWatts ? t("reset") : t("remove")}
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="w-full text-sm text-destructive">
          {t(`errors.${error}`)}
        </p>
      )}
    </form>
  );
}

/** The ride on Strava or Garmin Connect; nothing for files and demo rides. */
function RideLink({ id, label }: { id: string; label: string }) {
  const link = activityLink(id);
  if (!link) return null;
  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${label} (${link.site === "garmin" ? "Garmin Connect" : "Strava"})`}
      className={link.site === "garmin" ? "text-foreground" : "text-[#FC4C02]"}
    >
      <ExternalLink className="size-3" />
    </a>
  );
}
