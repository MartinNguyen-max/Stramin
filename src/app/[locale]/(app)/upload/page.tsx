import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { getGarminStatus } from "@/features/activities/data";
import { getCurrentUser } from "@/features/auth/current-user";
import { ConnectGarminButton } from "@/features/garmin/components/connect-garmin-button";
import { DataFlowInfo } from "@/features/guide/components/data-flow-info";
import { getPreferences } from "@/features/profile/data";
import { ManualWorkout } from "@/features/uploads/components/manual-workout";
import { RemoveUploads } from "@/features/uploads/components/remove-uploads";
import { UploadFiles } from "@/features/uploads/components/upload-files";
import {
  NewWorkouts,
  UploadHistory,
} from "@/features/uploads/components/upload-history";
import { UploadList } from "@/features/uploads/components/upload-list";
import { countUploads, listUploads } from "@/features/uploads/store";

/** The list shows this many at first and loads more as it scrolls (CON-12). */
const FIRST_UPLOADS = 6;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Upload");
  return { title: `${t("title")} · Stramin` };
}

/**
 * Upload workouts (UI_SPEC §8, CON-10, CON-11, DATA-3): how to order the Strava or Garmin export, the
 * drop zone, then connect Garmin Connect for new workouts; or one workout typed in by hand. The same
 * workout from several sources is shown once (CON-9). Last, the user's uploads, each one undoable (CON-12).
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
  const [{ units, timeZone }, count, garmin, uploads] = await Promise.all([
    getPreferences(user, locale),
    countUploads(user.id).catch((error) => {
      console.error("[uploads] count unavailable", error);
      return 0;
    }),
    getGarminStatus(user.id),
    listUploads(user.id, FIRST_UPLOADS + 1).catch((error) => {
      console.error("[uploads] list unavailable", error);
      return [];
    }),
  ]);
  const shown = uploads.slice(0, FIRST_UPLOADS);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("intro")}</p>
      </div>

      <DataFlowInfo />
      <UploadHistory dropZone={<UploadFiles timeZone={timeZone} />} />
      <NewWorkouts
        connected={garmin.connected}
        connect={<ConnectGarminButton next="/upload" />}
      />

      <section className="flex flex-col gap-4 rounded-2xl border bg-card p-6">
        <div className="flex flex-col gap-1">
          <h2 className="font-semibold">{t("manual.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("manual.text")}</p>
        </div>
        <ManualWorkout timeZone={timeZone} units={units} />
      </section>

      {count > 0 && (
        <section
          aria-labelledby="your-uploads"
          className="flex flex-col gap-4 rounded-2xl border bg-card p-6"
        >
          <div className="flex flex-col gap-1">
            <h2 id="your-uploads" className="font-semibold">
              {t("list.title")}
            </h2>
            <p className="text-sm text-muted-foreground">{t("list.text")}</p>
          </div>
          <UploadList
            // A new upload or an undo renders the page again: start the list over with the new data.
            key={`${shown[0]?.id}-${count}`}
            initial={shown}
            more={uploads.length > FIRST_UPLOADS}
            timeZone={timeZone}
          />
          <RemoveUploads count={count} />
        </section>
      )}
    </div>
  );
}
