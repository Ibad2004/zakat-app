// What the app understood about the zakat date, for the plain summary on the
// date step, and for Review and the result. The wording is in the screens.
import { readHijriFields } from "./calendar";
import type { Draft } from "./draft";
import { calendarSupported, type HijriDay } from "./hijri";
import {
  anniversary,
  daysBetween,
  hijriOn,
  localDateOf,
  nextZakatDate,
  yearFromFirstOwned,
} from "./zakatYear";

export interface DatedDay {
  hijri: HijriDay;
  /** The local Gregorian date, with the moon sighting adjustment. */
  gregorian: string | null;
}

export interface DateSummary {
  /** The zakat date the calculation uses. */
  zakatDate: DatedDay;
  /** The next zakat date on or after today, and how many days away it is. */
  next: DatedDay & { days: number | null };
  /** Given when the person told the day they first owned the nisab. */
  firstOwned: DatedDay | null;
  /** A full Hijri year has not passed since the nisab was first owned. */
  notYetDue: boolean;
  /** More than one Hijri year has passed since the nisab was first owned. */
  pastYears: boolean;
  /** When wealth fell to zero: the new start, and the first zakat date after it. */
  restart: { start: DatedDay; firstDue: DatedDay } | null;
}

export function dateSummary(draft: Draft, today: string): DateSummary | null {
  const zakatDate = readHijriFields(draft.zakatDate);
  if (zakatDate === null || !calendarSupported()) return null;
  const { adjustment } = draft.zakatDate;
  const dated = (hijri: HijriDay): DatedDay => ({ hijri, gregorian: localDateOf(hijri, adjustment) });
  const todayHijri = hijriOn(today, adjustment);

  const next = dated(nextZakatDate(zakatDate, todayHijri));
  const first = draft.dateChoice === "first-owned" ? readHijriFields(draft.firstOwnedDate) : null;
  // The zakat date comes from the first-owned day, so there is nothing to say without it.
  if (draft.dateChoice === "first-owned" && first === null) return null;
  const year = first ? yearFromFirstOwned(first, todayHijri) : null;
  const start = draft.wealthFellToZero ? readHijriFields(draft.newStartDate) : null;

  return {
    zakatDate: dated(zakatDate),
    next: { ...next, days: next.gregorian === null ? null : daysBetween(today, next.gregorian) },
    firstOwned: first ? dated(first) : null,
    notYetDue: year?.notYetDue ?? false,
    pastYears: (year?.yearsPassed ?? 0) > 1,
    restart: start ? { start: dated(start), firstDue: dated(anniversary(start, start.year + 1)) } : null,
  };
}
