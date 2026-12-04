// The zakat year from the day the nisab was first owned. Dates are Umm
// al-Qura: 4 December 2026 is 24 Jumada II 1448; Muharram 1447 has 30 days and
// Muharram 1448 has 29; Jumada II 1448 has 29.
import { describe, expect, it } from "vitest";
import { syncDates } from "./calendar";
import { dateSummary } from "./dateSummary";
import { emptyDraft } from "./draft";
import { exampleDraft } from "./test-helpers";
import {
  anniversary,
  daysBetween,
  hijriMonthLength,
  hijriOn,
  nextZakatDate,
  todayLocal,
  yearFromFirstOwned,
} from "./zakatYear";

const TODAY = "2026-12-04";
const todayHijri = { year: 1448, month: 6, day: 24 };

describe("the calendar facts the tests rely on", () => {
  it("knows today and the month lengths", () => {
    expect(hijriOn(TODAY, 0)).toEqual(todayHijri);
    expect(hijriMonthLength(1447, 1)).toBe(30);
    expect(hijriMonthLength(1448, 1)).toBe(29);
    expect(hijriMonthLength(1448, 6)).toBe(29);
  });

  it("reads today on this device as a local date", () => {
    expect(todayLocal(new Date(2026, 11, 4, 23, 59))).toBe("2026-12-04");
    expect(daysBetween("2026-12-04", "2027-11-19")).toBe(350);
  });
});

describe("the same Hijri date in another year", () => {
  it("keeps the day and month", () => {
    expect(anniversary({ year: 1446, month: 3, day: 10 }, 1448)).toEqual({ year: 1448, month: 3, day: 10 });
  });

  it("uses day 29 when that month has no day 30 that year", () => {
    expect(anniversary({ year: 1447, month: 1, day: 30 }, 1448)).toEqual({ year: 1448, month: 1, day: 29 });
  });
});

describe("the zakat date from the day the nisab was first owned", () => {
  it("is not due yet before a full Hijri year has passed, and gives the first zakat date", () => {
    const year = yearFromFirstOwned({ year: 1447, month: 12, day: 1 }, todayHijri);
    expect(year).toEqual({
      zakatDate: { year: 1448, month: 12, day: 1 },
      firstDue: { year: 1448, month: 12, day: 1 },
      notYetDue: true,
      yearsPassed: 0,
    });
  });

  it("is due on the day the full year completes", () => {
    const year = yearFromFirstOwned({ year: 1447, month: 6, day: 24 }, todayHijri);
    expect(year.notYetDue).toBe(false);
    expect(year.zakatDate).toEqual(todayHijri);
    expect(year.yearsPassed).toBe(1);
  });

  it("gives the most recent anniversary on or before today when more than a year has passed", () => {
    // First owned 10 Rabi I 1446 (13 September 2024): two years have passed.
    const year = yearFromFirstOwned({ year: 1446, month: 3, day: 10 }, todayHijri);
    expect(year.zakatDate).toEqual({ year: 1448, month: 3, day: 10 });
    expect(year.firstDue).toEqual({ year: 1447, month: 3, day: 10 });
    expect(year.notYetDue).toBe(false);
    expect(year.yearsPassed).toBe(2);
  });

  it("goes back a year when this year's anniversary is still to come", () => {
    const year = yearFromFirstOwned({ year: 1445, month: 8, day: 30 }, todayHijri);
    // Sha'ban 1448 is after today, so the last one was in 1447, which has 29 days in Sha'ban.
    expect(year.zakatDate).toEqual({ year: 1447, month: 8, day: 29 });
    expect(year.yearsPassed).toBe(2);
  });
});

describe("the next zakat date", () => {
  it("is the zakat date itself when it is today or later", () => {
    expect(nextZakatDate(todayHijri, todayHijri)).toEqual(todayHijri);
    const later = { year: 1448, month: 12, day: 1 };
    expect(nextZakatDate(later, todayHijri)).toEqual(later);
  });

  it("is next year's when this year's has passed", () => {
    expect(nextZakatDate({ year: 1448, month: 3, day: 10 }, todayHijri)).toEqual({ year: 1449, month: 3, day: 10 });
    expect(nextZakatDate({ year: 1446, month: 9, day: 1 }, todayHijri)).toEqual({ year: 1448, month: 9, day: 1 });
  });
});

describe("the summary of what the app understood", () => {
  it("gives the zakat date in both calendars and the next one with the days to it", () => {
    const summary = dateSummary(exampleDraft(), TODAY)!;
    expect(summary.zakatDate).toEqual({ hijri: { year: 1448, month: 6, day: 20 }, gregorian: "2026-11-30" });
    expect(summary.next.hijri).toEqual({ year: 1449, month: 6, day: 20 });
    expect(summary.next.gregorian).toBe("2027-11-19");
    expect(summary.next.days).toBe(350);
    expect(summary.firstOwned).toBeNull();
    expect(summary.notYetDue).toBe(false);
    expect(summary.pastYears).toBe(false);
  });

  it("says when zakat is not due yet for a first-owned day less than a year ago", () => {
    const draft = syncDates(
      exampleDraft({ dateChoice: "first-owned", firstOwnedDate: { day: "1", month: "12", year: "1447" } }),
      TODAY,
    );
    expect(draft.zakatDate).toMatchObject({ day: "1", month: "12", year: "1448" });
    const summary = dateSummary(draft, TODAY)!;
    expect(summary.notYetDue).toBe(true);
    expect(summary.zakatDate.gregorian).toBe("2027-05-07");
    expect(summary.next.hijri).toEqual({ year: 1448, month: 12, day: 1 });
    expect(summary.firstOwned?.gregorian).toBe("2026-05-18");
  });

  it("notes past years for a first-owned day more than a year back", () => {
    const draft = syncDates(
      exampleDraft({ dateChoice: "first-owned", firstOwnedDate: { day: "10", month: "3", year: "1446" } }),
      TODAY,
    );
    expect(draft.zakatDate).toMatchObject({ day: "10", month: "3", year: "1448" });
    expect(dateSummary(draft, TODAY)!.pastYears).toBe(true);
  });

  it("gives the first zakat date after a restart", () => {
    const draft = exampleDraft({
      wealthFellToZero: true,
      newStartDate: { day: "1", month: "3", year: "1448" },
    });
    expect(dateSummary(draft, TODAY)!.restart?.firstDue.hijri).toEqual({ year: 1449, month: 3, day: 1 });
  });

  it("has nothing to say without a readable zakat date", () => {
    expect(dateSummary(emptyDraft(), TODAY)).toBeNull();
  });
});
