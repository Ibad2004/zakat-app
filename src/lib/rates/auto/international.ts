// Works out an international estimate for the price of one tola.
//
//   dollars per ounce x dollars-to-rupees / 31.1035 x 11.664 grams per tola x purity
//
// This is lower than the Pakistani market price, so a result of this kind must
// always be labelled as an international estimate. Only whole numbers are used;
// the answer is rounded to the nearest paisa, with half a paisa rounded up.
import type { PriceKey } from "./types";

/** Grams in one troy ounce, as the formula states it. */
const TROY_OUNCE_UNITS = BigInt(311035);
const TROY_OUNCE_PLACES = 4;
/** Grams in one tola (7.5 tola = 87.48 g, section 1 of docs/zakat-rules.md). */
const TOLA_UNITS = BigInt(11664);
const TOLA_PLACES = 3;

/** Karat purity as a fraction: 24K 1, 22K 22/24, 21K 21/24, 18K 18/24. Silver is taken as it is. */
export const PURITY: Record<PriceKey, readonly [number, number]> = {
  "24": [24, 24],
  "22": [22, 24],
  "21": [21, 24],
  "18": [18, 24],
  silver: [1, 1],
};

export interface Decimal {
  units: bigint;
  places: number;
}

/** A positive price as digits, from text or from a JSON number. */
export function parseDecimal(value: unknown): Decimal | null {
  let text: string;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    text = /e/i.test(String(value)) ? value.toFixed(8) : String(value);
  } else if (typeof value === "string") {
    text = value.trim();
  } else {
    return null;
  }
  const match = /^(\d{1,12})(?:\.(\d{1,10}))?$/.exec(text);
  if (!match) return null;
  const fraction = match[2] ?? "";
  const units = BigInt(match[1] + fraction);
  return units > BigInt(0) ? { units, places: fraction.length } : null;
}

const ten = (power: number) => BigInt(10) ** BigInt(power);

/**
 * The price of one tola in whole paisas from a price of one gram in rupees, or null
 * when it is not a positive number. Purity as above, so 22K is 22/24 of the 24K price.
 * Rounded to the nearest paisa, with half a paisa rounded up.
 */
export function perGramToPerTolaPaisas(gramPriceRupees: unknown, key: PriceKey): bigint | null {
  const gram = parseDecimal(gramPriceRupees);
  if (gram === null) return null;
  const [top, bottom] = PURITY[key];
  const numerator = gram.units * BigInt(100) * TOLA_UNITS * BigInt(top);
  const denominator = ten(gram.places + TOLA_PLACES) * BigInt(bottom);
  return (numerator * BigInt(2) + denominator) / (denominator * BigInt(2));
}

/**
 * The price of one tola in whole paisas, or null when an input is not a positive
 * number. `ouncePrice` is dollars per troy ounce of the metal, `dollarInRupees`
 * is rupees for one dollar.
 */
export function internationalPerTolaPaisas(
  ouncePrice: unknown,
  dollarInRupees: unknown,
  key: PriceKey,
): bigint | null {
  const ounce = parseDecimal(ouncePrice);
  const rate = parseDecimal(dollarInRupees);
  if (ounce === null || rate === null) return null;

  const [top, bottom] = PURITY[key];
  // paisas = ounce x rate x 100 x tola / troy x top / bottom, all as whole numbers.
  const numerator =
    ounce.units * rate.units * BigInt(100) * TOLA_UNITS * BigInt(top) * ten(TROY_OUNCE_PLACES);
  const denominator =
    ten(ounce.places + rate.places + TOLA_PLACES) * TROY_OUNCE_UNITS * BigInt(bottom);
  return (numerator * BigInt(2) + denominator) / (denominator * BigInt(2));
}
