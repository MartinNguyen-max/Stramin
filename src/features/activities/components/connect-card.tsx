import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { ConnectGarminButton } from "@/features/garmin/components/connect-garmin-button";
import { ConnectStravaButton } from "@/features/strava/components/connect-strava-button";
import { Link } from "@/i18n/navigation";

/** Shown instead of the calendar when there is no training data yet: connect Garmin or Strava, or upload. */
export function ConnectCard({ next = "/home" }: { next?: string }) {
  const t = useTranslations("Home");
  return (
    <section className="flex flex-col items-start gap-4 rounded-2xl border bg-card p-6">
      <h2 className="text-lg font-semibold">{t("connect.title")}</h2>
      <p className="text-sm text-muted-foreground">{t("connect.text")}</p>
      <div className="flex flex-wrap gap-3">
        <ConnectGarminButton next={next} />
        <ConnectStravaButton next={next} />
        <Link
          href="/upload"
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          {t("connect.upload")}
        </Link>
      </div>
    </section>
  );
}
