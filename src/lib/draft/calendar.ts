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
  type HijriDay,
} from "./hijri";
import { toLatinDigits } from "./parse";
import { hijriOn, yearFromFirstOwned } from "./zakatYear";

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

/** Reads typed Gregorian fields, as a YYYY-MM-DD date. The field ids start with the prefix, "g-" by default. */
export function parseGregorianDate(fields: HijriFields, prefix = "g-"): GregorianResult {
  const whole = (text: string, min: number, max: number) => {
    const clean = toLatinDigits(text).trim();
    const value = /^\d+$/.test(clean) ? Number(clean) : NaN;
    return value >= min && value <= max ? value : null;
  };
  const day = whole(fields.day, 1, 31);
  const month = whole(fields.month, 1, 12);
  const year = whole(fields.year, GREGORIAN_YEARS.min, GREGORIAN_YEARS.max);

  const errors = [];
  if (day === null) errors.push({ field: `${prefix}day`, message: GREGORIAN_MESSAGES.dayRange });
  if (month === null) errors.push({ field: `${prefix}month`, message: GREGORIAN_MESSAGES.month });
  if (year === null) errors.push({ field: `${prefix}year`, message: GREGORIAN_MESSAGES.yearRange });
  if (day === null || month === null || year === null) return { ok: false, errors };

  const time = Date.UTC(year, month - 1, day);
  const real = new Date(time);
  // A day that does not exist, such as 31 June, rolls over into the next month.
  if (real.getUTCMonth() !== month - 1 || real.getUTCDate() !== day) {
    return { ok: false, errors: [{ field: `${prefix}day`, message: GREGORIAN_MESSAGES.noSuchDay }] };
  }
  return { ok: true, date: `${year}-${two(month)}-${two(day)}` };
}

/** The Gregorian date typed by the person, split into fields. */
export function gregorianFields(date: string): HijriFields {
  const [year, month, day] = date.split("-").map(Number);
  return { day: String(day), month: String(month), year: String(year) };
}

/** The dates of the setup screen that can be typed in either calendar: the Hijri fields and the Gregorian ones. */
const DATE_PAIRS = [
  { hijri: "zakatDate", gregorian: "gregorianDate" },
  { hijri: "firstOwnedDate", gregorian: "firstOwnedGregorian" },
  { hijri: "newStartDate", gregorian: "newStartGregorian" },
] as const;

const blank = (): HijriFields => ({ day: "", month: "", year: "" });

const asFields = ({ day, month, year }: HijriDay): HijriFields => ({
  day: String(day),
  month: String(month),
  year: String(year),
});

/** The Hijri day of a typed Gregorian date. The typed date is local, so the adjustment is taken off. */
function hijriOfTyped(typed: HijriFields, adjustment: number): HijriFields {
  const parsed = parseGregorianDate(typed);
  if (!parsed.ok || !calendarSupported()) return blank();
  const calendarDate = addDays(parsed.date, -adjustment);
  return asFields(gregorianToHijri(Date.parse(`${calendarDate}T00:00:00Z`)));
}

/**
 * Keeps the Hijri fields in step with the typed Gregorian dates. A typed date is
 * the person's own (local) date, so it is moved back by the adjustment first:
 * the calendar's date plus the adjustment is what the person sees. The zakat
 * date is typed only when the person gave it directly.
 */
export function syncHijri(draft: Draft): Draft {
  if (draft.dateCalendar !== "gregorian") return draft;
  const { adjustment } = draft.zakatDate;
  const next = { ...draft };
  for (const pair of DATE_PAIRS) {
    if (pair.hijri === "zakatDate" && draft.dateChoice !== "know") continue;
    const hijri = hijriOfTyped(draft[pair.gregorian], adjustment);
    if (pair.hijri === "zakatDate") next.zakatDate = { ...draft.zakatDate, ...hijri };
    else next[pair.hijri] = hijri;
  }
  return next;
}

/** Reads Hijri fields that the screens have filled in, without messages. */
export function readHijriFields(fields: HijriFields): HijriDay | null {
  const read = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : NaN);
  const date = { day: read(fields.day), month: read(fields.month), year: read(fields.year) };
  if (Object.values(date).some(Number.isNaN)) return null;
  if (date.day < 1 || date.day > 30 || date.month < 1 || date.month > 12) return null;
  return calendarSupported() && hijriToGregorian(date) === null ? null : date;
}

/**
 * When the person gave the day they first owned the nisab, the zakat date is
 * worked out from it and today (see zakatYear.ts). Otherwise nothing changes.
 */
export function deriveZakatDate(draft: Draft, today: string): Draft {
  if (draft.dateChoice !== "first-owned") return draft;
  const first = readHijriFields(draft.firstOwnedDate);
  // Until a first-owned day can be read, the zakat date stays as it was, so a
  // date typed under the other choice is not lost. The step cannot be left,
  // and no summary is shown, until the first-owned day is complete.
  if (first === null || !calendarSupported()) return draft;
  const fields = asFields(yearFromFirstOwned(first, hijriOn(today, draft.zakatDate.adjustment)).zakatDate);
  return { ...draft, zakatDate: { ...draft.zakatDate, ...fields } };
}

/** Everything the setup screen keeps in step, after any change. */
export const syncDates = (draft: Draft, today: string): Draft =>
  deriveZakatDate(syncHijri(draft), today);

/** The local Gregorian date for some Hijri fields, with the adjustment. Null when they are not a date. */
function gregorianOfFields(fields: HijriFields, adjustment: number): string | null {
  const date = readHijriFields(fields);
  if (date === null) return null;
  const found = hijriToGregorian(date);
  return found === null ? null : addDays(found, adjustment);
}

/** The Gregorian date for the Hijri fields, with the adjustment. Null when they are not a date. */
export const gregorianFromHijriFields = (draft: Draft): string | null =>
  gregorianOfFields(draft.zakatDate, draft.zakatDate.adjustment);

/** Changes the calendar the dates are typed in. What is known carries over. */
export function switchCalendar(draft: Draft, to: Draft["dateCalendar"]): Draft {
  if (draft.dateCalendar === to) return draft;
  if (to === "hijri") return { ...draft, dateCalendar: to };
  const next = { ...draft, dateCalendar: to };
  for (const pair of DATE_PAIRS) {
    const known = gregorianOfFields(draft[pair.hijri], draft.zakatDate.adjustment);
    if (known) next[pair.gregorian] = gregorianFields(known);
  }
  return next;
}

/**
 * Changes how the zakat date is given. Going back to giving it directly keeps
 * the zakat date worked out so far, also in the Gregorian fields.
 */
export function switchDateChoice(draft: Draft, to: Draft["dateChoice"]): Draft {
  if (draft.dateChoice === to) return draft;
  const next = { ...draft, dateChoice: to };
  const known = gregorianFromHijriFields(draft);
  if (to === "know" && known) next.gregorianDate = gregorianFields(known);
  return next;
}

/** The twelve Gregorian month names, for the month list. */
export function gregorianMonthNames(): string[] {
  const names = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" });
  return Array.from({ length: 12 }, (_, i) => names.format(Date.UTC(2026, i, 15)));
}
