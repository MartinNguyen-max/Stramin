"use client";

import { CircleCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/**
 * A clear "uploaded" message with a button to the calendar on the month of the workout. The user stays on
 * Upload until they choose to go (owner feedback 2026-12-17: the automatic jump to Home was too much).
 */
export function UploadSuccess({
  title,
  children,
  month,
}: {
  title: string;
  children?: React.ReactNode;
  /** The month to open, "YYYY-MM". */
  month: string;
}) {
  const t = useTranslations("Upload.success");
  return (
    <output className="flex flex-col gap-3 rounded-2xl border border-zone-2/40 bg-zone-2/10 p-4 text-sm">
      <div className="flex items-center gap-2">
        <CircleCheck aria-hidden className="size-6 shrink-0 text-zone-2" />
        <p className="text-base font-semibold">{title}</p>
      </div>
      {children}
      <Link
        href={{ pathname: "/home", query: { view: "1m", month } }}
        className={buttonVariants({ size: "sm", className: "self-start" })}
      >
        {t("open")}
      </Link>
    </output>
  );
}
