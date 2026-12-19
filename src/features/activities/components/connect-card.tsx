import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { ConnectGarminButton } from "@/features/garmin/components/connect-garmin-button";
import { ConnectStravaButton } from "@/features/strava/components/connect-strava-button";
import { Link } from "@/i18n/navigation";

/**
 * Shown instead of the calendar when there is no training data yet (DATA-4): one line with a link to
 * the short guide in Settings → Connections, then Upload your history (first, the default way in),
 * Connect Garmin Connect and Strava.
 */
export function ConnectCard({ next = "/home" }: { next?: string }) {
  const t = useTranslations("Home");
  return (
    <section className="flex flex-col gap-4 rounded-2xl border bg-card p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{t("connect.title")}</h2>
        <p className="text-sm text-muted-foreground">
          {t("connect.text")}{" "}
          <Link
            href="/settings#connections"
            className="font-medium text-foreground underline underline-offset-4"
          >
            {t("connect.howTo")}
          </Link>
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href="/upload" className={buttonVariants({ size: "lg" })}>
          {t("connect.upload")}
        </Link>
        <ConnectGarminButton next={next} />
        <ConnectStravaButton next={next} />
      </div>
    </section>
  );
}
