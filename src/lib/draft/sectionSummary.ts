// The one line a folded part of the Calculate page shows, such as "10 tola" or
// "Rs 12,00,000". It only repeats what was typed, added up; the calculation is
// the engine's (see live.ts and the result).
import { MILLIGRAMS_PER_TOLA } from "../zakat/money";
import { KARATS } from "../rates/schema";
import { dateSummary } from "./dateSummary";
import type { AssetStepId, Draft, WeightFields } from "./draft";
import { ownedCount, saidNone } from "./flow";
import { formatRupees } from "./format";
import { formatHijri } from "./hijri";
import { parseRupees } from "./parse";
import type { Section } from "./steps";
import { isWeightEmpty, parseWeight } from "./weight";

/** The sum of the amounts that can be read. Null when none can. */
function total(texts: string[]): number | null {
  let sum = 0;
  let any = false;
  for (const text of texts) {
    const parsed = parseRupees(text);
    if (parsed.ok) {
      sum += parsed.value;
      any = true;
    }
  }
  return any ? sum : null;
}

const rupees = (texts: string[]) => {
  const sum = total(texts);
  return sum === null ? null : formatRupees(sum);
};

/** A weight in tola, to two decimal places at most, as "10 tola". */
function tola(weights: WeightFields[]): string | null {
  let milligrams = 0;
  let any = false;
  for (const weight of weights) {
    if (isWeightEmpty(weight)) continue;
    const parsed = parseWeight(weight);
    if (parsed.ok) {
      milligrams += parsed.milligrams;
      any = true;
    }
  }
  if (!any) return null;
  const value = Math.round((milligrams / MILLIGRAMS_PER_TOLA) * 100) / 100;
  return `${value} tola`;
}

function formSummary(draft: Draft, step: AssetStepId): string | null {
  if (saidNone(draft, step)) return "None";
  switch (step) {
    case "cash":
      return rupees([draft.cash]);
    case "bank":
      return rupees(draft.bankAccounts.map((item) => item.balance));
    case "gold":
      return tola(draft.goldItems.map((item) => item.weight));
    case "silver":
      return tola([draft.silver]);
    case "business-stock":
      return rupees(draft.stockItems.map((item) => item.value));
    case "money-owed":
      return rupees(draft.moneyOwed.map((item) => item.amount));
    case "shares":
      return rupees([
        ...draft.shares.map((item) => item.value),
        ...draft.prizeBonds.map((item) => item.value),
      ]);
    case "plots":
      return rupees(draft.plots.map((item) => item.value));
    case "committee":
      return rupees(draft.committees.map((item) => item.paidIn));
    case "provident-fund":
      return rupees(draft.providentFunds.map((item) => item.amount));
    case "debts":
      return rupees([
        ...draft.dueDebts.map((item) => item.amount),
        ...draft.loans.map((item) => item.outstanding),
        draft.deferredMahr,
      ]);
    case "bank-deduction":
      return rupees([draft.bankDeduction]);
  }
}

function pricesSummary(draft: Draft): string | null {
  const { prices } = draft;
  const unit = prices.unit === "per-gram" ? "per gram" : "per tola";
  const karat = KARATS.find((value) => prices.gold[value].trim() !== "");
  const gold = karat ? rupees([prices.gold[karat]]) : null;
  const silver = rupees([prices.silver]);
  const parts = [gold && `${karat}K gold ${gold}`, silver && `silver ${silver}`].filter(Boolean);
  return parts.length === 0 ? null : `${parts.join(", ")} ${unit}`;
}

/** What a folded part shows. Null when nothing has been given yet. */
export function sectionSummary(draft: Draft, section: Section, today: string): string | null {
  switch (section) {
    case "setup": {
      const summary = dateSummary(draft, today);
      return summary ? `Zakat date ${formatHijri(summary.zakatDate.hijri)}` : null;
    }
    case "owned": {
      const count = ownedCount(draft);
      return count === 0 ? null : `${count} ticked`;
    }
    case "prices":
      return pricesSummary(draft);
    default:
      return formSummary(draft, section);
  }
}
