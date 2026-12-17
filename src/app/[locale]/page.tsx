import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getLocale } from "next-intl/server";
import { Suspense } from "react";
import { ZoneSpinner } from "@/components/brand/zone-spinner";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";
import { FeatureSlides, HeroDevices } from "@/features/landing/showcase";
import { Link } from "@/i18n/navigation";
import { pageAlternates } from "@/lib/site";
import { cn } from "@/lib/utils";

/** Home: its own canonical address and language versions (see lib/site.ts). */
export async function generateMetadata(): Promise<Metadata> {
  return { alternates: pageAlternates(await getLocale(), "") };
}

/**
 * Public landing page (UI_SPEC §1): what Stramin is, shown with the real app and example data
 * (owner feedback L1). Kept as clean as possible (owner feedback 2026-12-05): the hero, the app and
 * the feature slideshow, then one short line on where the data comes from (DATA-2); the privacy promise
 * is one line in the footer. The text is static; the screens stream in.
 */
export default function LandingPage() {
  const t = useTranslations("Landing");

  return (
    <>
      <SiteHeader wide />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-20 px-4 pt-10 pb-24 sm:px-6 sm:pt-16">
        {/* Hero */}
        <section className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <div className="flex flex-col items-start gap-6">
            <h1 className="max-w-2xl text-4xl font-bold tracking-tight sm:text-6xl">
              {t("hero.title")}
            </h1>
            <p className="max-w-xl text-lg text-muted-foreground">
              {t("hero.subtitle")}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/login"
                className={cn(buttonVariants({ size: "lg" }), "px-6")}
              >
                {t("hero.login")}
              </Link>
              <Link
                href="/signup"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "px-5",
                )}
              >
                {t("hero.signup")}
              </Link>
            </div>
            <Link
              href="/demo"
              className="text-sm font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              {t("hero.demo")}
            </Link>
          </div>
          {/* Home on PC and phone (on phones only the phone). */}
          <Suspense fallback={<ShowcaseSpinner />}>
            <HeroDevices />
          </Suspense>
        </section>

        {/* The main features, one slide each (owner feedback 2026-12-05). */}
        <Suspense fallback={<ShowcaseSpinner />}>
          <FeatureSlides />
        </Suspense>

        {/* Where the data comes from, right under the slideshow (DATA-2). Plain text in the normal
            size: Strava's and Garmin's brand rules ("Compatible with Strava", "Garmin Connect™"). */}
        <section
          aria-labelledby="sources"
          className="-mt-10 flex flex-col items-start gap-3 rounded-2xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
        >
          <div className="flex flex-col gap-1">
            <h2 id="sources" className="font-semibold">
              {t("sources.title")}
            </h2>
            <p className="text-sm text-muted-foreground">{t("sources.text")}</p>
          </div>
          <Link
            href="/guide"
            className={cn(buttonVariants({ variant: "outline" }), "shrink-0")}
          >
            {t("sources.button")}
          </Link>
        </section>
      </main>

      <SiteFooter wide />
    </>
  );
}

function ShowcaseSpinner() {
  const t = useTranslations("Demo");
  return (
    <div className="flex justify-center py-16">
      <ZoneSpinner size={64} label={t("loading")} />
    </div>
  );
}
