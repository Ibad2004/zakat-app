// Typing the zakat date in the Gregorian calendar. The zakat year is tracked in
// Hijri (Rule 2.1), so a Gregorian date is turned into the Hijri date it falls on,
// and the Hijri fields of the draft are kept up to date from it. Everything after
// the date step reads the Hijri fields only.
import type { Draft, HijriFields } from "./draft";
import {
  addDays,
  calendarSupported,
  gregorianToHijri,
  hijriToGregorian,
} from "./hijri";
import { toLatinDigits } from "./parse";

export const GREGORIAN_YEARS = { min: 1980, max: 2076 } as const;

export const GREGORIAN_MESSAGES = {
  dayRange: "Enter a day from 1 to 31",
  month: "Choose a month",
  yearRange: `Enter a year from ${GREGORIAN_YEARS.min} to ${GREGORIAN_YEARS.max}`,
  noSuchDay: "This month does not have that day",
} as const;

export type GregorianResult =
  | { ok: true; date: string }
  | { ok: false; errors: { field: string; message: string }[] };

const two = (value: number) => String(value).padStart(2, "0");

/** Reads typed Gregorian fields, as a YYYY-MM-DD date. The field ids start with "g-". */
export function parseGregorianDate(fields: HijriFields): GregorianResult {
  const whole = (text: string, min: number, max: number) => {
    const clean = toLatinDigits(text).trim();
    const value = /^\d+$/.test(clean) ? Number(clean) : NaN;
    return value >= min && value <= max ? value : null;
  };
  const day = whole(fields.day, 1, 31);
  const month = whole(fields.month, 1, 12);
  const year = whole(fields.year, GREGORIAN_YEARS.min, GREGORIAN_YEARS.max);

  const errors = [];
  if (day === null) errors.push({ field: "g-day", message: GREGORIAN_MESSAGES.dayRange });
  if (month === null) errors.push({ field: "g-month", message: GREGORIAN_MESSAGES.month });
  if (year === null) errors.push({ field: "g-year", message: GREGORIAN_MESSAGES.yearRange });
  if (day === null || month === null || year === null) return { ok: false, errors };

  const time = Date.UTC(year, month - 1, day);
  const real = new Date(time);
  // A day that does not exist, such as 31 June, rolls over into the next month.
  if (real.getUTCMonth() !== month - 1 || real.getUTCDate() !== day) {
    return { ok: false, errors: [{ field: "g-day", message: GREGORIAN_MESSAGES.noSuchDay }] };
  }
  return { ok: true, date: `${year}-${two(month)}-${two(day)}` };
}

/** The Gregorian date typed by the person, split into fields. */
export function gregorianFields(date: string): HijriFields {
  const [year, month, day] = date.split("-").map(Number);
  return { day: String(day), month: String(month), year: String(year) };
}

/**
 * Keeps the Hijri fields in step with the typed Gregorian date. The typed date is
 * the person's own (local) date, so it is moved back by the adjustment first: the
 * calendar's date plus the adjustment is what the person sees.
 */
export function syncHijri(draft: Draft): Draft {
  if (draft.dateCalendar !== "gregorian") return draft;
  const typed = parseGregorianDate(draft.gregorianDate);
  const blank = { day: "", month: "", year: "" };
  if (!typed.ok || !calendarSupported()) {
    return { ...draft, zakatDate: { ...draft.zakatDate, ...blank } };
  }
  const calendarDate = addDays(typed.date, -draft.zakatDate.adjustment);
  const { day, month, year } = gregorianToHijri(Date.parse(`${calendarDate}T00:00:00Z`));
  return {
    ...draft,
    zakatDate: { ...draft.zakatDate, day: String(day), month: String(month), year: String(year) },
  };
}

/** The Gregorian date for the Hijri fields, with the adjustment. Null when they are not a date. */
export function gregorianFromHijriFields(draft: Draft): string | null {
  const read = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : NaN);
  const day = read(draft.zakatDate.day);
  const month = read(draft.zakatDate.month);
  const year = read(draft.zakatDate.year);
  if ([day, month, year].some(Number.isNaN)) return null;
  const date = hijriToGregorian({ year, month, day });
  return date === null ? null : addDays(date, draft.zakatDate.adjustment);
}

/** Changes the calendar the date is typed in. What is known carries over. */
export function switchCalendar(draft: Draft, to: Draft["dateCalendar"]): Draft {
  if (draft.dateCalendar === to) return draft;
  if (to === "hijri") return { ...draft, dateCalendar: to };
  const known = gregorianFromHijriFields(draft);
  return {
    ...draft,
    dateCalendar: to,
    gregorianDate: known ? gregorianFields(known) : draft.gregorianDate,
  };
}

/** The twelve Gregorian month names, for the month list. */
export function gregorianMonthNames(): string[] {
  const names = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" });
  return Array.from({ length: 12 }, (_, i) => names.format(Date.UTC(2026, i, 15)));
}
