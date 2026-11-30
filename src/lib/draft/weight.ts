// A weight typed as tola, masha and grams, added together.
// 1 tola = 11,664 mg and 1 tola = 12 masha, so 1 masha = 972 mg.
//
// The total is rounded once, to the nearest milligram with half rounded up,
// because the engine takes grams with at most 3 decimal places. Whole tola and
// masha need no rounding.
import { MILLIGRAMS_PER_TOLA } from "../zakat/money";
import type { WeightFields } from "./draft";
import { parseThousandths } from "./parse";

export const MILLIGRAMS_PER_MASHA = MILLIGRAMS_PER_TOLA / 12;
const MILLIGRAMS_PER_GRAM = 1000;
// The engine accepts at most 10^9 grams.
const MAX_MILLIGRAMS = BigInt("1000000000000");

const PARTS = [
  ["tola", MILLIGRAMS_PER_TOLA],
  ["masha", MILLIGRAMS_PER_MASHA],
  ["grams", MILLIGRAMS_PER_GRAM],
] as const;

export type WeightResult =
  | { ok: true; milligrams: number }
  | { ok: false; field: keyof WeightFields | "weight"; message: string };

export const isWeightEmpty = (weight: WeightFields) =>
  PARTS.every(([part]) => weight[part].trim() === "");

/** Empty parts count as nothing, but at least one part must be above zero. */
export function parseWeight(weight: WeightFields): WeightResult {
  // In thousandths of a milligram.
  let total = BigInt(0);

  for (const [part, milligramsPerUnit] of PARTS) {
    if (weight[part].trim() === "") continue;
    const parsed = parseThousandths(weight[part]);
    if (!parsed.ok) return { ok: false, field: part, message: parsed.message };
    total += BigInt(parsed.value) * BigInt(milligramsPerUnit);
  }

  if (isWeightEmpty(weight)) {
    return { ok: false, field: "weight", message: "Enter a number, like 2 or 2.5" };
  }
  const milligrams = (total + BigInt(500)) / BigInt(1000);
  if (milligrams <= BigInt(0)) {
    return { ok: false, field: "weight", message: "The weight must be more than zero" };
  }
  if (milligrams > MAX_MILLIGRAMS) {
    return { ok: false, field: "weight", message: "This number is too large to calculate exactly" };
  }
  return { ok: true, milligrams: Number(milligrams) };
}

/** The engine's unit. The result has at most 3 decimal places. */
export const milligramsToGrams = (milligrams: number) => milligrams / MILLIGRAMS_PER_GRAM;
