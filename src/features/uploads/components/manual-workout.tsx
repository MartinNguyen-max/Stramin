"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { SPORTS } from "@/lib/analytics/sports";
import { today } from "@/lib/dates";
import { formatTimeDigits } from "@/lib/format";
import type { Units } from "@/lib/preferences";
import { addManualActivity, type ManualState } from "../actions";
import { UploadSuccess } from "./upload-success";

const idle: ManualState = { status: "idle" };

const selectClass =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-base sm:text-sm dark:bg-input/30";

/** One workout typed in by hand (CON-11): sport, date, start, duration and distance. */
export function ManualWorkout({
  timeZone,
  units,
}: {
  timeZone: string;
  units: Units;
}) {
  const t = useTranslations("Upload.manual");
  const tSports = useTranslations("Activities.sports");
  const [state, action, pending] = useActionState(addManualActivity, idle);
  const [duration, setDuration] = useState("");

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="timeZone" value={timeZone} />
      <input type="hidden" name="units" value={units} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="manual-sport">{t("sport")}</Label>
        <select
          id="manual-sport"
          name="sport"
          defaultValue="run"
          className={selectClass}
        >
          {SPORTS.map((sport) => (
            <option key={sport} value={sport}>
              {tSports(sport)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="manual-name">{t("name")}</Label>
        <Input id="manual-name" name="name" maxLength={200} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="manual-date">{t("date")}</Label>
        <Input
          id="manual-date"
          name="date"
          type="date"
          required
          defaultValue={today(timeZone)}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="manual-time">{t("time")}</Label>
        <Input
          id="manual-time"
          name="time"
          type="time"
          required
          defaultValue="07:00"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="manual-duration">{t("duration")}</Label>
        <Input
          id="manual-duration"
          name="duration"
          inputMode="numeric"
          placeholder="1:00:00"
          required
          value={duration}
          onChange={(event) =>
            setDuration(formatTimeDigits(event.target.value))
          }
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="manual-distance">
          {units === "imperial" ? t("distanceMi") : t("distanceKm")}
        </Label>
        <Input
          id="manual-distance"
          name="distance"
          inputMode="decimal"
          placeholder="10"
        />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? t("saving") : t("save")}
        </Button>
        {state.status === "error" && (
          <p role="alert" className="text-sm text-destructive">
            {t(`errors.${state.error}`)}
          </p>
        )}
      </div>
      {state.status === "saved" && (
        <div className="sm:col-span-2">
          <UploadSuccess key={state.id} title={t("saved")} month={state.month}>
            {state.duplicate && (
              <p className="text-muted-foreground">{t("savedDuplicate")}</p>
            )}
          </UploadSuccess>
        </div>
      )}
    </form>
  );
}
