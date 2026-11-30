// How old a typed price is against the zakat date.
//
// Both dates are Gregorian, as YYYY-MM-DD. The zakat date is a Hijri date
// (Rule 2.1); the caller converts it, because the rules document does not name
// a Hijri calendar.
import { z } from "zod";

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/** Quoted word for word from docs/zakat-rules.md. */
export const PRICE_RULE_QUOTES = {
  "2.4": "Both use a single day's market price, never an average.",
  "2.5": "The price is what the gold would sell for in the local market on the due date.",
} as const;

export interface PriceAge {
  /** Positive: the price is older than the zakat date. Negative: it is later. */
  daysBeforeZakatDate: number;
  /** Null when the price date is the zakat date. */
  warning: string | null;
}

function dayNumber(date: string): number {
  if (!z.iso.date().safeParse(date).success) {
    throw new RangeError("A date must be a real date written as YYYY-MM-DD");
  }
  return Date.parse(`${date}T00:00:00Z`) / MILLISECONDS_PER_DAY;
}

export function priceAge(priceDate: string, zakatDate: string): PriceAge {
  const days = dayNumber(zakatDate) - dayNumber(priceDate);
  if (days === 0) return { daysBeforeZakatDate: 0, warning: null };

  const distance = Math.abs(days);
  const gap = `${distance} ${distance === 1 ? "day" : "days"} ${days > 0 ? "before" : "after"}`;

  return {
    daysBeforeZakatDate: days,
    warning: [
      `These prices are dated ${priceDate}, ${gap} your zakat date, ${zakatDate}.`,
      `Rule 2.4: "${PRICE_RULE_QUOTES["2.4"]}"`,
      `Rule 2.5: "${PRICE_RULE_QUOTES["2.5"]}"`,
    ].join(" "),
  };
}
