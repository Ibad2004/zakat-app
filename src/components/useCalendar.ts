"use client";

import { useSyncExternalStore } from "react";
import { calendarSupported } from "@/lib/draft/hijri";

const subscribe = () => () => {};

/** Checked in the browser; the server assumes the calendar is there. */
export function useCalendarSupported(): boolean {
  return useSyncExternalStore(subscribe, calendarSupported, () => true);
}
