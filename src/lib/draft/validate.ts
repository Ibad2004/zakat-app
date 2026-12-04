// Checks one screen of the draft. The wizard and toEngineInput.ts both use
// these, so Next and Calculate always agree. "field" is the id of the control.
import { priceAge } from "../rates/age";
import { buildRates, karatsHeld, priceNeededMessage } from "../rates/build";
import { KARATS, RATE_MESSAGES } from "../rates/schema";
import { MESSAGES } from "../zakat/schema";
import type { Karat, Rates } from "../zakat/types";
import {
  type AssetStepId,
  type CommitteeDraft,
  type Draft,
  type PriceOrigin,
  type HijriFields,
  type ShareDraft,
} from "./draft";
import {
  addDays,
  calendarSupported,
  HIJRI_YEARS,
  hijriToGregorian,
  type HijriDay,
} from "./hijri";
import { parseRupees, toLatinDigits } from "./parse";
import type { StepId } from "./steps";
import { parseGregorianDate, readHijriFields } from "./calendar";
import { compareHijri, hijriOn, todayLocal } from "./zakatYear";
import { saidNone } from "./flow";
import { silverPriceNeeded } from "./partial";
import { parseWeight } from "./weight";
import {
  capMessage,
  committeeAmounts,
  goldHoldings,
  hasEntries,
  hasExcess,
  instalmentCap,
  parseCount,
  parseInstalmentCount,
} from "./items";

export {
  saidNone,
  capMessage,
  committeeAmounts,
  goldHoldings,
  hasEntries,
  hasExcess,
  instalmentCap,
  parseCount,
  parseInstalmentCount,
};

/** A typed price that stands in for a silver price that is not needed. Any price in range would do. */
export const SILVER_STAND_IN_PAISAS = 100_000;

export const SILVER_NEEDED_MESSAGE = "Enter the silver price. It is needed for the nisab";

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
  frequency: "Choose how often the instalments are paid",
  expectation: "Choose strong or doubtful",
  purpose: "Choose why you hold these shares",
  intention: "Choose what you mean to do with it",
  contribution: "Choose compulsory or voluntary",
  received: "Choose yes or no",
  unanswered: "This step has not been answered",
  outOfRange: "This date is outside the years the app can use",
  afterToday: "This day is after today. Enter a day that has already come",
  priceDate: "Enter the date you looked up the prices",
  chooseOne: "Choose at least one",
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

/**
 * A date of the setup screen, as typed in the person's chosen calendar. The
 * Hijri fields have ids with the prefix; the Gregorian ones add "g-".
 */
function validateDate(
  draft: Draft,
  hijri: HijriFields,
  gregorian: HijriFields,
  prefix: string,
): FieldError[] {
  if (draft.dateCalendar === "hijri") {
    const parsed = parseHijriDate(hijri, prefix);
    return parsed.ok ? [] : parsed.errors;
  }
  const typed = parseGregorianDate(gregorian, `${prefix}g-`);
  if (!typed.ok) return typed.errors;
  // The Hijri date it falls on must be one the app can use.
  const parsed = parseHijriDate(hijri);
  return parsed.ok ? [] : [{ field: `${prefix}g-year`, message: DRAFT_MESSAGES.outOfRange }];
}

/** A day that must already have come, such as the day the nisab was first owned. */
function validatePastDate(
  draft: Draft,
  hijri: HijriFields,
  gregorian: HijriFields,
  prefix: string,
  today: string,
): FieldError[] {
  const errors = validateDate(draft, hijri, gregorian, prefix);
  if (errors.length > 0 || !calendarSupported()) return errors;
  const date = readHijriFields(hijri);
  if (date && compareHijri(date, hijriOn(today, draft.zakatDate.adjustment)) > 0) {
    const field = draft.dateCalendar === "hijri" ? `${prefix}day` : `${prefix}g-day`;
    return [{ field, message: DRAFT_MESSAGES.afterToday }];
  }
  return [];
}

/**
 * The zakat date, given directly or worked out from the day the nisab was
 * first owned, and the new start date when wealth fell to zero (Rule 2.2).
 * Whether wealth fell to zero is a link on the screen: not choosing it means no.
 */
export function validateSetup(draft: Draft, today = todayLocal()): FieldError[] {
  const errors =
    draft.dateChoice === "know"
      ? validateDate(draft, draft.zakatDate, draft.gregorianDate, "")
      : validatePastDate(draft, draft.firstOwnedDate, draft.firstOwnedGregorian, "first-", today);

  // The zakat date worked out must be one the app can use.
  if (errors.length === 0 && draft.dateChoice === "first-owned" && !parseHijriDate(draft.zakatDate).ok) {
    const field = draft.dateCalendar === "hijri" ? "first-year" : "first-g-year";
    errors.push({ field, message: DRAFT_MESSAGES.outOfRange });
  }

  if (draft.wealthFellToZero) {
    errors.push(
      ...validatePastDate(draft, draft.newStartDate, draft.newStartGregorian, "new-", today),
    );
  }
  return errors;
}

function money(field: string, text: string): FieldError[] {
  const parsed = parseRupees(text);
  return parsed.ok ? [] : [{ field, message: parsed.message }];
}

const chosen = (field: string, value: unknown, message: string): FieldError[] =>
  value === null ? [{ field, message }] : [];

function validateCommittee(item: CommitteeDraft): FieldError[] {
  const prefix = `bc-${item.id}`;
  const errors = [
    ...money(`${prefix}-paid`, item.paidIn),
    ...money(`${prefix}-received`, item.received),
  ];
  const amounts = committeeAmounts(item);
  if (amounts === null) return errors;
  // The engine rejects this case, because the rules do not cover it.
  if (amounts.received > 0 && amounts.received < amounts.paidIn) {
    errors.push({ field: `${prefix}-received`, message: MESSAGES.committeePartial });
  }
  if (hasExcess(item) && item.repaidWithinYear === null) {
    errors.push({ field: `${prefix}-repaid`, message: MESSAGES.committeeRepayment });
  }
  return errors;
}

/** The zakatable part is optional, and cannot be more than the market value. */
function validateShare(item: ShareDraft): FieldError[] {
  const prefix = `share-${item.id}`;
  const errors = [
    ...chosen(`${prefix}-purpose`, item.purpose, DRAFT_MESSAGES.purpose),
    ...money(`${prefix}-value`, item.value),
  ];
  if (item.purpose !== "long-term" || item.zakatablePart.trim() === "") return errors;

  const part = parseRupees(item.zakatablePart);
  const value = parseRupees(item.value);
  if (!part.ok) errors.push({ field: `${prefix}-part`, message: part.message });
  else if (value.ok && part.value > value.value) {
    errors.push({ field: `${prefix}-part`, message: MESSAGES.zakatablePart });
  }
  return errors;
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
    case "money-owed":
      return draft.moneyOwed.flatMap((item) => [
        ...money(`owed-${item.id}-amount`, item.amount),
        ...chosen(`owed-${item.id}-expectation`, item.expectation, DRAFT_MESSAGES.expectation),
      ]);
    case "shares":
      return [
        ...draft.shares.flatMap(validateShare),
        ...draft.prizeBonds.flatMap((b) => money(`bond-${b.id}-value`, b.value)),
      ];
    case "plots":
      return draft.plots.flatMap((item) => [
        ...money(`plot-${item.id}-value`, item.value),
        ...chosen(`plot-${item.id}-intention`, item.intention, DRAFT_MESSAGES.intention),
      ]);
    case "committee":
      return draft.committees.flatMap(validateCommittee);
    case "provident-fund":
      return draft.providentFunds.flatMap((item) => [
        ...chosen(`pf-${item.id}-contribution`, item.contribution, DRAFT_MESSAGES.contribution),
        ...chosen(`pf-${item.id}-received`, item.received, DRAFT_MESSAGES.received),
        ...money(`pf-${item.id}-amount`, item.amount),
      ]);
    case "debts":
      return [
        ...draft.dueDebts.flatMap((d) => money(`due-${d.id}-amount`, d.amount)),
        ...draft.loans.flatMap((loan) => {
          const count = parseInstalmentCount(loan);
          return [
            ...chosen(`loan-${loan.id}-frequency`, loan.frequency, DRAFT_MESSAGES.frequency),
            ...money(`loan-${loan.id}-outstanding`, loan.outstanding),
            ...money(`loan-${loan.id}-instalment`, loan.instalment),
            ...(count.ok ? [] : [{ field: `loan-${loan.id}-count`, message: count.message }]),
          ];
        }),
        // Left empty when there is none.
        ...(draft.deferredMahr.trim() === "" ? [] : money("mahr", draft.deferredMahr)),
      ];
    case "bank-deduction":
      return money("bank-deduction", draft.bankDeduction);
  }
}

export const heldKarats = (draft: Draft): Karat[] => karatsHeld(goldHoldings(draft));

/** Changes whenever anything the person is asked to confirm changes. */
export function priceFingerprint(draft: Draft): string {
  const { unit, kind, date, gold, silver, origins } = draft.prices;
  // A typed price is written as it always was, so that a confirmation saved before
  // automatic prices still holds. An automatic price also carries its source.
  const row = (text: string, origin: PriceOrigin): string | string[] =>
    origin.kind === "user" ? text.trim() : [text.trim(), origin.source, origin.kind];
  return JSON.stringify([
    unit,
    kind,
    date,
    heldKarats(draft).map((karat) => [karat, row(gold[karat], origins.gold[karat])]),
    row(silver, origins.silver),
  ]);
}

export type PricesResult = { ok: true; rates: Rates } | { ok: false; errors: FieldError[] };

/** Everything about the typed prices except the confirmation. */
export function readPrices(draft: Draft): PricesResult {
  const { prices } = draft;
  const held = heldKarats(draft);
  const errors: FieldError[] = [];

  if (prices.unit === null) errors.push({ field: "unit", message: RATE_MESSAGES.unit });
  if (prices.date === "") errors.push({ field: "price-date", message: DRAFT_MESSAGES.priceDate });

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

  // The silver price is asked for only when the nisab needs it (Rules 1.1 and 1.2).
  // When it is not needed and none was typed, a stand-in price satisfies the engine's
  // input. It is never used: gold alone is compared by weight or by the gold price.
  let silverPaisas: number | undefined;
  if (prices.silver.trim() === "") {
    if (silverPriceNeeded(draft)) {
      errors.push({ field: "price-silver", message: SILVER_NEEDED_MESSAGE });
    } else {
      silverPaisas = SILVER_STAND_IN_PAISAS;
    }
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
  if (result.ok) {
    // Every price used came from a server, none was typed: these are current rates.
    const used = [
      ...held.map((karat) => prices.origins.gold[karat]),
      ...(prices.silver.trim() === "" ? [] : [prices.origins.silver]),
    ];
    const automatic = used.length > 0 && used.every((origin) => origin.kind !== "user");
    return automatic ? { ok: true, rates: { ...result.rates, source: "current" } } : result;
  }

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
    if (step === "bank-deduction") return [{ field: step, message: MESSAGES.number }];
    return [{ field: "add", message: DRAFT_MESSAGES.addOne }];
  }
  return validateAssets(draft, step);
}
