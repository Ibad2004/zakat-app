// Checks a reading before anything is shown. A price that fails a check is left
// out and its reason is kept, so that the person is asked to type it instead.
// These checks are for automatic prices only. How typed prices are checked is in
// ../schema.ts and is not changed here.
import { PRICE_KEYS, type PriceKey, type SourceReading } from "./types";

/**
 * The range a price per tola must fall in, in rupees. For gold it is the range of
 * 24K, and a lower karat is checked after being scaled up to 24K. It is the one
 * place to change the range.
 */
export const SANE_PRICE_RANGE_RUPEES_PER_TOLA = {
  gold: { min: 50_000, max: 2_000_000 },
  silver: { min: 500, max: 50_000 },
} as const;

/** 11.664 grams in a tola, so a tola costs 1.1664 times ten grams. */
export const TOLA_PER_TEN_GRAMS = { numerator: 11_664, denominator: 10_000 } as const;

/** How far the tola and ten gram prices may be from that ratio, in parts per thousand, for rounding. */
export const RATIO_TOLERANCE_PER_THOUSAND = 1;

/** Two Pakistani sources must agree within this many percent. */
export const PAKISTAN_AGREEMENT_PERCENT = 2;

/** A rate that its source dated further back than this is not used. The Sarafa rate is set once a day. */
export const MAX_SOURCE_AGE_HOURS = 48;

/** An international price is live, but markets are shut over a weekend, so its limit is longer. */
export const MAX_INTERNATIONAL_AGE_HOURS = 96;

const GOLD_KARAT: Record<Exclude<PriceKey, "silver">, number> = { "24": 24, "22": 22, "21": 21, "18": 18 };
const HOUR_MS = 60 * 60 * 1000;

export const PROBLEM = {
  range: (key: PriceKey) => `The ${label(key)} price is outside the range the app accepts.`,
  ratio: (key: PriceKey) => `The ${label(key)} price per tola and per 10 grams do not match.`,
  order: "The gold prices are not in karat order.",
  old: "The rate is too old.",
  future: "The rate is dated in the future.",
  disagree: "Two Pakistani sources do not agree, so neither is shown as confirmed.",
} as const;

export const label = (key: PriceKey) => (key === "silver" ? "silver" : `${key}K`);

export function isInSaneRange(key: PriceKey, perTolaPaisas: bigint): boolean {
  const range =
    key === "silver"
      ? SANE_PRICE_RANGE_RUPEES_PER_TOLA.silver
      : SANE_PRICE_RANGE_RUPEES_PER_TOLA.gold;
  // Scale a lower karat up to 24K: price x 24 / karat.
  const as24 = key === "silver" ? perTolaPaisas : (perTolaPaisas * BigInt(24)) / BigInt(GOLD_KARAT[key]);
  return as24 >= BigInt(range.min) * BigInt(100) && as24 <= BigInt(range.max) * BigInt(100);
}

/** True when tola / ten grams is 1.1664, within the tolerance for rounding. */
export function ratioHolds(perTola: bigint, perTenGram: bigint): boolean {
  const left = perTola * BigInt(TOLA_PER_TEN_GRAMS.denominator);
  const right = perTenGram * BigInt(TOLA_PER_TEN_GRAMS.numerator);
  const difference = left > right ? left - right : right - left;
  return difference * BigInt(1000) <= right * BigInt(RATIO_TOLERANCE_PER_THOUSAND);
}

export interface Checked {
  reading: SourceReading;
  /** One plain reason for each price or reading that was left out. */
  problems: string[];
}

/** Leaves out every price that fails, and the whole reading when its date is wrong. */
export function checkReading(reading: SourceReading, now: Date): Checked {
  const problems: string[] = [];
  const empty = { ...reading, perTola: {}, perTenGram: {} };

  if (reading.sourceTime !== null) {
    const age = now.getTime() - Date.parse(reading.sourceTime);
    if (Number.isNaN(age)) return { reading: empty, problems: [PROBLEM.old] };
    const limit =
      reading.kind === "international-estimate" ? MAX_INTERNATIONAL_AGE_HOURS : MAX_SOURCE_AGE_HOURS;
    if (age > limit * HOUR_MS) return { reading: empty, problems: [PROBLEM.old] };
    if (age < -HOUR_MS) return { reading: empty, problems: [PROBLEM.future] };
  }

  const perTola: SourceReading["perTola"] = {};
  for (const key of PRICE_KEYS) {
    const price = reading.perTola[key];
    if (price === undefined) continue;
    if (!isInSaneRange(key, price)) {
      problems.push(PROBLEM.range(key));
      continue;
    }
    const tenGram = reading.perTenGram[key];
    if (tenGram !== undefined && !ratioHolds(price, tenGram)) {
      problems.push(PROBLEM.ratio(key));
      continue;
    }
    perTola[key] = price;
  }

  // A dearer karat costs more. Prices that are not in order are not trusted, as
  // none of them can be told apart from the one that is wrong.
  const gold = (["24", "22", "21", "18"] as const).flatMap((key) =>
    perTola[key] === undefined ? [] : [perTola[key]!],
  );
  if (gold.some((price, index) => index > 0 && price >= gold[index - 1])) {
    problems.push(PROBLEM.order);
    for (const key of ["24", "22", "21", "18"] as const) delete perTola[key];
  }

  return { reading: { ...reading, perTola }, problems };
}

/**
 * Whether two readings agree within the allowed percent, on every price both
 * have. Readings with nothing in common cannot be compared and are taken to agree.
 */
export function agree(a: SourceReading, b: SourceReading): boolean {
  return PRICE_KEYS.every((key) => {
    const x = a.perTola[key];
    const y = b.perTola[key];
    if (x === undefined || y === undefined) return true;
    const bigger = x > y ? x : y;
    const difference = x > y ? x - y : y - x;
    return difference * BigInt(100) <= bigger * BigInt(PAKISTAN_AGREEMENT_PERCENT);
  });
}
