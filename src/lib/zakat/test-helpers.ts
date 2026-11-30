// Shared setup for the tests. Prices are round made-up figures, not market rates.
import { calculateZakat } from "./calculate";
import type { InputError, ZakatInput, ZakatReport } from "./types";

export const rupees = (amount: number) => amount * 100;

/** Per gram: silver Rs 300; gold 24K Rs 30,000, 22K Rs 27,500, 21K Rs 26,250, 18K Rs 22,500. */
export const SILVER_PRICE = rupees(300);
export const SILVER_NISAB_VALUE = rupees(183_708); // 612.36 g x Rs 300

export function makeInput(changes: Partial<ZakatInput> = {}): ZakatInput {
  return {
    zakatDate: { year: 1448, month: 9, day: 1 },
    wealthFellToZeroSinceYearStart: false,
    rates: {
      goldPerGramPaisas: {
        24: rupees(30_000),
        22: rupees(27_500),
        21: rupees(26_250),
        18: rupees(22_500),
      },
      silverPerGramPaisas: SILVER_PRICE,
      kind: "market",
      source: "current",
      date: "2026-11-30",
    },
    cashPaisas: 0,
    bankBalances: [],
    gold: [],
    silverGrams: 0,
    businessStock: [],
    moneyOwedToThem: [],
    shares: [],
    prizeBonds: [],
    plots: [],
    committees: [],
    providentFunds: [],
    otherItems: [],
    debts: { shortTerm: [], longTerm: [], deferredMahrPaisas: 0 },
    bankDeductionPaisas: 0,
    ...changes,
  };
}

export function debts(changes: Partial<ZakatInput["debts"]>): ZakatInput["debts"] {
  return { shortTerm: [], longTerm: [], deferredMahrPaisas: 0, ...changes };
}

export function report(changes: Partial<ZakatInput> = {}): ZakatReport {
  const result = calculateZakat(makeInput(changes));
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.report;
}

export function errorsFor(input: unknown): InputError[] {
  const result = calculateZakat(input);
  if (result.ok) throw new Error("Expected the input to be rejected");
  return result.errors;
}
