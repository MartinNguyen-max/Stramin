import { Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { Details } from "@/components/ui/details";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { GuideImageId } from "../images";
import { GuideImage } from "./guide-image";
import { StepCarousel } from "./step-carousel";

const STEPS = [
  { id: "order", image: "strava-order" },
  { id: "email", image: "email" },
  { id: "upload", image: "upload" },
  { id: "connect", image: "connect" },
  { id: "calendar", image: "calendar" },
] as const satisfies { id: string; image: GuideImageId }[];

/**
 * The info box on Upload, Settings and the empty Home (DATA-4): one line and "Show how", closed by
 * default. Opened, it shows the steps as a small carousel and a link to the full guide. It closes
 * again when you leave the page (`Details`).
 */
export function DataFlowInfo({ className }: { className?: string }) {
  const t = useTranslations("DataFlow");
  return (
    <Details
      className={cn("group rounded-2xl border bg-card text-sm", className)}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <Info aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <span className="flex-1 text-muted-foreground">{t("message")}</span>
        <span className="shrink-0 font-medium underline underline-offset-4 group-open:hidden">
          {t("showHow")}
        </span>
        <span className="hidden shrink-0 font-medium underline underline-offset-4 group-open:inline">
          {t("hide")}
        </span>
      </summary>
      <div className="flex flex-col gap-3 border-t px-4 pt-4 pb-4">
        <StepCarousel
          steps={STEPS.map((step) => ({
            id: step.id,
            text: t(`steps.${step.id}`),
            image: <GuideImage id={step.image} sizes="320px" />,
          }))}
        />
        <Link
          href="/guide"
          className="self-center font-medium underline underline-offset-4"
        >
          {t("fullGuide")}
        </Link>
      </div>
    </Details>
  );
}
