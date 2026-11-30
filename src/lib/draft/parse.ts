// Reading typed numbers. No floating-point arithmetic is used for money or
// weights: digits are read as whole numbers.
import { MESSAGES } from "../zakat/schema";

export const PARSE_MESSAGES = {
  number: MESSAGES.number,
  negative: MESSAGES.negative,
  tooLarge: MESSAGES.tooLarge,
  moneyDecimals: "Enter no more than 2 decimal places",
  weightDecimals: "Enter no more than 3 decimal places",
} as const;

/**
 * Urdu (U+06F0 to U+06F9) and Arabic-Indic (U+0660 to U+0669) digits become
 * Latin digits, as do the Arabic decimal and thousands separators.
 */
export function toLatinDigits(text: string): string {
  return text
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/٫/g, ".")
    .replace(/٬/g, ",");
}

export type Parsed = { ok: true; value: number } | { ok: false; message: string };

// Commas are accepted only where they group digits: 150,000 or 1,50,000.
// Anything else, such as 1,5, could be meant as a decimal and is rejected.
const GROUPED = /^(\d+|\d{1,3}(,\d{3})+|\d{1,2}(,\d{2})*,\d{3})$/;

const MAX_UNITS = BigInt("1000000000000000"); // The engine's limit, 10^15.

function parseScaled(text: string, places: number, decimalsMessage: string): Parsed {
  const clean = toLatinDigits(text).trim();
  if (/^[-−]\s*[\d.]/.test(clean)) return { ok: false, message: PARSE_MESSAGES.negative };

  const match = /^([\d,]*)(?:\.(\d*))?$/.exec(clean);
  const whole = match?.[1] ?? "";
  const fraction = match?.[2] ?? "";
  if (!match || (whole === "" && fraction === "") || (whole !== "" && !GROUPED.test(whole))) {
    return { ok: false, message: PARSE_MESSAGES.number };
  }
  if (fraction.length > places) return { ok: false, message: decimalsMessage };

  const units =
    BigInt(whole.replace(/,/g, "") || "0") * BigInt(10) ** BigInt(places) +
    BigInt(fraction.padEnd(places, "0") || "0");
  if (units > MAX_UNITS) return { ok: false, message: PARSE_MESSAGES.tooLarge };
  return { ok: true, value: Number(units) };
}

/** Rupees as typed, such as "1,50,000.50", to whole paisas. */
export const parseRupees = (text: string): Parsed =>
  parseScaled(text, 2, PARSE_MESSAGES.moneyDecimals);

/** A weight as typed, in any unit, to thousandths of that unit. */
export const parseThousandths = (text: string): Parsed =>
  parseScaled(text, 3, PARSE_MESSAGES.weightDecimals);
