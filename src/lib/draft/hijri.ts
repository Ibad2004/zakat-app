// Hijri and Gregorian dates, using the Umm al-Qura calendar that comes with the
// browser's Intl. Intl converts only from Gregorian to Hijri, so the other
// direction looks for the Gregorian day that gives the wanted Hijri date.

export const CALENDAR = "islamic-umalqura";

/** The Hijri years the setup screen accepts. */
export const HIJRI_YEARS = { min: 1400, max: 1500 } as const;

export interface HijriDay {
  year: number;
  month: number;
  day: number;
}

const DAY = 24 * 60 * 60 * 1000;

function formatter(options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(`en-u-ca-${CALENDAR}-nu-latn`, { timeZone: "UTC", ...options });
}

/** A browser without the calendar silently uses another one, so check. */
export function calendarSupported(): boolean {
  try {
    return formatter({}).resolvedOptions().calendar === CALENDAR;
  } catch {
    return false;
  }
}

// Creating a formatter is slow, and the search below formats many days.
let numericFormatter: Intl.DateTimeFormat | undefined;

export function gregorianToHijri(time: number): HijriDay {
  numericFormatter ??= formatter({ year: "numeric", month: "numeric", day: "numeric" });
  const parts = numericFormatter.formatToParts(time);
  const read = (type: string) => parseInt(parts.find((part) => part.type === type)!.value, 10);
  return { year: read("year"), month: read("month"), day: read("day") };
}

const isoDate = (time: number) => new Date(time).toISOString().slice(0, 10);

/** About where a Hijri date falls, from the average lengths of years and months. */
function estimate({ year, month, day }: HijriDay): number {
  const days = Math.floor((year - 1) * 354.36707 + (month - 1) * 29.530589) + day - 1;
  return Date.UTC(622, 6, 19) + days * DAY;
}

/**
 * The Gregorian date as YYYY-MM-DD. Null when the calendar is missing or the
 * Hijri date does not exist, such as day 30 of a month that has 29 days.
 */
export function hijriToGregorian(wanted: HijriDay): string | null {
  if (!calendarSupported()) return null;
  const start = estimate(wanted);
  for (let offset = -10; offset <= 10; offset++) {
    const time = start + offset * DAY;
    const found = gregorianToHijri(time);
    if (found.year === wanted.year && found.month === wanted.month && found.day === wanted.day) {
      return isoDate(time);
    }
  }
  return null;
}

export const addDays = (date: string, days: number) =>
  isoDate(Date.parse(`${date}T00:00:00Z`) + days * DAY);

/** The twelve month names as the calendar gives them, or numbers without it. */
export function hijriMonthNames(): string[] {
  if (!calendarSupported()) return Array.from({ length: 12 }, (_, i) => `Month ${i + 1}`);
  const names = formatter({ month: "long" });
  // The estimate is only a few days out, so mid-month stays in the month.
  return Array.from({ length: 12 }, (_, i) =>
    names.format(estimate({ year: 1447, month: i + 1, day: 15 })),
  );
}

/** For example "20 Jumada II 1448 AH". */
export function formatHijri({ day, month, year }: HijriDay): string {
  return `${day} ${hijriMonthNames()[month - 1]} ${year} AH`;
}

/** For example "30 November 2026". */
export function formatGregorian(date: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(Date.parse(`${date}T00:00:00Z`));
}
