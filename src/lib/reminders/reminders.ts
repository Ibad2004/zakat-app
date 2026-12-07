// Reminders of the zakat date. The date is the next zakat date the app already
// works out (Rule 2.1, in Hijri; see dateSummary.ts). Everything stays on the
// device: an in-app banner, and a calendar file the person can download. No
// amount is ever put in the calendar file.
import { dateSummary } from "../draft/dateSummary";
import type { Draft } from "../draft/draft";
import { formatGregorian } from "../draft/hijri";

/** The banner shows on these days: 30, 7 and 1 day before the zakat date, and on the day. */
export const REMINDER_DAYS = [30, 7, 1, 0] as const;

/** The calendar file alerts this many days before the zakat date. */
export const CALENDAR_ALERT_DAYS = [30, 7, 1] as const;

export const CALENDAR_TITLE = "Zakat due";

export const CALENDAR_TEXT = "Zakat is due today. Open the app to work out your amount.";

export interface Reminder {
  /** The next zakat date, YYYY-MM-DD. */
  date: string;
  /** Whole days from today: 0 on the day itself. */
  days: number;
}

/** The next zakat date and how far away it is. Null without a zakat date or the calendar. */
export function nextZakatDay(draft: Draft | null, today: string): Reminder | null {
  if (draft === null) return null;
  const summary = dateSummary(draft, today);
  if (!summary || summary.next.gregorian === null || summary.next.days === null) return null;
  return { date: summary.next.gregorian, days: summary.next.days };
}

/** The reminder to show today: only 30, 7 and 1 day before the zakat date, and on the day. */
export function reminderFor(draft: Draft | null, today: string): Reminder | null {
  const next = nextZakatDay(draft, today);
  return next && (REMINDER_DAYS as readonly number[]).includes(next.days) ? next : null;
}

export function reminderText({ date, days }: Reminder): string {
  const when = days === 0 ? "today" : days === 1 ? "in 1 day" : `in ${days} days`;
  return `Your zakat date is ${when} (${formatGregorian(date)}).`;
}

const compact = (date: string) => date.replaceAll("-", "");

/** The day after a YYYY-MM-DD date, for the end of an all-day event. */
function dayAfter(date: string): string {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

/** Text in a calendar file: backslashes, commas and semicolons are escaped, and line breaks written as \n. */
export const escapeText = (text: string) =>
  text.replace(/[\\;,]/g, (match) => `\\${match}`).replace(/\r?\n/g, "\\n");

/**
 * The format allows at most 75 characters on a line. A longer line goes on
 * over the next ones, each starting with one space. Every character here is ASCII.
 */
export function foldLine(line: string): string {
  if (line.length <= 75) return line;
  const parts = [line.slice(0, 75)];
  for (let start = 75; start < line.length; start += 74) {
    parts.push(` ${line.slice(start, start + 74)}`);
  }
  return parts.join("\r\n");
}

/**
 * A calendar file (iCalendar) with one all-day event on the zakat date, and
 * alerts 30, 7 and 1 day before. It holds the date, the plain words in
 * CALENDAR_TEXT and the app's address when one is set (SITE_URL), and nothing
 * the person entered.
 */
export function buildCalendarFile(date: string, siteAddress: string, now: Date): string {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const alarms = CALENDAR_ALERT_DAYS.flatMap((days) => [
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeText(CALENDAR_TEXT)}`,
    `TRIGGER:-P${days}D`,
    "END:VALARM",
  ]);
  const address = siteAddress.trim();
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Zakat//Zakat reminder//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:zakat-${compact(date)}@zakat-app`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(date)}`,
    `DTEND;VALUE=DATE:${compact(dayAfter(date))}`,
    `SUMMARY:${escapeText(CALENDAR_TITLE)}`,
    `DESCRIPTION:${escapeText(CALENDAR_TEXT)}`,
    ...(address ? [`URL:${address}`] : []),
    "TRANSP:TRANSPARENT",
    ...alarms,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  // The format asks for CRLF line endings.
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}

export const calendarFileName = (date: string) => `zakat-date-${date}.ics`;
