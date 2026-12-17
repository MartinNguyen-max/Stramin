import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { useLocale, useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";
import { Details } from "@/components/ui/details";
import { GuideImage } from "@/features/guide/components/guide-image";
import type { GuideImageId } from "@/features/guide/images";
import { garminExportUrl, STRAVA_EXPORT_URL } from "@/features/guide/links";
import { Link } from "@/i18n/navigation";
import { pageAlternates } from "@/lib/site";

const OVERVIEW = [
  { key: "order", image: "strava-order" },
  { key: "upload", image: "upload" },
  { key: "connect", image: "connect" },
] as const satisfies { key: string; image: GuideImageId }[];

const WHY = ["sevenDays", "noArchive", "subscription", "cap"] as const;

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
 * How Stramin gets your data (UI_SPEC §9, DATA-1): the three steps with a picture each, then Strava's
 * and Garmin's export steps and "Why is it done this way?", each folded so the page stays short.
 */
export default function GuidePage() {
  const t = useTranslations("Guide");
  const locale = useLocale();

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
          {OVERVIEW.map(({ key, image }, index) => (
            <StepCard
              key={key}
              number={index + 1}
              title={t(`overview.${key}.title`)}
              text={t(`overview.${key}.text`)}
              image={image}
            />
          ))}
        </ol>

        <div className="grid items-center gap-4 rounded-2xl border bg-card p-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div className="flex flex-col items-start gap-3">
            <h2 className="font-semibold">{t("overview.result.title")}</h2>
            <p className="text-sm text-muted-foreground">
              {t("overview.result.text")}
            </p>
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
          </div>
          <GuideImage id="calendar" sizes="(min-width: 640px) 480px, 100vw" />
        </div>

        <div className="flex flex-col gap-3">
          <SourceSection
            id="strava"
            title={t("strava.title")}
            summary={t("strava.summary")}
            open={t("strava.open")}
            href={STRAVA_EXPORT_URL}
            steps={[
              {
                title: t("strava.steps.order.title"),
                text: t("strava.steps.order.text"),
                image: "strava-order",
              },
              {
                title: t("strava.steps.email.title"),
                text: t("strava.steps.email.text"),
                image: "email",
              },
              {
                title: t("strava.steps.upload.title"),
                text: t("strava.steps.upload.text"),
                image: "upload",
              },
            ]}
          />
          <SourceSection
            id="garmin"
            title={t("garmin.title")}
            summary={t("garmin.summary")}
            open={t("garmin.open")}
            href={garminExportUrl(locale)}
            steps={[
              {
                title: t("garmin.steps.order.title"),
                text: t("garmin.steps.order.text"),
                image: "garmin-order",
              },
              {
                title: t("garmin.steps.email.title"),
                text: t("garmin.steps.email.text"),
                image: "email",
              },
              {
                title: t("garmin.steps.upload.title"),
                text: t("garmin.steps.upload.text"),
                image: "upload",
              },
            ]}
          />
          <Folded id="why" title={t("why.title")} summary={t("why.summary")}>
            <ul className="flex list-disc flex-col gap-2 pl-5 text-sm text-muted-foreground">
              {WHY.map((key) => (
                <li key={key}>{t(`why.${key}`)}</li>
              ))}
            </ul>
            <p className="text-sm">{t("why.conclusion")}</p>
          </Folded>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

/** A numbered step with its picture. */
function StepCard({
  number,
  title,
  text,
  image,
}: {
  number: number;
  title: string;
  text: string;
  image: GuideImageId;
}) {
  return (
    <li className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
      <GuideImage id={image} />
      <div className="flex gap-3">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
          {number}
        </span>
        <div className="flex flex-col gap-1">
          <h3 className="font-semibold">{title}</h3>
          <p className="text-sm text-muted-foreground">{text}</p>
        </div>
      </div>
    </li>
  );
}

/** A section that shows only its title and one line until it's opened. */
function Folded({
  id,
  title,
  summary,
  children,
}: {
  id: string;
  title: string;
  summary: string;
  children: ReactNode;
}) {
  return (
    <Details id={id} className="group scroll-mt-20 rounded-2xl border bg-card">
      <summary className="flex cursor-pointer list-none flex-col gap-0.5 p-5 [&::-webkit-details-marker]:hidden">
        <h2 className="font-semibold">
          <span
            aria-hidden
            className="mr-2 inline-block text-muted-foreground transition-transform group-open:rotate-90"
          >
            ›
          </span>
          {title}
        </h2>
        <p className="pl-5 text-sm text-muted-foreground">{summary}</p>
      </summary>
      <div className="flex flex-col gap-4 border-t p-5">{children}</div>
    </Details>
  );
}

/** Strava's or Garmin's export steps: a button to their page, then a picture per step. */
function SourceSection({
  id,
  title,
  summary,
  open,
  href,
  steps,
}: {
  id: string;
  title: string;
  summary: string;
  open: string;
  href: string;
  steps: { title: string; text: string; image: GuideImageId }[];
}) {
  return (
    <Folded id={id} title={title} summary={summary}>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonVariants({
          variant: "outline",
          size: "lg",
          className: "self-start",
        })}
      >
        {open}
        <ExternalLink aria-hidden />
      </a>
      <ol className="grid gap-4 sm:grid-cols-3">
        {steps.map((step, index) => (
          <StepCard
            key={step.title}
            number={index + 1}
            title={step.title}
            text={step.text}
            image={step.image}
          />
        ))}
      </ol>
    </Folded>
  );
}
