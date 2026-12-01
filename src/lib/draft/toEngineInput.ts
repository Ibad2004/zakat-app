// Turns the draft into the engine's input, or says what is still missing.
// Steps that were not answered are reported, never treated as zero.
import { calculateZakat } from "../zakat/calculate";
import type { ZakatInput } from "../zakat/types";
import type { AssetStepId, Draft } from "./draft";
import { parseRupees } from "./parse";
import { STEPS, type StepId } from "./steps";
import {
  DRAFT_MESSAGES,
  goldHoldings,
  hasEntries,
  hasExcess,
  parseCount,
  parseHijriDate,
  readPrices,
  saidNone,
  validateSetup,
  validateStep,
  type FieldError,
} from "./validate";
import { milligramsToGrams, parseWeight } from "./weight";

export interface Problem extends FieldError {
  /** The screen where it can be fixed. */
  step: StepId | "setup";
}

export type EngineInputResult =
  | { ok: true; input: ZakatInput }
  | { ok: false; problems: Problem[] };

export function listProblems(draft: Draft): Problem[] {
  const setup = validateSetup(draft).map((error) => ({ ...error, step: "setup" as const }));
  const steps = STEPS.flatMap(({ id }) => {
    const unanswered =
      id !== "prices" && !hasEntries(draft, id) && !saidNone(draft, id as AssetStepId);
    const errors = unanswered
      ? [{ field: "step", message: DRAFT_MESSAGES.unanswered }]
      : validateStep(draft, id);
    return errors.map((error) => ({ ...error, step: id }));
  });
  return [...setup, ...steps];
}

const ENGINE_FIELDS: [string, Problem["step"]][] = [
  ["zakatDate", "setup"],
  ["wealthFellToZero", "setup"],
  ["rates", "prices"],
  ["cashPaisas", "cash"],
  ["bankBalances", "bank"],
  ["gold", "gold"],
  ["silverGrams", "silver"],
  ["businessStock", "business-stock"],
  ["moneyOwedToThem", "money-owed"],
  ["shares", "shares"],
  ["prizeBonds", "shares"],
  ["plots", "plots"],
  ["committees", "committee"],
  ["providentFunds", "provident-fund"],
  ["debts", "debts"],
  ["bankDeductionPaisas", "bank-deduction"],
];

/** The screen for an engine error. Errors about the whole input go to cash. */
export function stepForPath(path: string): Problem["step"] {
  return ENGINE_FIELDS.find(([field]) => path.startsWith(field))?.[1] ?? "cash";
}

const paisas = (text: string): number => {
  const parsed = parseRupees(text);
  if (!parsed.ok) throw new Error("Checked by listProblems");
  return parsed.value;
};

const label = (name: string) => name.trim() || undefined;

const count = (text: string): number => {
  const parsed = parseCount(text);
  if (!parsed.ok) throw new Error("Checked by listProblems");
  return parsed.value;
};

/** For answers that listProblems has already made sure of. */
function answered<Value>(value: Value | null): Value {
  if (value === null) throw new Error("Checked by listProblems");
  return value;
}

/** The answers for the steps after business stock. */
function laterInput(draft: Draft) {
  return {
    moneyOwedToThem: draft.moneyOwed.map((item) => ({
      label: label(item.name),
      amountPaisas: paisas(item.amount),
      expectation: answered(item.expectation),
    })),
    shares: draft.shares.map((item) => {
      const purpose = answered(item.purpose);
      // A part typed before the purpose was changed to trade is not sent.
      const hasPart = purpose === "long-term" && item.zakatablePart.trim() !== "";
      return {
        label: label(item.name),
        purpose,
        marketValuePaisas: paisas(item.value),
        ...(hasPart ? { zakatablePartPaisas: paisas(item.zakatablePart) } : {}),
      };
    }),
    prizeBonds: draft.prizeBonds.map((bond) => ({
      label: label(bond.name),
      faceValuePaisas: paisas(bond.value),
    })),
    plots: draft.plots.map((plot) => ({
      label: label(plot.name),
      currentMarketValuePaisas: paisas(plot.value),
      firmResaleIntention: answered(plot.intention) === "resell",
    })),
    committees: draft.committees.map((item) => ({
      label: label(item.name),
      paidInPaisas: paisas(item.paidIn),
      receivedPaisas: paisas(item.received),
      // An answer left over from before the amounts changed is not sent.
      ...(hasExcess(item)
        ? { excessRepaidWithinComingYear: answered(item.repaidWithinYear) }
        : {}),
    })),
    providentFunds: draft.providentFunds.map((fund) => ({
      label: label(fund.name),
      contribution: answered(fund.contribution),
      received: answered(fund.received),
      amountPaisas: paisas(fund.amount),
    })),
    // Not asked for.
    otherItems: [],
    debts: {
      shortTerm: draft.dueDebts.map((debt) => ({
        label: label(debt.name),
        amountPaisas: paisas(debt.amount),
      })),
      longTerm: draft.loans.map((loan) => ({
        label: label(loan.name),
        outstandingPaisas: paisas(loan.outstanding),
        instalmentPaisas: paisas(loan.instalment),
        instalmentsDueInComingYear: count(loan.count),
      })),
      deferredMahrPaisas: draft.deferredMahr.trim() === "" ? 0 : paisas(draft.deferredMahr),
    },
    bankDeductionPaisas: saidNone(draft, "bank-deduction") ? 0 : paisas(draft.bankDeduction),
  } satisfies Partial<ZakatInput>;
}

export function toEngineInput(draft: Draft): EngineInputResult {
  const problems = listProblems(draft);
  if (problems.length > 0) return { ok: false, problems };

  const date = parseHijriDate(draft.zakatDate);
  const prices = readPrices(draft);
  if (!date.ok || !prices.ok) throw new Error("Checked by listProblems");

  const silver = saidNone(draft, "silver") ? null : parseWeight(draft.silver);

  const input: ZakatInput = {
    zakatDate: date.date,
    wealthFellToZeroSinceYearStart: draft.wealthFellToZero === true,
    rates: prices.rates,
    cashPaisas: saidNone(draft, "cash") ? 0 : paisas(draft.cash),
    bankBalances: draft.bankAccounts.map((account) => ({
      label: label(account.name),
      amountPaisas: paisas(account.balance),
    })),
    gold: goldHoldings(draft),
    silverGrams: silver?.ok ? milligramsToGrams(silver.milligrams) : 0,
    businessStock: draft.stockItems.map((item) => ({
      label: label(item.name),
      marketValuePaisas: paisas(item.value),
    })),
    ...laterInput(draft),
  };

  // The engine has the last word, for limits such as very large totals.
  const checked = calculateZakat(input);
  if (!checked.ok) {
    return {
      ok: false,
      problems: checked.errors.map(({ path, message }) => ({
        step: stepForPath(path),
        field: path,
        message,
      })),
    };
  }
  return { ok: true, input };
}
