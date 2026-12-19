import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { InfoTip } from "@/components/ui/info-tip";
import { Link } from "@/i18n/navigation";

/**
 * "Upload your history" on the Upload page (UI_SPEC §8, DATA-3): the title, an ⓘ with what can be
 * uploaded, and the drop zone. How to get the export lives in Settings → Connections (owner feedback
 * 2026-12-19: the Upload page is only for uploading). The demo shows the same with a drop zone that
 * can't be used.
 */
export function UploadHistory({ dropZone }: { dropZone: ReactNode }) {
  const t = useTranslations("Upload.history");
  const tCommon = useTranslations("Common");
  return (
    <section
      aria-labelledby="upload-history"
      className="flex flex-col gap-4 rounded-2xl border bg-card p-6"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="upload-history" className="font-semibold">
          {t("title")}
        </h2>
        <InfoTip label={tCommon("moreInfo")}>
          <p>{t("info")}</p>
          <p className="mt-2">
            {t.rich("noExport", {
              link: (chunks) => (
                <Link
                  href="/settings#connections"
                  className="font-medium underline underline-offset-4"
                >
                  {chunks}
                </Link>
              ),
            })}
          </p>
        </InfoTip>
      </div>
      {dropZone}
    </section>
  );
}
