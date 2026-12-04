// The zakat year, from the day a person first owned the nisab. Rule 2.1: the
// year starts on the Hijri date they first owned the nisab, and zakat falls due
// on the same Hijri date each year. Section 1: zakat is due only once the nisab
// has been owned for one full Hijri year. Rule 2.7: the first release covers the
// current year only, so the zakat date used is the most recent one.
//
// Dates here are plain values; "today" is always passed in, as the person's
// own date (YYYY-MM-DD), so that nothing depends on when the code runs.
import { addDays, calendarSupported, gregorianToHijri, hijriToGregorian, type HijriDay } from "./hijri";

/** Today on this device, as YYYY-MM-DD in local time. */
export function todayLocal(now = new Date()): string {
  const two = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** Negative when a is before b, zero when the same day, positive after. */
export const compareHijri = (a: HijriDay, b: HijriDay) =>
  a.year - b.year || a.month - b.month || a.day - b.day;

/** How many days the Hijri month has, 29 or 30, as the calendar says. Null without the calendar. */
export function hijriMonthLength(year: number, month: number): 29 | 30 | null {
  if (!calendarSupported()) return null;
  return hijriToGregorian({ year, month, day: 30 }) === null ? 29 : 30;
}

/**
 * The same Hijri day and month in another year. When the day is 30 and that
 * month has 29 days that year, the last day of the month, 29, is used.
 */
export function anniversary(date: HijriDay, year: number): HijriDay {
  const length = hijriMonthLength(year, date.month);
  const day = length !== null && date.day > length ? length : date.day;
  return { year, month: date.month, day };
}

/** The Hijri date of a local (Gregorian) day, with the moon sighting adjustment. */
export function hijriOn(localDate: string, adjustment: number): HijriDay {
  return gregorianToHijri(Date.parse(`${addDays(localDate, -adjustment)}T00:00:00Z`));
}

/** The local Gregorian day of a Hijri date, with the adjustment. Null without the calendar. */
export function localDateOf(date: HijriDay, adjustment: number): string | null {
  const found = hijriToGregorian(date);
  return found === null ? null : addDays(found, adjustment);
}

/** Whole days from one YYYY-MM-DD date to another. */
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

export interface YearFromFirstOwned {
  /** The zakat date to calculate for. */
  zakatDate: HijriDay;
  /** The first zakat date: one Hijri year after the nisab was first owned. */
  firstDue: HijriDay;
  /** True when a full Hijri year has not yet passed since the first day. */
  notYetDue: boolean;
  /** Whole Hijri years from the first day to the zakat date. */
  yearsPassed: number;
}

/**
 * The zakat date from the day the nisab was first owned. Before one full Hijri
 * year has passed, it is the first zakat date, still to come. After that, it is
 * the most recent anniversary on or before today.
 */
export function yearFromFirstOwned(first: HijriDay, today: HijriDay): YearFromFirstOwned {
  const firstDue = anniversary(first, first.year + 1);
  if (compareHijri(today, firstDue) < 0) {
    return { zakatDate: firstDue, firstDue, notYetDue: true, yearsPassed: 0 };
  }
  let zakatDate = anniversary(first, today.year);
  if (compareHijri(zakatDate, today) > 0) zakatDate = anniversary(first, today.year - 1);
  return { zakatDate, firstDue, notYetDue: false, yearsPassed: zakatDate.year - first.year };
}

/** The next zakat date on or after today: the zakat date itself, or its next anniversary. */
export function nextZakatDate(zakatDate: HijriDay, today: HijriDay): HijriDay {
  if (compareHijri(zakatDate, today) >= 0) return zakatDate;
  const thisYear = anniversary(zakatDate, today.year);
  return compareHijri(thisYear, today) >= 0 ? thisYear : anniversary(zakatDate, today.year + 1);
}
