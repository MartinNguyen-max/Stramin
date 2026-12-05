import { useSyncExternalStore } from "react";
import { daysBetween, today } from "@/lib/dates";

/** Days from today until the event (0 = today, negative = past). */
export function daysUntil(eventDate: string, todayDate: string): number {
  return daysBetween(todayDate, eventDate);
}

/** Today in the browser's own timezone, "YYYY-MM-DD". */
export function localToday(now: Date = new Date()): string {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

const noSubscription = () => () => {};

/**
 * Today's date for countdowns: the server's date while rendering on the server and hydrating, then
 * the date in the user's time zone (SET-7), or the browser's own without one. So a page left open
 * past midnight still moves on to the new day when it renders again.
 */
export function useLocalToday(serverToday: string, timeZone?: string): string {
  return useSyncExternalStore(
    noSubscription,
    () => (timeZone ? today(timeZone) : localToday()),
    () => serverToday,
  );
}
