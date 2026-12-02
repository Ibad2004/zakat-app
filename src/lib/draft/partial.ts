// A calculation from whatever is complete so far. The "Zakat so far" bar and the
// question "is a silver price needed?" use it, because neither can wait for every
// form to be finished. Entries that are not complete are left out and counted,
// never guessed. The result screen does not use it: it needs every answer
// (toEngineInput.ts).
import { classifyAssets } from "../zakat/calculate";
import { isGoldOnly } from "../zakat/nisab";
import type { HijriDate, Karat, Rates, ZakatInput } from "../zakat/types";
import type { Draft } from "./draft";
import { emptyEngineInput } from "./emptyEngineInput";
import { committeeAmounts, goldHoldings, hasExcess, parseInstalmentCount } from "./items";
import { parseRupees } from "./parse";
import { isWeightEmpty, milligramsToGrams, parseWeight } from "./weight";
import { saidNone } from "./flow";

export interface PartialInput {
  input: ZakatInput;
  /** How many entries were left out because they are not complete yet. */
  skipped: number;
}

const amount = (text: string): number | null => {
  const parsed = parseRupees(text);
  return parsed.ok ? parsed.value : null;
};

const label = (name: string) => name.trim() || undefined;

export function partialInput(draft: Draft, zakatDate: HijriDate, rates: Rates): PartialInput {
  let skipped = 0;
  /** Keeps the entries that can be read, and counts the others. */
  const keep = <Item, Out>(items: readonly Item[], read: (item: Item) => Out | null): Out[] =>
    items.flatMap((item) => {
      const out = read(item);
      if (out === null) skipped++;
      return out === null ? [] : [out];
    });

  const cash = saidNone(draft, "cash") ? null : amount(draft.cash);
  if (draft.cash.trim() !== "" && cash === null) skipped++;

  const silver = parseWeight(draft.silver);
  if (!isWeightEmpty(draft.silver) && !silver.ok) skipped++;

  const gold = goldHoldings(draft);
  skipped += draft.goldItems.length - gold.length;

  const bankDeduction = saidNone(draft, "bank-deduction") ? null : amount(draft.bankDeduction);
  if (draft.bankDeduction.trim() !== "" && bankDeduction === null) skipped++;

  const mahr = draft.deferredMahr.trim() === "" ? 0 : amount(draft.deferredMahr);
  if (mahr === null) skipped++;

  const input: ZakatInput = {
    ...emptyEngineInput(),
    zakatDate,
    wealthFellToZeroSinceYearStart: draft.wealthFellToZero === true,
    rates,
    cashPaisas: cash ?? 0,
    bankBalances: keep(draft.bankAccounts, (item) => {
      const value = amount(item.balance);
      return value === null ? null : { label: label(item.name), amountPaisas: value };
    }),
    gold,
    silverGrams: silver.ok ? milligramsToGrams(silver.milligrams) : 0,
    businessStock: keep(draft.stockItems, (item) => {
      const value = amount(item.value);
      return value === null ? null : { label: label(item.name), marketValuePaisas: value };
    }),
    moneyOwedToThem: keep(draft.moneyOwed, (item) => {
      const value = amount(item.amount);
      return value === null || item.expectation === null
        ? null
        : { label: label(item.name), amountPaisas: value, expectation: item.expectation };
    }),
    shares: keep(draft.shares, (item) => {
      const value = amount(item.value);
      if (value === null || item.purpose === null) return null;
      const part = item.purpose === "long-term" ? amount(item.zakatablePart) : null;
      return {
        label: label(item.name),
        purpose: item.purpose,
        marketValuePaisas: value,
        // A part that is not readable, or is more than the value, is not sent.
        ...(part !== null && part <= value ? { zakatablePartPaisas: part } : {}),
      };
    }),
    prizeBonds: keep(draft.prizeBonds, (item) => {
      const value = amount(item.value);
      return value === null ? null : { label: label(item.name), faceValuePaisas: value };
    }),
    plots: keep(draft.plots, (item) => {
      const value = amount(item.value);
      return value === null || item.intention === null
        ? null
        : {
            label: label(item.name),
            currentMarketValuePaisas: value,
            firmResaleIntention: item.intention === "resell",
          };
    }),
    committees: keep(draft.committees, (item) => {
      const amounts = committeeAmounts(item);
      if (amounts === null) return null;
      // The engine rejects a part-payment, and an extra amount needs its answer.
      if (amounts.received > 0 && amounts.received < amounts.paidIn) return null;
      if (hasExcess(item) && item.repaidWithinYear === null) return null;
      return {
        label: label(item.name),
        paidInPaisas: amounts.paidIn,
        receivedPaisas: amounts.received,
        ...(hasExcess(item) ? { excessRepaidWithinComingYear: item.repaidWithinYear! } : {}),
      };
    }),
    providentFunds: keep(draft.providentFunds, (item) => {
      const value = amount(item.amount);
      return value === null || item.contribution === null || item.received === null
        ? null
        : {
            label: label(item.name),
            contribution: item.contribution,
            received: item.received,
            amountPaisas: value,
          };
    }),
    debts: {
      shortTerm: keep(draft.dueDebts, (item) => {
        const value = amount(item.amount);
        return value === null ? null : { label: label(item.name), amountPaisas: value };
      }),
      longTerm: keep(draft.loans, (loan) => {
        const outstanding = amount(loan.outstanding);
        const instalment = amount(loan.instalment);
        const count = parseInstalmentCount(loan);
        if (outstanding === null || instalment === null || !count.ok || loan.frequency === null) {
          return null;
        }
        return {
          label: label(loan.name),
          outstandingPaisas: outstanding,
          instalmentPaisas: instalment,
          instalmentsDueInComingYear: count.value,
        };
      }),
      deferredMahrPaisas: mahr ?? 0,
    },
    bankDeductionPaisas: bankDeduction ?? 0,
  };
  return { input, skipped };
}

/**
 * Prices only for working out what is counted, never shown. Any positive price
 * gives the same answer to "is this gold, silver or something else?".
 */
function standInRates(draft: Draft): Rates {
  const gold: Partial<Record<Karat, number>> = {};
  for (const item of goldHoldings(draft)) gold[item.karat] = 1_000_000;
  return {
    goldPerGramPaisas: gold,
    silverPerGramPaisas: 100_000,
    kind: "market",
    source: "user",
    date: "2026-01-01",
  };
}

const ANY_DATE: HijriDate = { year: 1448, month: 1, day: 1 };

/**
 * Rules 1.1 and 1.2: the silver nisab is used unless the person owns gold and
 * nothing else zakatable, so the silver price is needed unless the counted
 * wealth is gold alone. Decided by the engine's own classification.
 */
export function silverPriceNeeded(draft: Draft): boolean {
  const { input } = partialInput(draft, ANY_DATE, standInRates(draft));
  return !isGoldOnly(classifyAssets(input).counted);
}
