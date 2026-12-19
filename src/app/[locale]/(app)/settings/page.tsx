import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { InfoTip } from "@/components/ui/info-tip";
import { getGarminStatus, getStravaStatus } from "@/features/activities/data";
import { signOut } from "@/features/auth/actions";
import { NameForm } from "@/features/auth/components/name-form";
import { getCurrentUser } from "@/features/auth/current-user";
import { ConnectGarminButton } from "@/features/garmin/components/connect-garmin-button";
import { GarminNotice } from "@/features/garmin/components/garmin-notice";
import { GarminSettings } from "@/features/garmin/components/garmin-settings";
import { ExportLink } from "@/features/guide/components/export-link";
import { garminExportUrl, STRAVA_EXPORT_URL } from "@/features/guide/links";
import { SettingsForm } from "@/features/profile/components/settings-form";
import { SourceForm } from "@/features/profile/components/source-form";
import { getOrCreateProfile } from "@/features/profile/data";
import type { Settings } from "@/features/profile/schemas";
import { ConnectStravaButton } from "@/features/strava/components/connect-strava-button";
import { StravaSettings } from "@/features/strava/components/strava-settings";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Settings");
  return { title: `${t("title")} · Stramin` };
}

/** Settings (UI_SPEC §7): preferences, connections and account. */
export default function SettingsPage({
  searchParams,
}: PageProps<"/[locale]/settings">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 motion-safe:animate-pulse">
          <div className="h-8 w-48 rounded-lg bg-muted" />
          <div className="h-80 rounded-2xl bg-muted" />
          <div className="h-48 rounded-2xl bg-muted" />
        </div>
      }
    >
      <SettingsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SettingsContent({
  searchParams,
}: {
  searchParams: PageProps<"/[locale]/settings">["searchParams"];
}) {
  const t = await getTranslations("Settings");
  const tApp = await getTranslations("App");
  const user = await getCurrentUser();
  const locale = (await getLocale()) as Settings["locale"];

  const params = await searchParams;
  const [strava, garmin, profile] = await Promise.all([
    getStravaStatus(user.id),
    getGarminStatus(user.id),
    getOrCreateProfile(user, locale).catch((error) => {
      console.error("[settings] profile unavailable", error);
      return null;
    }),
  ]);
  const databaseAvailable = profile !== null;
  // The language shown is the page's own (the URL), which is what the user sees.
  const initial: Settings = {
    units: profile?.units ?? "metric",
    weekStart: profile?.weekStart ?? "monday",
    locale,
    timeZone: profile?.timeZone ?? null,
    dataSource: profile?.dataSource ?? "garmin",
    nameSource: profile?.nameSource ?? "strava",
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
      <GarminNotice code={params.garmin} />

      <section className="flex flex-col gap-4 rounded-2xl border bg-card p-6">
        <h2 className="font-semibold">{t("preferences")}</h2>
        {databaseAvailable ? (
          <SettingsForm
            // New values from the server (e.g. after a save) start the form fresh.
            key={`${initial.units}-${initial.weekStart}-${initial.locale}-${initial.timeZone}`}
            initial={initial}
          />
        ) : (
          <p className="text-sm text-destructive">{t("databaseUnavailable")}</p>
        )}
      </section>

      <section
        id="connections"
        aria-labelledby="connections-title"
        className="flex scroll-mt-20 flex-col gap-4 rounded-2xl border bg-card p-6"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="connections-title" className="font-semibold">
            {t("connections.title")}
          </h2>
          <InfoTip label={t("connections.infoLabel")}>
            {t("connections.info")}
          </InfoTip>
        </div>
        {/* Why, and the very short guide (DATA-5, owner feedback 2026-12-19). */}
        <div className="flex flex-col gap-2 text-sm">
          <p className="text-muted-foreground">{t("connections.why")}</p>
          <ol className="flex flex-col gap-1.5">
            <Step number={1}>
              {t.rich("connections.steps.order", {
                strava: (chunks) => (
                  <ExportLink href={STRAVA_EXPORT_URL}>{chunks}</ExportLink>
                ),
                garmin: (chunks) => (
                  <ExportLink href={garminExportUrl(locale)}>
                    {chunks}
                  </ExportLink>
                ),
              })}
            </Step>
            <Step number={2}>
              {t.rich("connections.steps.upload", {
                link: (chunks) => (
                  <Link
                    href="/upload"
                    className="font-medium underline underline-offset-4"
                  >
                    {chunks}
                  </Link>
                ),
              })}
            </Step>
            <Step number={3}>{t("connections.steps.connect")}</Step>
          </ol>
        </div>
        <ul className="flex flex-col gap-3 text-sm">
          <li className="flex flex-col gap-2">
            <span className="font-medium">Strava</span>
            {strava.connected ? (
              <StravaSettings status={strava} />
            ) : (
              <ConnectStravaButton next="/settings" className="self-start" />
            )}
          </li>
          <li className="flex flex-col gap-2 border-t pt-3">
            <span className="font-medium">Garmin</span>
            {garmin.connected ? (
              <GarminSettings status={garmin} />
            ) : (
              <ConnectGarminButton next="/settings" className="self-start" />
            )}
          </li>
        </ul>
      </section>

      {/* Workouts from several sources (SET-8): the user decides whose data and name show. */}
      <section
        aria-labelledby="sources"
        className="flex flex-col gap-4 rounded-2xl border bg-card p-6"
      >
        <div className="flex flex-col gap-1">
          <h2 id="sources" className="font-semibold">
            {t("sources.title")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("sources.text")}</p>
        </div>
        {databaseAvailable ? (
          <SourceForm
            key={`${initial.dataSource}-${initial.nameSource}`}
            initial={{
              dataSource: initial.dataSource,
              nameSource: initial.nameSource,
            }}
          />
        ) : (
          <p className="text-sm text-destructive">{t("databaseUnavailable")}</p>
        )}
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border bg-card p-6 text-sm">
        <h2 className="font-semibold">{t("account.title")}</h2>
        <NameForm initial={user.name} />
        <p className="text-muted-foreground">
          {t("account.email")}: {user.email}
        </p>
        <form action={signOut} className="border-t pt-4">
          <input type="hidden" name="locale" value={locale} />
          <button
            type="submit"
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            {tApp("logout")}
          </button>
        </form>
      </section>
    </div>
  );
}

/** A numbered step of the short guide: the number in a small circle, then the text. */
function Step({ number, children }: { number: number; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
        {number}
      </span>
      <span>{children}</span>
    </li>
  );
}
