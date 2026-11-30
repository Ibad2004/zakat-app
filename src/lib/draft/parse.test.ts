import { describe, expect, it } from "vitest";
import { formatGrams, formatRupees } from "./format";
import { PARSE_MESSAGES, parseRupees, toLatinDigits } from "./parse";

describe("rupees to paisas", () => {
  it.each([
    ["0", 0],
    ["5", 500],
    ["5.5", 550],
    ["5.05", 505],
    ["5.", 500],
    [".5", 50],
    ["1,50,000.50", 15_000_050],
    ["150,000.50", 15_000_050],
    ["1,00,00,000", 1_000_000_000],
    ["10,000,000", 1_000_000_000],
    ["150000", 15_000_000],
    ["  2,500  ", 250_000],
    ["007", 700],
    // Floating point would give 28.999999999999996.
    ["0.29", 29],
    ["70368744177.67", 7_036_874_417_767],
  ])("reads %j", (text, paisas) => {
    expect(parseRupees(text)).toEqual({ ok: true, value: paisas });
  });

  it("reads Urdu and Arabic-Indic digits and separators", () => {
    expect(parseRupees("۱٬۵۰٬۰۰۰٫۵۰")).toEqual({ ok: true, value: 15_000_050 });
    expect(parseRupees("١٥٠")).toEqual({ ok: true, value: 15_000 });
    expect(toLatinDigits("۰۱۲۳۴۵۶۷۸۹")).toBe("0123456789");
  });

  it.each(["-5", "-0.5", "- 1,000", "−3"])("rejects the negative %j", (text) => {
    expect(parseRupees(text)).toEqual({ ok: false, message: PARSE_MESSAGES.negative });
  });

  it.each([
    "",
    "   ",
    ".",
    ",",
    "abc",
    "12a",
    "Rs 500",
    "1e5",
    "0x10",
    "+5",
    "5-",
    "1.2.3",
    "1 000",
    "NaN",
    "Infinity",
    // Commas that do not group digits could be meant as a decimal point.
    "1,5",
    "1,50",
    "12,34,56",
    "1,0000",
    ",500",
    "500,",
    "1,,000",
    "5.5,0",
  ])("rejects the junk %j", (text) => {
    expect(parseRupees(text)).toEqual({ ok: false, message: PARSE_MESSAGES.number });
  });

  it.each(["1.005", "0.000"])("rejects more than 2 decimal places: %j", (text) => {
    expect(parseRupees(text)).toEqual({ ok: false, message: PARSE_MESSAGES.moneyDecimals });
  });

  it("rejects an amount over the engine's limit", () => {
    expect(parseRupees("10000000000000.01")).toEqual({
      ok: false,
      message: PARSE_MESSAGES.tooLarge,
    });
  });
});

describe("showing amounts", () => {
  it.each([
    [0, "Rs 0"],
    [5, "Rs 0.05"],
    [99_900, "Rs 999"],
    [100_000, "Rs 1,000"],
    [15_000_050, "Rs 1,50,000.50"],
    [1_234_567_800, "Rs 1,23,45,678"],
  ])("shows %i paisas as %s", (paisas, text) => {
    expect(formatRupees(paisas)).toBe(text);
  });

  it("shows weights to the milligram", () => {
    expect(formatGrams(116_640)).toBe("116.640 g");
    expect(formatGrams(5)).toBe("0.005 g");
  });
});
