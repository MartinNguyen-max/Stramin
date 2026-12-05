import { connection } from "next/server";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { CalendarShell } from "@/features/calendar/components/calendar-shell";
import { MobileCalendar } from "@/features/calendar/components/mobile-calendar";
import {
  DesktopGrid,
  PeriodSummary,
  ThisWeekCard,
  TrainingCalendar,
} from "@/features/calendar/components/training-calendar";
import { loadDemoActivities } from "@/features/demo/demo-activities";
import {
  DEMO_GOALS,
  DEMO_WEEKLY_GOAL,
  demoBestEfforts,
} from "@/features/demo/demo-efforts";
import { demoEvents } from "@/features/demo/demo-events";
import { EventsStrip } from "@/features/events/components/events-strip";
import { GoalCard } from "@/features/goals/components/goal-card";
import { trainingStats } from "@/features/goals/tips";
import { BestEffortsCard } from "@/features/profile/components/best-efforts-card";
import { LevelCard } from "@/features/profile/components/level-card";
import { ProgressCard } from "@/features/profile/components/progress-card";
import {
  ownEfforts,
  PROGRESS_MONTHS,
  progressOver,
} from "@/features/profile/progress";
import { WorkoutCard } from "@/features/training/components/workout-card";
import { personalPaces } from "@/features/training/plan";
import { workoutsFor } from "@/features/training/workouts";
import {
  buildCalendar,
  type CalendarRequest,
  resolvePeriod,
  visibleRange,
} from "@/lib/analytics/calendar";
import { FTP_SHARE } from "@/lib/analytics/power";
import { addMonths, monthOf, today } from "@/lib/dates";
import { requestTimeZone } from "@/lib/time-zone-server";
import { type FeatureSlide, FeatureSlideshow } from "./feature-slideshow";

/**
 * The landing page shows the real Home page with example data (owner feedback 2026-11-12: "short;
 * just the home page, then a video"): the greeting, the countdown cards, the average week and the
 * calendar, in a browser window on PC and in a phone. Rendered per request (built around today).
 */

async function demoHome() {
  await connection();
  const serverToday = today(await requestTimeZone());
  return {
    serverToday,
    calendar: await demoCalendar({ view: "1m" }, serverToday),
    events: demoEvents(serverToday),
  };
}

/** The demo calendar for a period, as on the demo's Home. */
async function demoCalendar(request: CalendarRequest, serverToday: string) {
  const period = resolvePeriod(request, serverToday);
  const activities = await loadDemoActivities(
    serverToday,
    visibleRange(period, "monday"),
  );
  return buildCalendar(activities, period, "monday", serverToday);
}

/** The hero: Home on PC (browser window) with the phone in front; on phones only the phone. */
export async function HeroDevices() {
  const { serverToday, calendar, events } = await demoHome();
  return (
    <div className="relative min-w-0 lg:pr-10 lg:pb-16">
      <div className="hidden lg:block">
        <Browser>
          {/* The full desktop Home, scaled down to fit the hero. */}
          <div className="h-[420px] overflow-hidden">
            <div className="flex w-[1120px] origin-top-left scale-[0.52] flex-col gap-5 p-6">
              <Greeting />
              <EventsStrip events={events} serverToday={serverToday} />
              <CalendarShell base="/demo" toolbar={null}>
                <TrainingCalendar calendar={calendar} units="metric" />
              </CalendarShell>
            </div>
          </div>
        </Browser>
      </div>
      <div className="mx-auto w-[240px] lg:absolute lg:right-0 lg:-bottom-2 lg:w-[210px] xl:-right-6">
        <Phone height={430}>
          <div className="flex w-[360px] origin-top-left scale-[0.585] flex-col gap-3 p-3 lg:scale-[0.515]">
            <Greeting />
            <EventsStrip events={events} serverToday={serverToday} />
            <MobileCalendar
              weeks={calendar.weeks}
              units="metric"
              multiMonth={false}
            />
          </div>
        </Phone>
      </div>
    </div>
  );
}

/**
 * The main features as a slideshow (owner feedback 2026-12-05, replacing the 30-second video): each
 * slide a small, inert picture of the real app with example data, in the page's language, and one
 * short line.
 */
export async function FeatureSlides() {
  const t = await getTranslations("Landing.features");
  const { serverToday, calendar, events } = await demoHome();
  // A whole month and three months, so the calendar is full and the average week has finished weeks.
  const [lastMonth, threeMonths, { efforts, activities, power }] =
    await Promise.all([
      demoCalendar(
        { view: "1m", month: addMonths(monthOf(serverToday), -1) },
        serverToday,
      ),
      demoCalendar({ view: "3m" }, serverToday),
      demoBestEfforts(serverToday),
    ]);
  const twenty = power.find((entry) => entry.duration === 1200);
  const ftp = twenty ? twenty.watts * FTP_SHARE : null;
  const stats = trainingStats(activities, serverToday, "monday");
  const paces = personalPaces(efforts, power);
  const workouts = workoutsFor("run").slice(0, 3);

  const slide = (
    id:
      | "calendar"
      | "average"
      | "thisWeek"
      | "events"
      | "bests"
      | "predictions"
      | "goals"
      | "training"
      | "progress",
    width: number,
    screen: ReactNode,
  ): FeatureSlide => ({
    id,
    width,
    screen,
    title: t(`${id}.title`),
    text: t(`${id}.text`),
  });

  const slides: FeatureSlide[] = [
    slide(
      "calendar",
      1000,
      <>
        <div className="hidden md:block">
          <DesktopGrid calendar={lastMonth} units="metric" />
        </div>
        <div className="md:hidden">
          <MobileCalendar
            weeks={lastMonth.weeks}
            units="metric"
            multiMonth={false}
          />
        </div>
      </>,
    ),
    slide(
      "average",
      860,
      <PeriodSummary calendar={threeMonths} units="metric" />,
    ),
    slide(
      "thisWeek",
      720,
      <ThisWeekCard
        calendar={calendar}
        units="metric"
        defaultOpen
        weeklyGoal={DEMO_WEEKLY_GOAL}
      />,
    ),
    slide(
      "events",
      700,
      <EventsStrip events={events} serverToday={serverToday} />,
    ),
    slide(
      "bests",
      600,
      <BestEffortsCard
        sport="run"
        efforts={efforts}
        units="metric"
        editable={false}
      />,
    ),
    slide("predictions", 860, <LevelCard efforts={efforts} units="metric" />),
    slide(
      "goals",
      600,
      <GoalCard
        goal={DEMO_GOALS[0]}
        efforts={efforts}
        stats={stats}
        ftp={ftp}
        units="metric"
        readOnly
        trainingBase="/demo/training"
      />,
    ),
    slide(
      "training",
      860,
      <div className="grid gap-4 md:grid-cols-3">
        {workouts.map((workout) => (
          <WorkoutCard
            key={workout.id}
            workout={workout}
            paces={paces}
            units="metric"
          />
        ))}
      </div>,
    ),
    slide(
      "progress",
      860,
      <ProgressCard
        periods={PROGRESS_MONTHS.map((months) =>
          progressOver(activities, serverToday, months, ownEfforts(efforts)),
        )}
        units="metric"
        defaultOpen
      />,
    ),
  ];

  return <FeatureSlideshow slides={slides} />;
}

function Greeting() {
  const t = useTranslations("Landing.showcase");
  return (
    <h1 className="text-xl font-semibold tracking-tight">{t("greeting")}</h1>
  );
}

/** A light "browser window" around a screen, with an "Example data" tag. */
function Browser({ children }: { children: ReactNode }) {
  const t = useTranslations("Landing.showcase");
  return (
    <div className="overflow-hidden rounded-2xl border bg-background shadow-xl">
      <div className="flex items-center gap-1.5 border-b bg-muted/50 px-4 py-2.5">
        <span className="size-2.5 rounded-full bg-zone-5/70" />
        <span className="size-2.5 rounded-full bg-zone-3/70" />
        <span className="size-2.5 rounded-full bg-zone-2/70" />
        <span className="ml-3 text-xs text-muted-foreground">
          {t("sample")}
        </span>
      </div>
      <div className="pointer-events-none">{children}</div>
    </div>
  );
}

/** A phone frame around a phone screen. */
function Phone({ height, children }: { height: number; children: ReactNode }) {
  return (
    <div className="rounded-[2.25rem] border-[6px] border-foreground/85 bg-background p-1.5 shadow-2xl">
      <div
        className="pointer-events-none overflow-hidden rounded-[1.7rem]"
        style={{ height }}
      >
        {children}
      </div>
    </div>
  );
}
