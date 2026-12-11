import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ZoneSpinner } from "@/components/brand/zone-spinner";
import { PageSkeleton } from "@/components/page-skeleton";
import { RetryBoundary } from "@/components/retry-boundary";
import { ConnectCard } from "@/features/activities/components/connect-card";
import {
  getGarminStatus,
  getStravaStatus,
  loadActivitiesIfConnected,
} from "@/features/activities/data";
import { getCurrentUser } from "@/features/auth/current-user";
import {
  CalendarSection,
  readCalendarRequest,
} from "@/features/calendar/components/calendar-section";
import { EventsSection } from "@/features/events/components/events-section";
import { GarminNotice } from "@/features/garmin/components/garmin-notice";
import { GarminStatusBar } from "@/features/garmin/components/garmin-status-bar";
import { getWeeklyGoalSafe } from "@/features/goals/weekly-data";
import { Onboarding } from "@/features/onboarding/onboarding";
import { getPreferences } from "@/features/profile/data";
import { StravaNotice } from "@/features/strava/components/strava-notice";
import { StravaStatusBar } from "@/features/strava/components/strava-status-bar";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Home");
  return { title: `${t("title")} · Stramin` };
}

/** Home (UI_SPEC §2): events at the top, then the training calendar. The session is read inside Suspense. */
export default function HomePage({
  searchParams,
}: PageProps<"/[locale]/home">) {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent searchParams={searchParams} />
    </Suspense>
  );
}

async function HomeContent({
  searchParams,
}: {
  searchParams: PageProps<"/[locale]/home">["searchParams"];
}) {
  const t = await getTranslations("Home");
  const tCalendar = await getTranslations("Calendar");
  const user = await getCurrentUser();
  const locale = (await getLocale()) as "en" | "da";

  const params = await searchParams;
  // Independent reads run at the same time (performance, 2026-11-12).
  const [{ units, weekStart, timeZone }, request, strava, garmin, weeklyGoal] =
    await Promise.all([
      getPreferences(user, locale),
      readCalendarRequest(params),
      getStravaStatus(user.id),
      getGarminStatus(user.id),
      getWeeklyGoalSafe(user),
    ]);
  const importing =
    strava.connected &&
    (strava.importState === "pending" || strava.importState === "running");

  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">
        {t("greeting", { name: user.name ?? user.email ?? "" })}
      </h1>
      {!user.onboarded && <Onboarding name={user.name ?? ""} />}
      <StravaNotice code={params.strava} />
      <GarminNotice code={params.garmin} />
      <EventsSection user={user} timeZone={timeZone} />
      {strava.connected && <StravaStatusBar status={strava} />}
      {garmin.connected && (
        <GarminStatusBar status={garmin} live={!strava.connected} />
      )}
      {!strava.connected && !garmin.connected && strava.unavailable ? (
        <p className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">
          {t("unavailable")}
        </p>
      ) : (
        // Its own boundary: if the calendar fails, the Strava status bar above stays (owner feedback 2026-11-26).
        <RetryBoundary
          message={tCalendar("loadFailed")}
          retryLabel={tCalendar("retry")}
        >
          <Suspense fallback={<ZoneSpinner size={72} label={t("loading")} />}>
            <CalendarSection
              base="/home"
              request={request}
              units={units}
              weekStart={weekStart}
              timeZone={timeZone}
              load={(range) => loadActivitiesIfConnected(user, range)}
              notConnected={<ConnectCard />}
              whenEmpty={importing ? <ImportWaiting /> : undefined}
              weeklyGoal={weeklyGoal}
            />
          </Suspense>
        </RetryBoundary>
      )}
    </>
  );
}

/** Instead of an empty calendar while the first Strava import runs (owner feedback H3). */
function ImportWaiting() {
  const t = useTranslations("Calendar");
  return (
    <div className="flex justify-center rounded-2xl border bg-card py-20">
      <ZoneSpinner size={72} label={t("importWaiting")} />
    </div>
  );
}

/** Shown while the session and the training data load. */
function HomeSkeleton() {
  const t = useTranslations("Home");
  return <PageSkeleton layout="home" label={t("loading")} />;
}
