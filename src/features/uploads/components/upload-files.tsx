"use client";

import { FileUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { ZoneSpinner } from "@/components/brand/zone-spinner";
import { Button } from "@/components/ui/button";
import { IMPORT_BATCH } from "@/lib/import/types";
import { cn } from "@/lib/utils";
import { finishImport, importActivities, startUpload } from "../actions";
import { readFiles } from "../read-files";
import { UploadSuccess } from "./upload-success";

type State =
  | { step: "idle" }
  | { step: "reading"; label: string }
  | { step: "saving"; done: number; total: number }
  | {
      step: "done";
      saved: number;
      duplicates: number;
      failed: string[];
      /** Month of the newest workout, "YYYY-MM": the calendar opens there. */
      month: string;
    }
  | { step: "error"; failed: string[] };

const ACCEPT = ".zip,.fit,.gpx,.tcx,.gz,.csv,.json";

/**
 * Upload workout files (CON-10): a data export ZIP from Strava or Garmin, or single .fit/.gpx/.tcx files.
 * The files are read here in the browser; only workout summaries are sent, in batches.
 */
export function UploadFiles({ timeZone }: { timeZone: string }) {
  const t = useTranslations("Upload.files");
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ step: "idle" });
  const [dragging, setDragging] = useState(false);
  const busy = state.step === "reading" || state.step === "saving";

  async function upload(files: File[]) {
    if (files.length === 0 || busy) return;
    setState({ step: "reading", label: files[0].name });
    const { activities, failed } = await readFiles(files, timeZone, (label) =>
      setState({ step: "reading", label }),
    );
    if (activities.length === 0) {
      setState({ step: "error", failed });
      return;
    }
    let saved = 0;
    let duplicates = 0;
    setState({ step: "saving", done: 0, total: activities.length });
    // One upload for all the files dropped in together, so it can be undone as one (CON-12).
    const started = await startUpload(files.map((file) => file.name));
    if (started.status === "error") {
      setState({ step: "error", failed: [] });
      return;
    }
    for (let i = 0; i < activities.length; i += IMPORT_BATCH) {
      const result = await importActivities(
        started.id,
        activities.slice(i, i + IMPORT_BATCH),
      );
      if (result.status === "error") {
        setState({ step: "error", failed });
        return;
      }
      saved += result.saved;
      duplicates += result.duplicates;
      setState({ step: "saving", done: saved, total: activities.length });
    }
    await finishImport();
    const newest = activities.reduce(
      (latest, activity) =>
        activity.startLocal > latest ? activity.startLocal : latest,
      activities[0].startLocal,
    );
    setState({
      step: "done",
      saved,
      duplicates,
      failed,
      month: newest.slice(0, 7),
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <label
        className={cn(
          "flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center text-sm transition-colors",
          dragging ? "border-primary bg-primary/5" : "hover:bg-muted/50",
          busy && "pointer-events-none opacity-60",
        )}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void upload(Array.from(event.dataTransfer.files));
        }}
      >
        <FileUp aria-hidden className="size-8 text-muted-foreground" />
        <span className="font-medium">{t("choose")}</span>
        <span className="text-muted-foreground">{t("types")}</span>
        <input
          ref={input}
          type="file"
          multiple
          accept={ACCEPT}
          className="sr-only"
          disabled={busy}
          onChange={(event) => {
            void upload(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />
      </label>

      {state.step === "reading" && (
        <ZoneSpinner size={28} label={t("reading", { name: state.label })} />
      )}
      {state.step === "saving" && (
        <ZoneSpinner
          size={28}
          label={t("saving", { done: state.done, total: state.total })}
        />
      )}
      {state.step === "done" && (
        <UploadSuccess
          title={t("done", { count: state.saved })}
          month={state.month}
          autoRedirect={state.failed.length === 0}
        >
          {state.duplicates > 0 && (
            <p className="text-muted-foreground">
              {t("duplicates", { count: state.duplicates })}
            </p>
          )}
          {state.failed.length > 0 && (
            <p className="text-muted-foreground">
              {t("someFailed", { names: state.failed.slice(0, 5).join(", ") })}
            </p>
          )}
        </UploadSuccess>
      )}
      {state.step === "error" && (
        <div
          role="alert"
          className="flex flex-col gap-1 text-sm text-destructive"
        >
          <p>{state.failed.length > 0 ? t("nothingRead") : t("failed")}</p>
          {state.failed.length > 0 && (
            <p>
              {t("someFailed", { names: state.failed.slice(0, 5).join(", ") })}
            </p>
          )}
        </div>
      )}
      {(state.step === "error" ||
        (state.step === "done" && state.failed.length > 0)) && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => input.current?.click()}
        >
          {t("more")}
        </Button>
      )}
    </div>
  );
}
