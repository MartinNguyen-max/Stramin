"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { ZoneSpinner } from "@/components/brand/zone-spinner";
import { Button } from "@/components/ui/button";
import type { GarminStatus } from "@/features/activities/data";
import { disconnectGarmin, type GarminActionState } from "../actions";

const idle: GarminActionState = { status: "idle" };

/** Settings → Connections → Garmin, when connected: last workout received and Disconnect (CON-7). */
export function GarminSettings({
  status,
}: {
  status: Extract<GarminStatus, { connected: true }>;
}) {
  const t = useTranslations("Garmin");
  const format = useFormatter();
  const [confirm, setConfirm] = useState(false);
  const [state, action, disconnecting] = useActionState(disconnectGarmin, idle);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-zone-2" />
          {t("connected")}
        </span>
        <span className="text-xs text-muted-foreground">
          {status.lastSyncAt
            ? t("lastWorkout", {
                time: format.dateTime(new Date(status.lastSyncAt), {
                  dateStyle: "medium",
                  timeStyle: "short",
                }),
              })
            : t("waiting")}
        </span>
      </div>
      {status.permissionMissing && (
        <p role="alert" className="text-sm text-destructive">
          {t("permissionMissing")}
        </p>
      )}

      {disconnecting ? (
        <ZoneSpinner
          size={32}
          label={t("disconnecting")}
          className="self-start"
        />
      ) : (
        <form action={action}>
          <Button
            type={confirm ? "submit" : "button"}
            variant="destructive"
            size="sm"
            onClick={confirm ? undefined : () => setConfirm(true)}
          >
            {confirm ? t("confirmDisconnect") : t("disconnect")}
          </Button>
        </form>
      )}
      {confirm && !disconnecting && (
        <p className="text-xs text-muted-foreground">{t("disconnectHint")}</p>
      )}
      {state.status === "error" && (
        <p role="alert" className="text-sm text-destructive">
          {t(`errors.${state.error}`)}
        </p>
      )}
    </div>
  );
}
