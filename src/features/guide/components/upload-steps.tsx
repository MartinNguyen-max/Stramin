import { ExternalLink } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { garminExportUrl, STRAVA_EXPORT_URL } from "../links";

/**
 * The step guide above the drop zone (DATA-3): for Strava and for Garmin, 1. order the export (a button
 * that opens their page), 2. wait for the email and drag the ZIP in. Side by side on a PC, stacked on
 * phones.
 */
export function UploadSteps() {
  const t = useTranslations("DataFlow.upload");
  const locale = useLocale();
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <SourceSteps
        title={t("strava.title")}
        order={t("strava.order")}
        href={STRAVA_EXPORT_URL}
        wait={t("strava.wait")}
      />
      <SourceSteps
        title={t("garmin.title")}
        order={t("garmin.order")}
        href={garminExportUrl(locale)}
        wait={t("garmin.wait")}
      />
    </div>
  );
}

function SourceSteps({
  title,
  order,
  href,
  wait,
}: {
  title: string;
  order: string;
  href: string;
  wait: string;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border p-4 text-sm">
      <h3 className="font-medium">{title}</h3>
      <ol className="flex flex-col gap-2">
        <Step number={1}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            {order}
            <ExternalLink aria-hidden />
          </a>
        </Step>
        <Step number={2}>
          <span className="text-muted-foreground">{wait}</span>
        </Step>
      </ol>
    </div>
  );
}

/** A numbered step: the number in a small circle, then the content. */
export function Step({
  number,
  children,
}: {
  number: number;
  children: ReactNode;
}) {
  return (
    <li className="flex items-start gap-2">
      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
        {number}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </li>
  );
}
