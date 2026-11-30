// The nisab (section 1) and the comparison with it (section 7, steps 3 to 5).
import { metalValuePaisas } from "./money";
import type { CountedLine, Karat, NisabResult, Rates } from "./types";

/** Rule 1.3 */
export const GOLD_NISAB_MILLIGRAMS = 87_480;
export const SILVER_NISAB_MILLIGRAMS = 612_360;

/** Rules 1.1 and 1.2: gold nisab only for gold and nothing else zakatable. */
export function isGoldOnly(counted: readonly CountedLine[]): boolean {
  const owned = counted.filter((line) => line.amountPaisas > 0);
  return owned.length > 0 && owned.every((line) => line.category === "gold");
}

export interface NisabCheck {
  nisab: NisabResult;
  /** Null when the rules document does not decide the comparison. */
  meets: boolean | null;
}

export function silverNisabCheck(
  netWealthPaisas: number,
  rates: Rates,
  onlySilver: boolean,
): NisabCheck {
  const valuePaisas = metalValuePaisas(SILVER_NISAB_MILLIGRAMS, rates.silverPerGramPaisas);
  return {
    nisab: {
      metal: "silver",
      ruleId: onlySilver ? "1" : "1.1",
      reason: onlySilver
        ? "Only silver is owned, so the silver nisab applies."
        : "Anything other than gold alone uses the silver nisab: everything is added together and compared with the value of 612.36 g of silver.",
      milligrams: SILVER_NISAB_MILLIGRAMS,
      comparedBy: "value",
      valuePaisas,
    },
    meets: netWealthPaisas > 0 && netWealthPaisas >= valuePaisas,
  };
}

export interface GoldWeight {
  karat: Karat;
  milligrams: number;
}

/**
 * Gold nisab. The doc gives it as a weight (87.48 g) and does not say which
 * karat's price turns it into money. So:
 * - total weight below 87.48 g: not met (debts can only lower it);
 * - weight at or above it with no debts: met;
 * - with debts, one karat: net wealth is compared with 87.48 g of that karat;
 * - with debts, several karats: decided only when every held karat's price
 *   gives the same answer. Otherwise it is left undetermined.
 */
export function goldNisabCheck(
  netWealthPaisas: number,
  subtractedDebtsPaisas: number,
  weights: readonly GoldWeight[],
  rates: Rates,
): NisabCheck {
  const held = weights.filter((w) => w.milligrams > 0);
  const totalMilligrams = held.reduce((total, w) => total + w.milligrams, 0);
  const values = held.map((w) =>
    // Validation guarantees a price for every karat that has weight.
    metalValuePaisas(GOLD_NISAB_MILLIGRAMS, rates.goldPerGramPaisas[w.karat]!),
  );
  const lowest = Math.min(...values);
  const highest = Math.max(...values);

  const base = {
    metal: "gold" as const,
    ruleId: "1.2" as const,
    reason: "Only gold is owned and nothing else zakatable, so the gold nisab of 87.48 g applies.",
    milligrams: GOLD_NISAB_MILLIGRAMS,
    valuePaisas: held.length === 1 ? values[0] : null,
  };

  if (totalMilligrams < GOLD_NISAB_MILLIGRAMS) {
    return { nisab: { ...base, comparedBy: "weight" }, meets: false };
  }
  if (subtractedDebtsPaisas === 0) {
    return { nisab: { ...base, comparedBy: "weight" }, meets: true };
  }

  const nisab: NisabResult = { ...base, comparedBy: "value" };
  if (netWealthPaisas <= 0 || netWealthPaisas < lowest) return { nisab, meets: false };
  if (netWealthPaisas >= highest) return { nisab, meets: true };
  return { nisab, meets: null };
}
