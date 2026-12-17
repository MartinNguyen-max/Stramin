import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { ConnectGarminButton } from "@/features/garmin/components/connect-garmin-button";
import { DataFlowInfo } from "@/features/guide/components/data-flow-info";
import { UploadFiles } from "@/features/uploads/components/upload-files";
import {
  NewWorkouts,
  UploadHistory,
} from "@/features/uploads/components/upload-history";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Upload");
  return { title: `${t("title")} · Stramin` };
}

/**
 * Demo of the Upload page (UI_SPEC §9): the step guide and the info box work, but the drop zone and the
 * Garmin button can't be used. Also where the guide's screenshots of Upload come from.
 */
export default function DemoUploadPage() {
  const t = useTranslations("Upload");
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("intro")}</p>
      </div>
      <DataFlowInfo />
      <UploadHistory
        dropZone={
          <div inert>
            <UploadFiles timeZone="UTC" />
          </div>
        }
      />
      <NewWorkouts
        connected={false}
        connect={
          <div inert>
            <ConnectGarminButton />
          </div>
        }
      />
    </div>
  );
}
