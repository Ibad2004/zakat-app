// The "Zakat so far" figure. It runs the real engine on what has been entered, and
// says plainly when it cannot give an amount. It never says that no zakat is due
// when the engine has not decided (undetermined) or the year restarts. It is
// information only: the answer is on the result screen.
import { calculateZakat } from "../zakat/calculate";
import type { NotCountedLine, ZakatReport } from "../zakat/types";
import type { Draft } from "./draft";
import { roundUpToRupee } from "./format";
import { partialInput } from "./partial";
import { parseHijriDate, readPrices } from "./validate";

export type LiveEstimate =
  /** Zakat is due on what has been entered. The amount is rounded up to a whole rupee. */
  | { kind: "due"; paisas: number; exactPaisas: number; skipped: number }
  /** Not due on what has been entered, in the engine's own words. */
  | { kind: "below-nisab"; message: string; skipped: number }
  /**
   * No amount can be given yet, and why. `missing` is true when something the
   * person must enter or correct is missing (a date, a price, a wrong entry),
   * and false when the rules themselves leave the amount open.
   */
  | {
      kind: "not-enough";
      reason: string;
      skipped: number;
      missing: boolean;
      /**
       * Set only when the engine refused what was entered, such as a total too
       * large to work with. That is a real error; a date or a price not given
       * yet is not, and is shown calmly.
       */
      error?: true;
    };

export const LIVE_REASONS = {
  date: "Enter your zakat date first.",
  silver:
    "Add the silver price under Gold and silver prices. Your wealth is more than gold alone, so the silver nisab is used.",
  restarted:
    "Your zakat year restarts, so no amount is given for this year. Enter the new start date.",
} as const;

const notEnough = (reason: string, skipped = 0, missing = true): LiveEstimate => ({
  kind: "not-enough",
  reason,
  skipped,
  missing,
});

/** Says which price is missing, in plain words. */
function priceReason(errors: { field: string; message: string }[]): string {
  const [first] = errors;
  if (first.field === "price-silver") return LIVE_REASONS.silver;
  const karat = /^price-(\d+)$/.exec(first.field)?.[1];
  if (karat) return `Add the ${karat}K gold price under Gold and silver prices.`;
  return `The prices are not complete yet. ${first.message}.`;
}

export function liveEstimate(draft: Draft): LiveEstimate {
  const date = parseHijriDate(draft.zakatDate);
  if (!date.ok) return notEnough(LIVE_REASONS.date);

  const prices = readPrices(draft);
  if (!prices.ok) return notEnough(priceReason(prices.errors));

  const { input, skipped } = partialInput(draft, date.date, prices.rates);
  const result = calculateZakat(input);
  if (!result.ok) {
    const reason = `${result.errors[0].message}.`;
    return { kind: "not-enough", reason, skipped, missing: true, error: true };
  }

  const { report } = result;
  switch (report.status) {
    case "due":
      return {
        kind: "due",
        paisas: roundUpToRupee(report.zakatPaisas!),
        exactPaisas: report.zakatPaisas!,
        skipped,
      };
    case "not-due":
      return { kind: "below-nisab", message: report.explanation.message, skipped };
    case "undetermined":
      return notEnough(report.explanation.message, skipped, false);
    case "year-restarted":
      return notEnough(LIVE_REASONS.restarted, skipped, false);
  }
}

/**
 * The engine's report on what has been entered so far: what is counted, the
 * debts, the net wealth and the nisab. Null until the date and the prices allow
 * the engine to run. The same engine gives the result.
 */
export function liveReport(draft: Draft): ZakatReport | null {
  const date = parseHijriDate(draft.zakatDate);
  const prices = readPrices(draft);
  if (!date.ok || !prices.ok) return null;
  const result = calculateZakat(partialInput(draft, date.date, prices.rates).input);
  return result.ok ? result.report : null;
}

/**
 * What the engine leaves out of what has been entered so far, in its own words.
 * Null until the date and the prices allow the engine to run.
 */
export function liveNotCounted(draft: Draft): NotCountedLine[] | null {
  return liveReport(draft)?.notCounted ?? null;
}
