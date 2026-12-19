import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { UploadFiles } from "@/features/uploads/components/upload-files";
import { UploadHistory } from "@/features/uploads/components/upload-history";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Upload");
  return { title: `${t("title")} · Stramin` };
}

/**
 * Demo of the Upload page (UI_SPEC §9): the drop zone can't be used. Also where the guide's
 * screenshot of Upload comes from.
 */
export default function DemoUploadPage() {
  const t = useTranslations("Upload");
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
      <UploadHistory
        dropZone={
          <div inert>
            <UploadFiles timeZone="UTC" />
          </div>
        }
      />
    </div>
  );
}
