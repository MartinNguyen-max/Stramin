"use client";

import { CircleCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";

/** Seconds the success message stays before the calendar opens (owner feedback 2026-12-11). */
export const REDIRECT_SECONDS = 3;

/**
 * A clear "uploaded" message, then the calendar on the month of the workout, so the user sees it is there.
 * Without `autoRedirect` (e.g. some files could not be read) it waits for the button instead.
 */
export function UploadSuccess({
  title,
  children,
  month,
  autoRedirect = true,
}: {
  title: string;
  children?: React.ReactNode;
  /** The month to open, "YYYY-MM". */
  month: string;
  autoRedirect?: boolean;
}) {
  const t = useTranslations("Upload.success");
  const router = useRouter();
  const [left, setLeft] = useState(REDIRECT_SECONDS);

  const openCalendar = () =>
    router.push({ pathname: "/home", query: { view: "1m", month } });

  useEffect(() => {
    if (!autoRedirect) return;
    if (left <= 0) {
      router.push({ pathname: "/home", query: { view: "1m", month } });
      return;
    }
    const timer = setTimeout(() => setLeft((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [autoRedirect, left, month, router]);

  return (
    <output className="flex flex-col gap-3 rounded-2xl border border-zone-2/40 bg-zone-2/10 p-4 text-sm">
      <div className="flex items-center gap-2">
        <CircleCheck aria-hidden className="size-6 shrink-0 text-zone-2" />
        <p className="text-base font-semibold">{title}</p>
      </div>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" size="sm" onClick={openCalendar}>
          {t("open")}
        </Button>
        {autoRedirect && (
          <span className="text-muted-foreground">
            {t("redirect", { seconds: Math.max(left, 0) })}
          </span>
        )}
      </div>
    </output>
  );
}
