// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addDays,
  calendarSupported,
  formatGregorian,
  gregorianToHijri,
  hijriMonthNames,
  hijriToGregorian,
  HIJRI_YEARS,
} from "./hijri";
import { exampleDraft } from "./test-helpers";
import { parseHijriDate, priceDateWarning, zakatGregorianDate } from "./validate";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Hijri to Gregorian (Umm al-Qura)", () => {
  it.each([
    [1447, 9, 1, "2026-02-18"],
    [1448, 6, 20, "2026-11-30"],
    [1448, 9, 1, "2027-02-08"],
  ])("%i-%i-%i is %s", (year, month, day, date) => {
    expect(hijriToGregorian({ year, month, day })).toBe(date);
  });

  it("finds the first and middle day of every month in the accepted years", () => {
    for (let year = HIJRI_YEARS.min; year <= HIJRI_YEARS.max; year++) {
      for (let month = 1; month <= 12; month++) {
        for (const day of [1, 15]) {
          const date = hijriToGregorian({ year, month, day });
          expect(date, `${year}-${month}-${day}`).not.toBeNull();
          expect(gregorianToHijri(Date.parse(`${date}T00:00:00Z`))).toEqual({ year, month, day });
        }
      }
    }
  });

  it("gives null for day 30 of a 29-day month", () => {
    const lengths = Array.from({ length: 12 }, (_, i) =>
      hijriToGregorian({ year: 1448, month: i + 1, day: 30 }),
    );
    const short = lengths.indexOf(null) + 1;
    expect(short).toBeGreaterThan(0);

    const parsed = parseHijriDate({ day: "30", month: String(short), year: "1448" });
    expect(parsed).toMatchObject({ ok: false, errors: [{ field: "day" }] });
  });

  it("has the calendar's twelve month names", () => {
    const names = hijriMonthNames();
    expect(names).toHaveLength(12);
    expect(new Set(names).size).toBe(12);
    expect(names[8]).toBe("Ramadan");
  });

  it("moves and shows Gregorian dates", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
    expect(formatGregorian("2026-11-30")).toBe("30 November 2026");
  });
});

describe("date validation", () => {
  it.each([
    [{ day: "0", month: "6", year: "1448" }, ["day"]],
    [{ day: "31", month: "6", year: "1448" }, ["day"]],
    [{ day: "1.5", month: "13", year: "2026" }, ["day", "month", "year"]],
    [{ day: "", month: "", year: "" }, ["day", "month", "year"]],
  ])("rejects %j", (fields, wrong) => {
    const parsed = parseHijriDate(fields);
    expect(!parsed.ok && parsed.errors.map((e) => e.field)).toEqual(wrong);
  });

  it("reads Urdu digits", () => {
    expect(parseHijriDate({ day: "۲۰", month: "6", year: "۱۴۴۸" })).toEqual({
      ok: true,
      date: { year: 1448, month: 6, day: 20 },
    });
  });
});

describe("the moon sighting correction", () => {
  const withCorrection = (adjustment: -1 | 0 | 1) =>
    exampleDraft({ zakatDate: { day: "20", month: "6", year: "1448", adjustment } });

  it.each([
    [-1, "2026-11-29"],
    [0, "2026-11-30"],
    [1, "2026-12-01"],
  ] as const)("%i gives %s", (adjustment, date) => {
    expect(zakatGregorianDate(withCorrection(adjustment))).toBe(date);
  });

  it("is what the price date is checked against", () => {
    expect(priceDateWarning(withCorrection(0))).toBeNull();
    expect(priceDateWarning(withCorrection(1))).toContain(
      "1 day before your zakat date, 2026-12-01",
    );
    expect(priceDateWarning(withCorrection(-1))).toContain(
      "1 day after your zakat date, 2026-11-29",
    );
  });

  it("does not crash on a half-typed price date", () => {
    const draft = exampleDraft();
    draft.prices.date = "20266-11-30";
    expect(priceDateWarning(draft)).toBeNull();
  });
});

describe("a browser without the calendar", () => {
  const remove = () =>
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
      calendar: "gregory",
    } as Intl.ResolvedDateTimeFormatOptions);

  it("is detected, and no Gregorian date is made up", () => {
    remove();
    expect(calendarSupported()).toBe(false);
    expect(hijriToGregorian({ year: 1448, month: 6, day: 20 })).toBeNull();
    expect(zakatGregorianDate(exampleDraft())).toBeNull();
    expect(priceDateWarning(exampleDraft())).toBeNull();
    expect(hijriMonthNames()[8]).toBe("Month 9");
  });

  it("still accepts a Hijri date within the ranges", () => {
    remove();
    expect(parseHijriDate({ day: "30", month: "6", year: "1448" }).ok).toBe(true);
  });
});
