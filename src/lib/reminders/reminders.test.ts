// The zakat date reminders: on which days the banner shows, its words, and the
// calendar file. The example zakat date is 20 Jumada II 1448, 30 November 2026.
import { describe, expect, it } from "vitest";
import { emptyDraft } from "../draft/draft";
import { exampleDraft } from "../draft/test-helpers";
import {
  buildCalendarFile,
  CALENDAR_TEXT,
  calendarFileName,
  escapeText,
  foldLine,
  nextZakatDay,
  reminderFor,
  reminderText,
} from "./reminders";

/** The day N days before 30 November 2026, as YYYY-MM-DD. */
function daysBefore(days: number): string {
  const date = new Date(Date.UTC(2026, 10, 30));
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

describe("the next zakat date", () => {
  it("is the zakat date the app works out, with the days to go", () => {
    expect(nextZakatDay(exampleDraft(), daysBefore(7))).toEqual({ date: "2026-11-30", days: 7 });
  });

  it("is unknown without a zakat date", () => {
    expect(nextZakatDay(null, daysBefore(7))).toBeNull();
    expect(nextZakatDay(emptyDraft(), daysBefore(7))).toBeNull();
  });
});

describe("the reminder banner's days", () => {
  it.each([30, 7, 1, 0])("shows %i days before the zakat date", (days) => {
    expect(reminderFor(exampleDraft(), daysBefore(days))).toEqual({ date: "2026-11-30", days });
  });

  it.each([60, 31, 29, 8, 6, 2])("does not show %i days before", (days) => {
    expect(reminderFor(exampleDraft(), daysBefore(days))).toBeNull();
  });

  it("does not show the day after, when the next date is a year away", () => {
    expect(reminderFor(exampleDraft(), "2026-12-01")).toBeNull();
  });

  it("does not show without a zakat date", () => {
    expect(reminderFor(emptyDraft(), daysBefore(7))).toBeNull();
    expect(reminderFor(null, daysBefore(0))).toBeNull();
  });

  it("says when, in plain words", () => {
    expect(reminderText({ date: "2027-05-25", days: 7 })).toBe(
      "Your zakat date is in 7 days (25 May 2027).",
    );
    expect(reminderText({ date: "2027-05-25", days: 1 })).toBe(
      "Your zakat date is in 1 day (25 May 2027).",
    );
    expect(reminderText({ date: "2027-05-25", days: 0 })).toBe(
      "Your zakat date is today (25 May 2027).",
    );
  });
});

describe("the calendar file", () => {
  const now = new Date("2026-11-01T08:30:00.000Z");
  const file = (address = "") => buildCalendarFile("2026-11-30", address, now);
  /** The lines with folded lines joined again, as a calendar reads them. */
  const unfolded = (text: string) => text.replace(/\r\n /g, "").split("\r\n");

  it("has one all-day event on the zakat date, titled Zakat due", () => {
    const lines = unfolded(file());
    expect(lines).toContain("DTSTART;VALUE=DATE:20261130");
    expect(lines).toContain("DTEND;VALUE=DATE:20261201");
    expect(lines).toContain("SUMMARY:Zakat due");
    expect(lines).toContain(`DESCRIPTION:${escapeText(CALENDAR_TEXT)}`);
    expect(lines.filter((line) => line === "BEGIN:VEVENT")).toHaveLength(1);
  });

  it("alerts 30, 7 and 1 day before", () => {
    const triggers = unfolded(file()).filter((line) => line.startsWith("TRIGGER:"));
    expect(triggers).toEqual(["TRIGGER:-P30D", "TRIGGER:-P7D", "TRIGGER:-P1D"]);
    expect(file().match(/BEGIN:VALARM/g)).toHaveLength(3);
  });

  it("holds no amount and nothing the person entered", () => {
    const text = file("https://zakat.example");
    // "Rs" is matched with its capital, so that VERSION does not count.
    expect(text).not.toMatch(/\bRs\b|rupee|paisa|\d{1,3}(\\?,\d{2,3})+/);
    // The only words are the title and the fixed sentence.
    const words = unfolded(text).filter((line) => /^(SUMMARY|DESCRIPTION):/.test(line));
    expect(new Set(words)).toEqual(
      new Set(["SUMMARY:Zakat due", `DESCRIPTION:${escapeText(CALENDAR_TEXT)}`]),
    );
    expect(text).not.toContain("Savings");
    expect(text).not.toContain("Bangles");
  });

  it("links to the app only when SITE_URL is set", () => {
    expect(unfolded(file("https://zakat.example"))).toContain("URL:https://zakat.example");
    expect(file()).not.toContain("URL:");
    expect(file("   ")).not.toContain("URL:");
  });

  it("uses CRLF line endings and no line longer than 75 characters", () => {
    const text = file("https://zakat.example");
    expect(text.endsWith("\r\n")).toBe(true);
    expect(text.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    for (const line of text.split("\r\n")) expect(line.length).toBeLessThanOrEqual(75);
  });

  it("escapes commas, semicolons and backslashes, and folds long lines", () => {
    expect(escapeText("a,b;c\\d")).toBe("a\\,b\\;c\\\\d");
    const long = `DESCRIPTION:${"x".repeat(100)}`;
    const folded = foldLine(long);
    expect(folded.split("\r\n").map((line) => line.length)).toEqual([75, 38]);
    expect(folded.replace(/\r\n /g, "")).toBe(long);
  });

  it("is named after the date", () => {
    expect(calendarFileName("2026-11-30")).toBe("zakat-date-2026-11-30.ics");
  });
});
