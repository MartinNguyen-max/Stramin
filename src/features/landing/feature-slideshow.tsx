"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import {
  CarouselArrow,
  CarouselDots,
  SNAP_TRACK,
  useSnapCarousel,
} from "@/components/ui/snap-carousel";
import { cn } from "@/lib/utils";

export type FeatureSlide = {
  id: string;
  title: string;
  text: string;
  /** The real app part with example data. Only to look at: it can't be clicked or focused. */
  screen: ReactNode;
  /** The width the screen is laid out at on a PC, before it's scaled down to fit the slide. */
  width: number;
  /** The same on a phone, where the app parts use their phone layout. */
  phoneWidth?: number;
};

/** Phones lay the screens out narrower, in the app's phone layout (Tailwind's `md`). */
const PC_QUERY = "(min-width: 768px)";
const PHONE_WIDTH = 400;

/**
 * The landing page's features as a slideshow (owner feedback 2026-12-05): swipe sideways on a phone,
 * arrows and dots on a PC (`useSnapCarousel`, shared with the guide's steps). Each slide is a small picture of the
 * real app (in the page's language) and one short line.
 */
export function FeatureSlideshow({ slides }: { slides: FeatureSlide[] }) {
  const t = useTranslations("Landing.features");
  const { track, active, go } = useSnapCarousel();
  const last = slides.length - 1;

  return (
    <section aria-label={t("title")} className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-4">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {t("title")}
        </h2>
        <div className="hidden gap-2 md:flex">
          <CarouselArrow
            direction="previous"
            label={t("previous")}
            disabled={active === 0}
            onClick={() => go(active - 1)}
          />
          <CarouselArrow
            direction="next"
            label={t("next")}
            disabled={active === last}
            onClick={() => go(active + 1)}
          />
        </div>
      </div>

      <ul
        ref={track}
        className={cn(
          SNAP_TRACK,
          "-mx-4 gap-4 scroll-px-4 px-4 pb-2 sm:-mx-6 sm:scroll-px-6 sm:px-6",
        )}
      >
        {slides.map((slide, index) => (
          <li
            key={slide.id}
            aria-label={`${index + 1} / ${slides.length}`}
            className="flex w-[85%] shrink-0 snap-start flex-col gap-3 sm:w-[60%] md:w-[calc((100%-1rem)/2)]"
          >
            <ScaledScreen
              width={slide.width}
              phoneWidth={slide.phoneWidth ?? PHONE_WIDTH}
            >
              {slide.screen}
            </ScaledScreen>
            <div className="flex flex-col gap-1 px-1">
              <h3 className="font-semibold">{slide.title}</h3>
              <p className="text-sm text-muted-foreground">{slide.text}</p>
            </div>
          </li>
        ))}
      </ul>

      <CarouselDots
        labels={slides.map((slide) => slide.title)}
        active={active}
        onSelect={go}
      />
    </section>
  );
}

/**
 * A fixed-height "screen" showing a part of the app laid out at `width` px (`phoneWidth` on phones),
 * scaled down to fit. It's inert: nothing in it can be clicked, focused or read out (the slide's text
 * says what it shows).
 */
function ScaledScreen({
  width,
  phoneWidth,
  children,
}: {
  width: number;
  phoneWidth: number;
  children: ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<{ width: number; scale: number }>();

  useLayoutEffect(() => {
    const element = frame.current;
    if (!element) return;
    const pc = window.matchMedia(PC_QUERY);
    const update = () => {
      const layoutWidth = pc.matches ? width : phoneWidth;
      setLayout({
        width: layoutWidth,
        scale: Math.min(1, element.clientWidth / layoutWidth),
      });
    };
    const observer = new ResizeObserver(update);
    observer.observe(element);
    pc.addEventListener("change", update);
    return () => {
      observer.disconnect();
      pc.removeEventListener("change", update);
    };
  }, [width, phoneWidth]);

  return (
    <div
      ref={frame}
      className="relative h-72 overflow-hidden rounded-2xl border bg-background shadow-sm md:h-80"
    >
      <div
        inert
        aria-hidden
        className="pointer-events-none origin-top-left select-none p-4"
        style={{
          width: layout?.width ?? width,
          transform: `scale(${layout?.scale ?? 0})`,
          visibility: layout ? undefined : "hidden",
        }}
      >
        {children}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-linear-to-t from-background to-transparent" />
    </div>
  );
}
