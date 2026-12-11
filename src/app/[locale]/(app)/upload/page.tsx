import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { getCurrentUser } from "@/features/auth/current-user";
import { getPreferences } from "@/features/profile/data";
import { ManualWorkout } from "@/features/uploads/components/manual-workout";
import { RemoveUploads } from "@/features/uploads/components/remove-uploads";
import { UploadFiles } from "@/features/uploads/components/upload-files";
import { countUploads } from "@/features/uploads/store";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Upload");
  return { title: `${t("title")} · Stramin` };
}

/**
 * Upload workouts (UI_SPEC §8, CON-10, CON-11): a data export or single files, or one workout typed in by
 * hand. The same workout from several sources is shown once (CON-9).
 */
export default function UploadPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 motion-safe:animate-pulse">
          <div className="h-8 w-48 rounded-lg bg-muted" />
          <div className="h-56 rounded-2xl bg-muted" />
          <div className="h-72 rounded-2xl bg-muted" />
        </div>
      }
    >
      <UploadContent />
    </Suspense>
  );
}

async function UploadContent() {
  const t = await getTranslations("Upload");
  const user = await getCurrentUser();
  const locale = (await getLocale()) as "en" | "da";
  const [{ units, timeZone }, count] = await Promise.all([
    getPreferences(user, locale),
    countUploads(user.id).catch((error) => {
      console.error("[uploads] count unavailable", error);
      return 0;
    }),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("intro")}</p>
      </div>

      <section className="flex flex-col gap-4 rounded-2xl border bg-card p-6">
        <div className="flex flex-col gap-1">
          <h2 className="font-semibold">{t("files.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("files.text")}</p>
        </div>
        <UploadFiles timeZone={timeZone} />
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">
            {t("where.title")}
          </summary>
          <ul className="mt-2 flex list-disc flex-col gap-2 pl-5 text-muted-foreground">
            <li>{t("where.strava")}</li>
            <li>
              {t("where.garmin")}{" "}
              <Link href="/guide" className="underline underline-offset-4">
                {t("where.garminGuide")}
              </Link>
            </li>
            <li>{t("where.single")}</li>
          </ul>
        </details>
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border bg-card p-6">
        <div className="flex flex-col gap-1">
          <h2 className="font-semibold">{t("manual.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("manual.text")}</p>
        </div>
        <ManualWorkout timeZone={timeZone} units={units} />
      </section>

      {count > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl border bg-card p-6">
          <h2 className="font-semibold">{t("remove.title")}</h2>
          <RemoveUploads count={count} />
        </section>
      )}
    </div>
  );
}
