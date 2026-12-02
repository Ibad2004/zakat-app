// The last good Pakistani market prices, kept on the device with the day they were
// read. They are a reminder when no prices can be fetched. They are filled in only
// when they were read today.
//
// An international estimate is not kept here: its provider allows a price to be
// reused for 60 seconds only. The estimate that a person accepts is part of their
// own saved calculation, with its source and time.
import { entriesSchema } from "../rates/auto/schema";
import type { PriceEntries } from "../rates/auto/types";
import { z } from "zod";

export const LAST_PRICES_KEY = "zakat-app-last-prices-v1";

const savedSchema = z.object({ savedAt: z.iso.datetime({ offset: true }), prices: entriesSchema });

export interface SavedPrices {
  savedAt: string;
  prices: PriceEntries;
}

export function loadLastPrices(): SavedPrices | null {
  try {
    const raw = window.localStorage.getItem(LAST_PRICES_KEY);
    if (raw === null) return null;
    const parsed = savedSchema.safeParse(JSON.parse(raw));
    return parsed.success && Object.keys(parsed.data.prices).length > 0 ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Keeps the Pakistani market prices of an answer. Newer ones replace older ones, price by price. */
export function saveLastPrices(prices: PriceEntries, now: Date): void {
  const market: PriceEntries = {};
  for (const key of ["24", "22", "21", "18", "silver"] as const) {
    if (prices[key]?.kind === "pakistan-market") market[key] = prices[key];
  }
  if (Object.keys(market).length === 0) return;
  try {
    const merged = { ...loadLastPrices()?.prices, ...market };
    window.localStorage.setItem(
      LAST_PRICES_KEY,
      JSON.stringify({ savedAt: now.toISOString(), prices: merged }),
    );
  } catch {
    // The reminder is a convenience. If it cannot be kept, nothing else changes.
  }
}
