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
    // Not asked for yet: issues #11 and #12.
    moneyOwedToThem: [],
    shares: [],
    prizeBonds: [],
    plots: [],
    committees: [],
    providentFunds: [],
    otherItems: [],
    debts: { shortTerm: [], longTerm: [], deferredMahrPaisas: 0 },
    bankDeductionPaisas: 0,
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
