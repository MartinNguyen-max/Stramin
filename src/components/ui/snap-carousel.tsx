"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * A sideways carousel built on native scroll snapping, no library (owner feedback 2026-12-05): swipe on
 * a phone, arrows and dots on a PC. Used by the landing slideshow and the guide's step carousel
 * (DATA-4). Put `track` on the scrolling list; its children are the slides.
 */
export function useSnapCarousel<T extends HTMLElement = HTMLUListElement>() {
  const track = useRef<T>(null);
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

  return { track, active, go };
}

/** A round ‹ or › button. */
export function CarouselArrow({
  direction,
  label,
  disabled,
  onClick,
  className,
}: {
  direction: "previous" | "next";
  label: string;
  disabled: boolean;
  onClick: () => void;
  className?: string;
}) {
  const Icon = direction === "previous" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-full border bg-background transition-colors hover:bg-muted disabled:opacity-40",
        className,
      )}
    >
      <Icon className="size-5" />
    </button>
  );
}

/** One dot per slide; the current one is a short bar. */
export function CarouselDots({
  labels,
  active,
  onSelect,
  className,
}: {
  /** One label per slide, for screen readers. */
  labels: string[];
  active: number;
  onSelect: (index: number) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex justify-center gap-1.5", className)}>
      {labels.map((label, index) => (
        <button
          // Labels can repeat; the position can't.
          // biome-ignore lint/suspicious/noArrayIndexKey: the dots never reorder
          key={index}
          type="button"
          aria-label={label}
          aria-current={index === active}
          onClick={() => onSelect(index)}
          className={cn(
            "h-1.5 rounded-full transition-all",
            index === active
              ? "w-5 bg-foreground"
              : "w-1.5 bg-foreground/25 hover:bg-foreground/50",
          )}
        />
      ))}
    </div>
  );
}

/** The scrolling list's classes: snapping, no scrollbar. */
export const SNAP_TRACK =
  "flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
