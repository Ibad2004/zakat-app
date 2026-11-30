// Money and weight arithmetic.
//
// Units: money is a whole number of paisas and weight is a whole number of
// milligrams, so no fraction of either is carried from one step to the next.
//
// Rounding rule:
//   1. A metal value (milligrams x paisas per gram / 1000) is rounded to the
//      nearest paisa, with half a paisa rounded up. The weight is totalled for
//      each karat, and for silver, before it is valued once. The nisab value is
//      rounded the same way.
//   2. Zakat (one fortieth of net wealth) is rounded UP to the next whole
//      paisa, so rounding never leaves any of the amount unpaid.
// Nothing else is rounded. Multiplication and division use BigInt.

const MILLIGRAMS_PER_GRAM = 1000;

/** From section 1: 7.5 tola = 87.48 g and 52.5 tola = 612.36 g. */
export const MILLIGRAMS_PER_TOLA = 11_664;

export function gramsToMilligrams(grams: number): number {
  return Math.round(grams * MILLIGRAMS_PER_GRAM);
}

/** Converts tola to whole milligrams, rounded to the nearest milligram. */
export function tolaToMilligrams(tola: number): number {
  return Math.round(tola * MILLIGRAMS_PER_TOLA);
}

/** True when the weight has no more than 3 decimal places. */
export function isWholeMilligrams(grams: number): boolean {
  // The nearest double to a 3-decimal number survives this round trip exactly.
  return gramsToMilligrams(grams) / MILLIGRAMS_PER_GRAM === grams;
}

export function metalValuePaisas(milligrams: number, pricePerGramPaisas: number): number {
  const scaled = BigInt(milligrams) * BigInt(pricePerGramPaisas);
  const half = BigInt(MILLIGRAMS_PER_GRAM / 2);
  return Number((scaled + half) / BigInt(MILLIGRAMS_PER_GRAM));
}

/** One fortieth of a positive net wealth (Rule 1.4); zero for zero or less. */
export function zakatOnPaisas(netWealthPaisas: number): number {
  if (netWealthPaisas <= 0) return 0;
  return Number((BigInt(netWealthPaisas) + BigInt(39)) / BigInt(40));
}

export function sumPaisas(amounts: readonly number[]): number {
  return amounts.reduce((total, amount) => total + amount, 0);
}
