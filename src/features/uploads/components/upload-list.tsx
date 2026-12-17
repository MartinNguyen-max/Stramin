"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";
import { ZoneSpinner } from "@/components/brand/zone-spinner";
import { Button } from "@/components/ui/button";
import { loadUploads, undoUpload } from "../actions";
import type { UploadSummary } from "../store";

/**
 * The user's uploads, newest first (CON-12): when, what and how many workouts, each with Undo. About three
 * show at a time; the list scrolls and loads more when the end comes into view.
 */
export function UploadList({
  initial,
  more: initialMore,
  timeZone,
}: {
  initial: UploadSummary[];
  more: boolean;
  timeZone: string;
}) {
  const t = useTranslations("Upload.list");
  const [items, setItems] = useState(initial);
  const [more, setMore] = useState(initialMore);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const end = useRef<HTMLLIElement>(null);

  useEffect(() => {
    const target = end.current;
    if (!more || loading || failed || !target) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        setLoading(true);
        loadUploads(items.at(-1)?.id)
          .then((page) => {
            setItems((current) => [
              ...current,
              ...page.uploads.filter(
                (upload) => !current.some((item) => item.id === upload.id),
              ),
            ]);
            setMore(page.more);
          })
          .catch(() => setFailed(true))
          .finally(() => setLoading(false));
      },
      { root: list.current, rootMargin: "0px 0px 80px 0px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [items, more, loading, failed]);

  if (items.length === 0) return null;
  return (
    <ul
      ref={list}
      aria-label={t("title")}
      className="flex max-h-[23rem] flex-col divide-y overflow-y-auto rounded-xl border sm:max-h-72"
    >
      {items.map((upload) => (
        <UploadItem
          key={upload.id}
          upload={upload}
          timeZone={timeZone}
          onUndone={() =>
            setItems((current) =>
              current.filter((item) => item.id !== upload.id),
            )
          }
        />
      ))}
      {more && (
        <li ref={end} className="flex justify-center p-3">
          {failed ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setFailed(false)}
            >
              {t("retry")}
            </Button>
          ) : (
            <ZoneSpinner size={20} label={t("loading")} />
          )}
        </li>
      )}
    </ul>
  );
}

function UploadItem({
  upload,
  timeZone,
  onUndone,
}: {
  upload: UploadSummary;
  timeZone: string;
  onUndone: () => void;
}) {
  const t = useTranslations("Upload.list");
  const format = useFormatter();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();

  // Workouts' start times are the athlete's wall clock, stored as "…Z": shown in UTC to keep them as they are.
  const day = (local: string) =>
    format.dateTime(new Date(local), {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  const first = day(upload.firstStart);
  const last = day(upload.lastStart);
  const when = format.dateTime(new Date(upload.createdAt), {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  });

  function undo() {
    setError(false);
    startTransition(async () => {
      const result = await undoUpload(upload.id);
      if (result.status === "done") onUndone();
      else setError(true);
    });
  }

  return (
    <li className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-col gap-0.5 text-sm">
        <span className="font-medium">
          {upload.kind === "manual"
            ? t("manual", { count: upload.count })
            : t("files", { count: upload.count })}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {when} · {upload.label ?? t("earlier")}
        </span>
        <span className="text-xs text-muted-foreground">
          {first === last
            ? t("on", { date: first })
            : t("span", { first, last })}
        </span>
        {error && (
          <span role="alert" className="text-xs text-destructive">
            {t("failed")}
          </span>
        )}
      </div>
      <div className="flex shrink-0 gap-2">
        {confirm ? (
          <>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={pending}
              onClick={undo}
            >
              {pending ? t("undoing") : t("confirm", { count: upload.count })}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={pending}
              onClick={() => setConfirm(false)}
            >
              {t("keep")}
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setConfirm(true)}
          >
            {t("undo")}
          </Button>
        )}
      </div>
    </li>
  );
}
