// Conversion between per tola and per gram prices, in whole paisas.
// 1 tola = 11.664 g (7.5 tola = 87.48 g, section 1 of docs/zakat-rules.md).
//
// Rounding follows src/lib/zakat/money.ts: to the nearest paisa, with half a
// paisa rounded up. The engine takes whole paisas per gram, so a per tola price
// that goes to per gram and back can differ by a few paisas.
import { metalValuePaisas, MILLIGRAMS_PER_TOLA } from "../zakat/money";

function assertPrice(paisas: number): void {
  if (!Number.isSafeInteger(paisas) || paisas < 0) {
    throw new RangeError("A price must be a whole number of paisas, zero or more");
  }
}

export function perTolaToPerGramPaisas(perTolaPaisas: number): number {
  assertPrice(perTolaPaisas);
  const milligramsPerTola = BigInt(MILLIGRAMS_PER_TOLA);
  // paisas x 1000 / 11664, rounded half up using integers only.
  const twice = BigInt(perTolaPaisas) * BigInt(2000);
  return Number((twice + milligramsPerTola) / (milligramsPerTola * BigInt(2)));
}

/** The price of one tola is the value of 11,664 mg at the per gram price. */
export function perGramToPerTolaPaisas(perGramPaisas: number): number {
  assertPrice(perGramPaisas);
  return metalValuePaisas(MILLIGRAMS_PER_TOLA, perGramPaisas);
}
