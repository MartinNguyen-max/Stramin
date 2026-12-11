import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/**
 * "Connect Garmin" (CON-7). A plain link: the route starts the OAuth flow.
 * TODO (release): follow Garmin's brand guidelines for the button (M11 release checklist).
 */
export function ConnectGarminButton({
  next = "/home",
  className,
}: {
  next?: string;
  className?: string;
}) {
  const t = useTranslations("Garmin");
  return (
    <a
      href={`/api/garmin/connect?next=${encodeURIComponent(next)}`}
      className={cn(
        "inline-flex h-10 items-center justify-center rounded-lg bg-foreground px-4 text-sm font-semibold text-background transition-opacity hover:opacity-90",
        className,
      )}
    >
      {t("connect")}
    </a>
  );
}
