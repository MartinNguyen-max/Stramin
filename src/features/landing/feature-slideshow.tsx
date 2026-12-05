"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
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
 * arrows and dots on a PC. Native scroll snapping, no library. Each slide is a small picture of the
 * real app (in the page's language) and one short line.
 */
export function FeatureSlideshow({ slides }: { slides: FeatureSlide[] }) {
  const t = useTranslations("Landing.features");
  const track = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);

  // The slide nearest the track's left edge counts as the current one.
  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const update = () => {
      const items = [...element.children] as HTMLElement[];
      const left = element.scrollLeft;
      let best = 0;
      items.forEach((item, index) => {
        const distance = Math.abs(item.offsetLeft - element.offsetLeft - left);
        const bestDistance = Math.abs(
          items[best].offsetLeft - element.offsetLeft - left,
        );
        if (distance < bestDistance) best = index;
      });
      setActive(best);
    };
    element.addEventListener("scroll", update, { passive: true });
    return () => element.removeEventListener("scroll", update);
  }, []);

  const go = (index: number) => {
    const element = track.current;
    const item = element?.children[index] as HTMLElement | undefined;
    if (!element || !item) return;
    element.scrollTo({
      left: item.offsetLeft - element.offsetLeft,
      behavior: "smooth",
    });
  };
  const last = slides.length - 1;

  return (
    <section aria-label={t("title")} className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-4">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {t("title")}
        </h2>
        <div className="hidden gap-2 md:flex">
          <ArrowButton
            label={t("previous")}
            disabled={active === 0}
            onClick={() => go(active - 1)}
          >
            <ChevronLeft className="size-5" />
          </ArrowButton>
          <ArrowButton
            label={t("next")}
            disabled={active === last}
            onClick={() => go(active + 1)}
          >
            <ChevronRight className="size-5" />
          </ArrowButton>
        </div>
      </div>

      <ul
        ref={track}
        className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-2 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 [&::-webkit-scrollbar]:hidden"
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

      <div className="flex justify-center gap-1.5">
        {slides.map((slide, index) => (
          <button
            key={slide.id}
            type="button"
            aria-label={slide.title}
            aria-current={index === active}
            onClick={() => go(index)}
            className={cn(
              "h-1.5 rounded-full transition-all",
              index === active
                ? "w-5 bg-foreground"
                : "w-1.5 bg-foreground/25 hover:bg-foreground/50",
            )}
          />
        ))}
      </div>
    </section>
  );
}

function ArrowButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-9 place-items-center rounded-full border bg-background transition-colors hover:bg-muted disabled:opacity-40"
    >
      {children}
    </button>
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
