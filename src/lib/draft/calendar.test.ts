// The zakat date can be typed in either calendar. Both must give the same zakat date.
import { describe, expect, it } from "vitest";
import { calculateZakat } from "../zakat/calculate";
import { emptyDraft, type Draft } from "./draft";
import {
  gregorianMonthNames,
  parseGregorianDate,
  switchCalendar,
  syncHijri,
} from "./calendar";
import { exampleDraft } from "./test-helpers";
import { toEngineInput } from "./toEngineInput";
import { validateSetup, zakatGregorianDate } from "./validate";

// 20 Jumada II 1448 is 30 November 2026 (Umm al-Qura).
const inHijri = (changes: Partial<Draft> = {}) => exampleDraft(changes);

const inGregorian = (changes: Partial<Draft> = {}, adjustment: -1 | 0 | 1 = 0) =>
  syncHijri(
    exampleDraft({
      dateCalendar: "gregorian",
      gregorianDate: { day: "30", month: "11", year: "2026" },
      zakatDate: { day: "", month: "", year: "", adjustment },
      ...changes,
    }),
  );

describe("typing the date in Gregorian", () => {
  it("works out the Hijri date it falls on", () => {
    expect(inGregorian().zakatDate).toEqual({ day: "20", month: "6", year: "1448", adjustment: 0 });
  });

  it("gives the same zakat date, Gregorian date and result as typing it in Hijri", () => {
    const hijri = inHijri();
    const gregorian = inGregorian();
    expect(zakatGregorianDate(gregorian)).toBe("2026-11-30");
    expect(zakatGregorianDate(gregorian)).toBe(zakatGregorianDate(hijri));

    const [a, b] = [toEngineInput(hijri), toEngineInput(gregorian)];
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    expect(b.input.zakatDate).toEqual({ year: 1448, month: 6, day: 20 });
    expect(b.input).toEqual(a.input);

    const [ra, rb] = [calculateZakat(a.input), calculateZakat(b.input)];
    expect(ra.ok && rb.ok && rb.report).toEqual(ra.ok && ra.report);
  });

  it("keeps the local date typed when the date is adjusted by a day", () => {
    // The person's own date is 30 November. The calendar says 29 November.
    const later = inGregorian({}, 1);
    expect(later.zakatDate).toMatchObject({ day: "19", month: "6", year: "1448", adjustment: 1 });
    expect(zakatGregorianDate(later)).toBe("2026-11-30");
    const earlier = inGregorian({}, -1);
    expect(earlier.zakatDate).toMatchObject({ day: "21", month: "6", year: "1448" });
    expect(zakatGregorianDate(earlier)).toBe("2026-11-30");
  });

  it("matches the Hijri entry with the same adjustment", () => {
    const hijri = inHijri({ zakatDate: { day: "19", month: "6", year: "1448", adjustment: 1 } });
    expect(zakatGregorianDate(hijri)).toBe("2026-11-30");
    expect(zakatGregorianDate(inGregorian({}, 1))).toBe(zakatGregorianDate(hijri));
  });

  it("tracks the year in Hijri, so the Hijri fields are cleared while the date is not valid", () => {
    const draft = inGregorian({ gregorianDate: { day: "31", month: "6", year: "2026" } });
    expect(draft.zakatDate).toEqual({ day: "", month: "", year: "", adjustment: 0 });
    expect(zakatGregorianDate(draft)).toBeNull();
  });
});

describe("reading Gregorian fields", () => {
  const read = (day: string, month: string, year: string) =>
    parseGregorianDate({ day, month, year });

  it("accepts a real date, and Urdu digits", () => {
    expect(read("30", "11", "2026")).toEqual({ ok: true, date: "2026-11-30" });
    expect(read("۳۰", "۱۱", "۲۰۲۶")).toEqual({ ok: true, date: "2026-11-30" });
    expect(read("29", "2", "2028")).toEqual({ ok: true, date: "2028-02-29" });
  });

  it.each([
    ["31", "6", "2026", "g-day"],
    ["29", "2", "2027", "g-day"],
    ["0", "6", "2026", "g-day"],
    ["x", "6", "2026", "g-day"],
    ["5", "", "2026", "g-month"],
    ["5", "13", "2026", "g-month"],
    ["5", "6", "26", "g-year"],
    ["5", "6", "2200", "g-year"],
  ])("refuses %s/%s/%s, at %s", (day, month, year, field) => {
    const result = read(day, month, year);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.errors.map((error) => error.field)).toContain(field);
  });

  it("names the months", () => {
    expect(gregorianMonthNames()).toHaveLength(12);
    expect(gregorianMonthNames()[10]).toBe("November");
  });
});

describe("checking the setup screen in Gregorian", () => {
  it("passes a good date and says nothing is wrong", () => {
    expect(validateSetup(inGregorian())).toEqual([]);
  });

  it("points at the Gregorian fields", () => {
    const bad = inGregorian({ gregorianDate: { day: "", month: "", year: "" } });
    expect(validateSetup(bad).map((error) => error.field).sort()).toEqual([
      "g-day",
      "g-month",
      "g-year",
    ]);
  });

  it("accepts the first and last years, which are inside the Hijri years the app uses", () => {
    const first = inGregorian({ gregorianDate: { day: "1", month: "1", year: "1980" } });
    expect(first.zakatDate.year).toBe("1400");
    expect(validateSetup(first)).toEqual([]);
    const last = inGregorian({ gregorianDate: { day: "31", month: "12", year: "2076" } });
    expect(Number(last.zakatDate.year)).toBeLessThanOrEqual(1500);
    expect(validateSetup(last)).toEqual([]);
  });

  it("does not require an answer about wealth falling to zero: no answer means it did not", () => {
    const draft = inGregorian({ wealthFellToZero: null });
    expect(validateSetup(draft)).toEqual([]);
  });
});

describe("changing the calendar", () => {
  it("carries the Hijri date over as a Gregorian one", () => {
    const draft = switchCalendar(inHijri(), "gregorian");
    expect(draft.dateCalendar).toBe("gregorian");
    expect(draft.gregorianDate).toEqual({ day: "30", month: "11", year: "2026" });
    expect(syncHijri(draft).zakatDate).toEqual(inHijri().zakatDate);
  });

  it("carries the adjusted local date over", () => {
    const draft = inHijri({ zakatDate: { day: "19", month: "6", year: "1448", adjustment: 1 } });
    expect(switchCalendar(draft, "gregorian").gregorianDate).toEqual({
      day: "30",
      month: "11",
      year: "2026",
    });
  });

  it("keeps the Hijri date when going back", () => {
    const back = switchCalendar(inGregorian(), "hijri");
    expect(back.dateCalendar).toBe("hijri");
    expect(back.zakatDate).toEqual({ day: "20", month: "6", year: "1448", adjustment: 0 });
  });

  it("leaves an empty date empty", () => {
    const draft = switchCalendar(emptyDraft(), "gregorian");
    expect(draft.gregorianDate).toEqual({ day: "", month: "", year: "" });
  });

  it("changes nothing when the calendar is the same", () => {
    const draft = inHijri();
    expect(switchCalendar(draft, "hijri")).toBe(draft);
  });
});
