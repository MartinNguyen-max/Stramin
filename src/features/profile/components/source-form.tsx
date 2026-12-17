"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useLayoutEffect, useState, useTransition } from "react";
import { ZoneSpinner } from "@/components/brand/zone-spinner";
import { Segmented } from "@/components/ui/segmented";
import { SOURCES, type Source } from "@/lib/preferences";
import { savePreference } from "../actions";

type Choice = { dataSource: Source; nameSource: Source };

/**
 * Workouts from several sources (SET-8, owner feedback 2026-12-17): when the same workout comes from both
 * Strava and Garmin, the user chooses whose data and whose name show. Applies the moment it's tapped.
 */
export function SourceForm({ initial }: { initial: Choice }) {
  const t = useTranslations("Settings.sources");
  const [values, setValues] = useState(initial);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [pending, startTransition] = useTransition();

  // A page kept alive by Next.js starts again from what the server sent (as in the other settings).
  useLayoutEffect(
    () => () => {
      setValues(initial);
      setStatus("idle");
    },
    [initial],
  );

  const change = (patch: Partial<Choice>) => {
    const before = values;
    setValues({ ...values, ...patch });
    setStatus("idle");
    startTransition(async () => {
      const { ok } = await savePreference(patch);
      if (!ok) {
        setValues(before);
        setStatus("error");
        return;
      }
      setStatus("saved");
    });
  };

  const options = SOURCES.map((value) => ({
    value,
    label: t(`source.${value}`),
  }));

  return (
    <div className="flex flex-col">
      <div className="flex flex-col divide-y">
        <Row label={t("data.label")} hint={t("data.hint")}>
          <Segmented<Source>
            label={t("data.label")}
            value={values.dataSource}
            disabled={pending}
            onChange={(dataSource) => change({ dataSource })}
            options={options}
          />
        </Row>
        <Row label={t("name.label")} hint={t("name.hint")}>
          <Segmented<Source>
            label={t("name.label")}
            value={values.nameSource}
            disabled={pending}
            onChange={(nameSource) => change({ nameSource })}
            options={options}
          />
        </Row>
      </div>
      <div className="min-h-7 pt-3 text-sm" aria-live="polite">
        {pending && (
          <ZoneSpinner
            size={20}
            label={t("saving")}
            className="flex-row gap-2 text-muted-foreground"
          />
        )}
        {!pending && status === "saved" && (
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <Check className="size-4 text-zone-2" />
            {t("saved")}
          </span>
        )}
        {!pending && status === "error" && (
          <span role="alert" className="text-destructive">
            {t("error")}
          </span>
        )}
      </div>
    </div>
  );
}

/** A choice: its name and a short hint on the left (on top on phones), the options on the right. */
function Row({
  label,
  hint,
  children,
}: {
  label: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 py-3 first:pt-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-xs text-muted-foreground">{hint}</span>
      </div>
      {children}
    </div>
  );
}
