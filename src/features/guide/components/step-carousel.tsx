"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import {
  CarouselArrow,
  CarouselDots,
  SNAP_TRACK,
  useSnapCarousel,
} from "@/components/ui/snap-carousel";
import { cn } from "@/lib/utils";

export type GuideStep = { id: string; text: string; image: ReactNode };

/**
 * The data flow in small steps (DATA-4): one picture and one sentence at a time, swipe on a phone,
 * arrows on a PC, dots under it. Kept small: the picture is at most 20 rem wide.
 */
export function StepCarousel({ steps }: { steps: GuideStep[] }) {
  const t = useTranslations("DataFlow");
  const { track, active, go } = useSnapCarousel();
  const last = steps.length - 1;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <CarouselArrow
          direction="previous"
          label={t("previous")}
          disabled={active === 0}
          onClick={() => go(active - 1)}
          className="hidden md:grid"
        />
        <ul ref={track} className={cn(SNAP_TRACK, "min-w-0 flex-1")}>
          {steps.map((step, index) => (
            <li
              key={step.id}
              aria-label={t("stepOf", { step: index + 1, total: steps.length })}
              className="flex w-full shrink-0 snap-start flex-col items-center gap-2 px-1"
            >
              <div className="w-full max-w-xs">{step.image}</div>
              <p className="max-w-xs text-center text-sm">
                <span className="font-semibold">{index + 1}.</span> {step.text}
              </p>
            </li>
          ))}
        </ul>
        <CarouselArrow
          direction="next"
          label={t("next")}
          disabled={active === last}
          onClick={() => go(active + 1)}
          className="hidden md:grid"
        />
      </div>
      <CarouselDots
        labels={steps.map((_, index) =>
          t("stepOf", { step: index + 1, total: steps.length }),
        )}
        active={active}
        onSelect={go}
      />
    </div>
  );
}
