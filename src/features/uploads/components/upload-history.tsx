import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Details } from "@/components/ui/details";
import { UploadSteps } from "@/features/guide/components/upload-steps";
import { Link } from "@/i18n/navigation";

/**
 * "Upload your history" on the Upload page (UI_SPEC §8, DATA-3): how to order the Strava or Garmin
 * export, then the drop zone. The demo shows the same with a drop zone that can't be used.
 */
export function UploadHistory({ dropZone }: { dropZone: ReactNode }) {
  const t = useTranslations("Upload");
  const tFlow = useTranslations("DataFlow");
  return (
    <section
      aria-labelledby="upload-history"
      className="flex flex-col gap-4 rounded-2xl border bg-card p-6"
    >
      <h2 id="upload-history" className="font-semibold">
        {tFlow("upload.historyTitle")}
      </h2>
      <UploadSteps />
      {dropZone}
      <p className="text-sm text-muted-foreground">{t("files.text")}</p>
      <Details className="text-sm">
        <summary className="cursor-pointer font-medium">
          {t("where.title")}
        </summary>
        <ul className="mt-2 flex list-disc flex-col gap-2 pl-5 text-muted-foreground">
          <li>{t("where.single")}</li>
          <li>
            <Link href="/guide" className="underline underline-offset-4">
              {tFlow("fullGuide")}
            </Link>
          </li>
        </ul>
      </Details>
    </section>
  );
}

/** "New workouts" (DATA-3): after the history, connect Garmin Connect, or a line saying it's connected. */
export function NewWorkouts({
  connected,
  connect,
}: {
  connected: boolean;
  /** The connect button, shown while Garmin isn't connected. */
  connect: ReactNode;
}) {
  const t = useTranslations("DataFlow.upload.connect");
  return (
    <section
      aria-labelledby="new-workouts"
      className="flex flex-col items-start gap-3 rounded-2xl border bg-card p-6"
    >
      <h2 id="new-workouts" className="font-semibold">
        {t("title")}
      </h2>
      <p className="text-sm text-muted-foreground">
        {connected ? t("connected") : t("text")}
      </p>
      {!connected && connect}
    </section>
  );
}
