import type { Metadata } from "next";
import { connection } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import {
  CalendarSection,
  readCalendarRequest,
} from "@/features/calendar/components/calendar-section";
import { loadDemoActivities } from "@/features/demo/demo-activities";
import { DEMO_WEEKLY_GOAL } from "@/features/demo/demo-efforts";
import { demoEvents } from "@/features/demo/demo-events";
import { DemoSpinner } from "@/features/demo/demo-spinner";
import { EventsStrip } from "@/features/events/components/events-strip";
import { today } from "@/lib/dates";
import { pageAlternates } from "@/lib/site";
import { requestTimeZone } from "@/lib/time-zone-server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Demo");
  const locale = await getLocale();
  return {
    title: `${t("title")} · Stramin`,
    alternates: pageAlternates(locale, "/demo"),
    // The one demo page that belongs in search (see demo/layout.tsx).
    robots: { index: true, follow: true },
  };
}

/**
 * Demo of Home with made-up training: the real calendar and event components without an account.
 * Also used for screenshots and end-to-end tests.
 */
export default function DemoHomePage({
  searchParams,
}: PageProps<"/[locale]/demo">) {
  return (
    <Suspense fallback={<DemoSpinner layout="home" />}>
      <DemoHome searchParams={searchParams} />
    </Suspense>
  );
}

async function DemoHome({
  searchParams,
}: {
  searchParams: PageProps<"/[locale]/demo">["searchParams"];
}) {
  const request = await readCalendarRequest(await searchParams);
  // Rendered per request: the demo is built around today's date.
  await connection();
  const timeZone = await requestTimeZone();
  const serverToday = today(timeZone);
  return (
    <>
      <EventsStrip events={demoEvents(serverToday)} serverToday={serverToday} />
      <CalendarSection
        base="/demo"
        request={request}
        units="metric"
        weekStart="monday"
        timeZone={timeZone}
        load={(range) => loadDemoActivities(serverToday, range)}
        notConnected={null}
        weeklyGoal={DEMO_WEEKLY_GOAL}
      />
    </>
  );
}
