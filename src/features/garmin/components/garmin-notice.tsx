import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

const CODES = ["connected", "denied", "failed", "taken", "permission"] as const;
type Code = (typeof CODES)[number];

/** Shown after "Connect Garmin" (the callback adds `?garmin=<code>`). */
export function GarminNotice({
  code,
}: {
  code: string | string[] | undefined;
}) {
  const t = useTranslations("Garmin.notice");
  const value = Array.isArray(code) ? code[0] : code;
  if (!value || !(CODES as readonly string[]).includes(value)) return null;
  const ok = value === "connected";
  return (
    <p
      role={ok ? "status" : "alert"}
      className={cn(
        "rounded-2xl border px-4 py-3 text-sm",
        ok
          ? "border-zone-2/40 bg-zone-2/5"
          : "border-destructive/40 bg-destructive/5",
      )}
    >
      {t(value as Code)}
    </p>
  );
}
