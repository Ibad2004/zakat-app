// Checks one screen of the draft. The wizard and toEngineInput.ts both use
// these, so Next and Calculate always agree. "field" is the id of the control.
import { priceAge } from "../rates/age";
import { buildRates, karatsHeld, priceNeededMessage } from "../rates/build";
import { KARATS, RATE_MESSAGES } from "../rates/schema";
import { MESSAGES } from "../zakat/schema";
import type { GoldHolding, Karat, Rates } from "../zakat/types";
import type { AssetStepId, Draft, HijriFields } from "./draft";
import {
  addDays,
  calendarSupported,
  HIJRI_YEARS,
  hijriToGregorian,
  type HijriDay,
} from "./hijri";
import { parseRupees, toLatinDigits } from "./parse";
import type { StepId } from "./steps";
import { isWeightEmpty, milligramsToGrams, parseWeight } from "./weight";

export interface FieldError {
  field: string;
  message: string;
}

export const DRAFT_MESSAGES = {
  dayRange: "Enter a day from 1 to 30",
  month: "Choose a month",
  yearRange: `Enter a Hijri year from ${HIJRI_YEARS.min} to ${HIJRI_YEARS.max}`,
  noSuchDay:
    "This month has no day 30 in the Umm al-Qura calendar. Choose day 29, then correct the date by one day if needed",
  fell: "Choose yes or no",
  karat: "Choose the karat",
  addOne: "Add at least one, or go back to the empty list and choose that you have none",
  confirm: "Check both prices, then confirm them",
  unanswered: "This step has not been answered",
} as const;

export type DateResult = { ok: true; date: HijriDay } | { ok: false; errors: FieldError[] };

export function parseHijriDate(fields: HijriFields, prefix = ""): DateResult {
  const errors: FieldError[] = [];
  const whole = (text: string, min: number, max: number) => {
    const clean = toLatinDigits(text).trim();
    const value = /^\d+$/.test(clean) ? Number(clean) : NaN;
    return value >= min && value <= max ? value : null;
  };

  const day = whole(fields.day, 1, 30);
  const month = whole(fields.month, 1, 12);
  const year = whole(fields.year, HIJRI_YEARS.min, HIJRI_YEARS.max);
  if (day === null) errors.push({ field: `${prefix}day`, message: DRAFT_MESSAGES.dayRange });
  if (month === null) errors.push({ field: `${prefix}month`, message: DRAFT_MESSAGES.month });
  if (year === null) errors.push({ field: `${prefix}year`, message: DRAFT_MESSAGES.yearRange });
  if (day === null || month === null || year === null) return { ok: false, errors };

  const date = { year, month, day };
  // Without the calendar only the ranges can be checked.
  if (calendarSupported() && hijriToGregorian(date) === null) {
    return {
      ok: false,
      errors: [{ field: `${prefix}day`, message: DRAFT_MESSAGES.noSuchDay }],
    };
  }
  return { ok: true, date };
}

/**
 * The zakat date as a Gregorian date, with the moon sighting correction. Null
 * when the Hijri date is incomplete or the calendar is missing.
 */
export function zakatGregorianDate(draft: Draft): string | null {
  const parsed = parseHijriDate(draft.zakatDate);
  if (!parsed.ok) return null;
  const date = hijriToGregorian(parsed.date);
  return date === null ? null : addDays(date, draft.zakatDate.adjustment);
}

/** The warning when the price date is not the zakat date. */
export function priceDateWarning(draft: Draft): string | null {
  const zakatDate = zakatGregorianDate(draft);
  // A date input can hold a year that is not four digits while being typed.
  if (zakatDate === null || !/^\d{4}-\d{2}-\d{2}$/.test(draft.prices.date)) return null;
  try {
    return priceAge(draft.prices.date, zakatDate).warning;
  } catch {
    return null;
  }
}

export function validateSetup(draft: Draft): FieldError[] {
  const zakatDate = parseHijriDate(draft.zakatDate);
  const errors = zakatDate.ok ? [] : zakatDate.errors;

  if (draft.wealthFellToZero === null) {
    errors.push({ field: "fell", message: DRAFT_MESSAGES.fell });
  } else if (draft.wealthFellToZero) {
    const newStart = parseHijriDate(draft.newStartDate, "new-");
    if (!newStart.ok) errors.push(...newStart.errors);
  }
  return errors;
}

/** Whether anything has been entered on a step. */
export function hasEntries(draft: Draft, step: AssetStepId): boolean {
  switch (step) {
    case "cash":
      return draft.cash.trim() !== "";
    case "bank":
      return draft.bankAccounts.length > 0;
    case "gold":
      return draft.goldItems.length > 0;
    case "silver":
      return !isWeightEmpty(draft.silver);
    case "business-stock":
      return draft.stockItems.length > 0;
  }
}

export const saidNone = (draft: Draft, step: AssetStepId) =>
  !hasEntries(draft, step) && draft.none[step] === true;

function money(field: string, text: string): FieldError[] {
  const parsed = parseRupees(text);
  return parsed.ok ? [] : [{ field, message: parsed.message }];
}

function validateAssets(draft: Draft, step: AssetStepId): FieldError[] {
  switch (step) {
    case "cash":
      return money("cash", draft.cash);
    case "bank":
      return draft.bankAccounts.flatMap((a) => money(`bank-${a.id}-balance`, a.balance));
    case "business-stock":
      return draft.stockItems.flatMap((s) => money(`stock-${s.id}-value`, s.value));
    case "silver": {
      const weight = parseWeight(draft.silver);
      return weight.ok ? [] : [{ field: `silver-${weight.field}`, message: weight.message }];
    }
    case "gold":
      return draft.goldItems.flatMap((item) => {
        const errors: FieldError[] = [];
        if (item.karat === null) {
          errors.push({ field: `gold-${item.id}-karat`, message: DRAFT_MESSAGES.karat });
        }
        const weight = parseWeight(item.weight);
        if (!weight.ok) {
          errors.push({ field: `gold-${item.id}-${weight.field}`, message: weight.message });
        }
        return errors;
      });
  }
}

/** The gold entries that are complete enough to be calculated. */
export function goldHoldings(draft: Draft): GoldHolding[] {
  return draft.goldItems.flatMap((item): GoldHolding[] => {
    const weight = parseWeight(item.weight);
    if (item.karat === null || !weight.ok) return [];
    return [
      {
        label: item.name.trim() || undefined,
        karat: item.karat,
        grams: milligramsToGrams(weight.milligrams),
        use: item.use,
      },
    ];
  });
}

export const heldKarats = (draft: Draft): Karat[] => karatsHeld(goldHoldings(draft));

/** Changes whenever anything the person is asked to confirm changes. */
export function priceFingerprint(draft: Draft): string {
  const { unit, kind, date, gold, silver } = draft.prices;
  return JSON.stringify([
    unit,
    kind,
    date,
    heldKarats(draft).map((karat) => [karat, gold[karat].trim()]),
    silver.trim(),
  ]);
}

export type PricesResult = { ok: true; rates: Rates } | { ok: false; errors: FieldError[] };

/** Everything about the typed prices except the confirmation. */
export function readPrices(draft: Draft): PricesResult {
  const { prices } = draft;
  const held = heldKarats(draft);
  const errors: FieldError[] = [];

  if (prices.unit === null) errors.push({ field: "unit", message: RATE_MESSAGES.unit });
  if (prices.date === "") errors.push({ field: "price-date", message: RATE_MESSAGES.date });

  // Only the karats held are used. A price is never worked out from another.
  const goldPaisas: Partial<Record<Karat, number>> = {};
  for (const karat of KARATS.filter((k) => held.includes(k))) {
    if (prices.gold[karat].trim() === "") {
      errors.push({ field: `price-${karat}`, message: priceNeededMessage(karat) });
      continue;
    }
    const parsed = parseRupees(prices.gold[karat]);
    if (parsed.ok) goldPaisas[karat] = parsed.value;
    else errors.push({ field: `price-${karat}`, message: parsed.message });
  }

  let silverPaisas: number | undefined;
  if (prices.silver.trim() === "") {
    errors.push({ field: "price-silver", message: RATE_MESSAGES.number });
  } else {
    const parsed = parseRupees(prices.silver);
    if (parsed.ok) silverPaisas = parsed.value;
    else errors.push({ field: "price-silver", message: parsed.message });
  }

  if (errors.length > 0) return { ok: false, errors };

  const result = buildRates(
    { unit: prices.unit, kind: prices.kind, date: prices.date, goldPaisas, silverPaisas },
    held,
  );
  if (result.ok) return result;

  const fields: Record<string, string> = {
    unit: "unit",
    date: "price-date",
    silverPaisas: "price-silver",
  };
  return {
    ok: false,
    errors: result.errors.map(({ path, message }) => ({
      field: fields[path] ?? path.replace("goldPaisas.", "price-"),
      message,
    })),
  };
}

export const pricesConfirmed = (draft: Draft) =>
  draft.prices.confirmed === priceFingerprint(draft);

/** What stops the person leaving a step. */
export function validateStep(draft: Draft, step: StepId): FieldError[] {
  if (step === "prices") {
    const prices = readPrices(draft);
    if (!prices.ok) return prices.errors;
    return pricesConfirmed(draft) ? [] : [{ field: "confirm", message: DRAFT_MESSAGES.confirm }];
  }
  if (saidNone(draft, step)) return [];
  if (!hasEntries(draft, step)) {
    // Single-value steps point at their field; list steps at the add button.
    if (step === "cash") return [{ field: "cash", message: MESSAGES.number }];
    if (step === "silver") return [{ field: "silver-weight", message: MESSAGES.number }];
    return [{ field: "add", message: DRAFT_MESSAGES.addOne }];
  }
  return validateAssets(draft, step);
}
