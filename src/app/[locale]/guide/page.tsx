import type { Metadata } from "next";
import { useLocale, useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";
import { Details } from "@/components/ui/details";
import { ExportLink } from "@/features/guide/components/export-link";
import { GuideImage } from "@/features/guide/components/guide-image";
import type { GuideImageId } from "@/features/guide/images";
import { garminExportUrl, STRAVA_EXPORT_URL } from "@/features/guide/links";
import { Link } from "@/i18n/navigation";
import { pageAlternates } from "@/lib/site";

const STEPS = [
  { key: "order", image: "strava-order" },
  { key: "upload", image: "upload" },
  { key: "connect", image: "connect" },
] as const satisfies { key: string; image: GuideImageId }[];

const WHY = ["subscription", "sevenDays", "garmin"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Guide");
  const locale = await getLocale();
  return {
    title: `${t("title")} · Stramin`,
    description: t("intro"),
    alternates: pageAlternates(locale, "/guide"),
  };
}

/**
 * How Stramin gets your data (UI_SPEC §9, DATA-1), kept very short (owner feedback 2026-12-19): one
 * line on why, the three steps with a picture each (step 1 links to Strava's and Garmin's export
 * pages), and "Why is it done this way?" folded.
 */
export default function GuidePage() {
  const t = useTranslations("Guide");
  const locale = useLocale();
  const exportLinks = {
    strava: (chunks: ReactNode) => (
      <ExportLink href={STRAVA_EXPORT_URL}>{chunks}</ExportLink>
    ),
    garmin: (chunks: ReactNode) => (
      <ExportLink href={garminExportUrl(locale)}>{chunks}</ExportLink>
    ),
  };

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-4 pt-8 pb-20 sm:px-6">
        <div className="flex flex-col gap-4">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {t("title")}
          </h1>
          <p className="max-w-2xl text-muted-foreground">{t("intro")}</p>
        </div>

        <ol className="grid gap-4 sm:grid-cols-3">
          {STEPS.map(({ key, image }, index) => (
            <li
              key={key}
              className="flex flex-col gap-3 rounded-2xl border bg-card p-4"
            >
              <GuideImage id={image} />
              <div className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                  {index + 1}
                </span>
                <div className="flex flex-col gap-1">
                  <h2 className="font-semibold">{t(`steps.${key}.title`)}</h2>
                  <p className="text-sm text-muted-foreground">
                    {t.rich(`steps.${key}.text`, exportLinks)}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ol>

        <div className="flex flex-wrap gap-3">
          <Link href="/signup" className={buttonVariants({ size: "lg" })}>
            {t("signup")}
          </Link>
          <Link
            href="/upload"
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            {t("openUpload")}
          </Link>
        </div>

        <Details
          id="why"
          className="group scroll-mt-20 rounded-2xl border bg-card"
        >
          <summary className="flex cursor-pointer list-none flex-col gap-0.5 p-5 [&::-webkit-details-marker]:hidden">
            <h2 className="font-semibold">
              <span
                aria-hidden
                className="mr-2 inline-block text-muted-foreground transition-transform group-open:rotate-90"
              >
                ›
              </span>
              {t("why.title")}
            </h2>
            <p className="pl-5 text-sm text-muted-foreground">
              {t("why.summary")}
            </p>
          </summary>
          <div className="flex flex-col gap-3 border-t p-5 text-sm">
            <ul className="flex list-disc flex-col gap-2 pl-5 text-muted-foreground">
              {WHY.map((key) => (
                <li key={key}>{t(`why.${key}`)}</li>
              ))}
            </ul>
            <p>{t("why.conclusion")}</p>
          </div>
        </Details>
      </main>
      <SiteFooter />
    </>
  );
}
