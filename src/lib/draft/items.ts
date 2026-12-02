// Small readings of the draft that several modules share. validate.ts re-exports
// them, so they can be imported from either file.
import { MESSAGES } from "../zakat/schema";
import type { GoldHolding } from "../zakat/types";
import {
  FREQUENCIES,
  type AssetStepId,
  type CommitteeDraft,
  type Draft,
  type Frequency,
  type LoanDraft,
} from "./draft";
import { parseRupees, toLatinDigits, type Parsed } from "./parse";
import { isWeightEmpty, milligramsToGrams, parseWeight } from "./weight";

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
    case "money-owed":
      return draft.moneyOwed.length > 0;
    case "shares":
      return draft.shares.length > 0 || draft.prizeBonds.length > 0;
    case "plots":
      return draft.plots.length > 0;
    case "committee":
      return draft.committees.length > 0;
    case "provident-fund":
      return draft.providentFunds.length > 0;
    case "debts":
      return (
        draft.dueDebts.length > 0 || draft.loans.length > 0 || draft.deferredMahr.trim() !== ""
      );
    case "bank-deduction":
      return draft.bankDeduction.trim() !== "";
  }
}

/** A whole number from 0 to the engine's limit of 1000. */
export function parseCount(text: string): Parsed {
  const clean = toLatinDigits(text).trim();
  if (/^[-−]\s*\d/.test(clean)) return { ok: false, message: MESSAGES.negative };
  if (clean === "") return { ok: false, message: MESSAGES.number };
  if (!/^\d+$/.test(clean)) return { ok: false, message: MESSAGES.wholeCount };
  const value = Number(clean);
  return value > 1000 ? { ok: false, message: MESSAGES.tooLarge } : { ok: true, value };
}

/** The most instalments that can fall in one year, for how often they are paid. */
export const instalmentCap = (frequency: Frequency) => FREQUENCIES[frequency].perYear;

export function capMessage(frequency: Frequency): string {
  const cap = instalmentCap(frequency);
  return `Paid ${FREQUENCIES[frequency].label.toLowerCase()}, at most ${cap} ${
    cap === 1 ? "instalment falls" : "instalments fall"
  } in one year. Enter ${cap} or fewer`;
}

/** The count, read and held to the cap. The number is never changed for the person. */
export function parseInstalmentCount(loan: LoanDraft): Parsed {
  const count = parseCount(loan.count);
  if (!count.ok || loan.frequency === null) return count;
  return count.value > instalmentCap(loan.frequency)
    ? { ok: false, message: capMessage(loan.frequency) }
    : count;
}

/** Null until both amounts can be read. */
export function committeeAmounts(item: CommitteeDraft) {
  const paidIn = parseRupees(item.paidIn);
  const received = parseRupees(item.received);
  return paidIn.ok && received.ok ? { paidIn: paidIn.value, received: received.value } : null;
}

/** Whether more has been received than paid in, which makes the rest a debt. */
export function hasExcess(item: CommitteeDraft): boolean {
  const amounts = committeeAmounts(item);
  return amounts !== null && amounts.received > amounts.paidIn;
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

