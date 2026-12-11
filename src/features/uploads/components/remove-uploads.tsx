"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { type DeleteUploadsState, removeUploads } from "../actions";

const idle: DeleteUploadsState = { status: "idle" };

/** Removes every uploaded and typed-in workout, after a second click. Strava and Garmin workouts stay. */
export function RemoveUploads({ count }: { count: number }) {
  const t = useTranslations("Upload.remove");
  const [confirm, setConfirm] = useState(false);
  const [state, action, pending] = useActionState(removeUploads, idle);

  if (state.status === "done") {
    return (
      <output className="block text-sm text-muted-foreground">
        {t("done", { count: state.count })}
      </output>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-2">
      <p className="text-sm text-muted-foreground">{t("text", { count })}</p>
      <Button
        type={confirm ? "submit" : "button"}
        variant="destructive"
        size="sm"
        className="self-start"
        disabled={pending || count === 0}
        onClick={confirm ? undefined : () => setConfirm(true)}
      >
        {confirm ? t("confirm", { count }) : t("button")}
      </Button>
      {state.status === "error" && (
        <p role="alert" className="text-sm text-destructive">
          {t("failed")}
        </p>
      )}
    </form>
  );
}
