// The words shown with automatic prices. The two labels are exactly as the task
// gave them. Nothing here is a zakat rule.
import type { PriceOrigin } from "../../draft/draft";
import { attributionFor, type Attribution } from "./attribution";

/** For example "30 Nov 2026, 2:05 pm", in the device's time zone unless one is given. */
export function formatDateTime(iso: string, timeZone?: string): string {
  const text = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(Date.parse(iso));
  // Some systems write a narrow space, and capitals for am and pm.
  return text.replace(/[  ]/g, " ").replace(/\b(am|pm)\b/i, (half) => half.toLowerCase());
}

/** The line under the table for prices of one source and time. Null for a typed price. */
export function sourceLabel(origin: PriceOrigin, timeZone?: string): string | null {
  if (origin.kind === "user" || origin.fetchedAt === null) return null;
  const time = formatDateTime(origin.fetchedAt, timeZone);
  return origin.kind === "pakistan-market"
    ? `Market rate from ${origin.source}, ${time}. Confirm with your jeweller.`
    : `International estimate from ${origin.source}, ${time}. Usually lower than the local rate. Confirm with your jeweller.`;
}

export interface SourceLine {
  text: string;
  /** The credit link the source asks for, shown with the line. */
  attribution: Attribution | null;
}

/** One line for each source and time among these prices, in order, each once. */
export function sourceLines(origins: readonly PriceOrigin[], timeZone?: string): SourceLine[] {
  const lines = new Map<string, SourceLine>();
  for (const origin of origins) {
    const text = sourceLabel(origin, timeZone);
    if (text === null || lines.has(text)) continue;
    lines.set(text, { text, attribution: attributionFor(origin.source) });
  }
  return [...lines.values()];
}

/** A short name for the kind of a price, for a row. */
export function kindName(kind: PriceOrigin["kind"]): string {
  switch (kind) {
    case "pakistan-market":
      return "Market rate";
    case "international-estimate":
      return "International estimate";
    case "user":
      return "Typed by you";
  }
}

/** Why nothing was filled in when the zakat date is not today. One sentence. */
export const notTodayMessage = (zakatDate: string) =>
  `Automatic prices are for today only, and your zakat date is ${zakatDate}, so type the price for that day (Rule 2.4: one day's price, never an average).`;

export const PRICES_UNAVAILABLE =
  "Prices could not be fetched just now. Type the prices below, or try Refresh prices.";

export const LOOKING_UP = "Looking up today's prices.";

export const TYPED_DIFFERENT_DAY =
  "You typed prices for another day. They are kept. To use today's automatic prices instead, replace them.";

export const TYPED_BUY_BACK =
  "You chose the buy-back rate. Automatic prices are market rates, so they were not filled in.";

export const NEW_PRICES_NOT_FILLED = "No automatic price was available for the prices you need. Type them below.";

export function lastGoodNote(origin: PriceOrigin, timeZone?: string): string | null {
  if (origin.fetchedAt === null) return null;
  return `The last prices read were from ${origin.source}, ${formatDateTime(origin.fetchedAt, timeZone)}. They are not for today, so they were not filled in.`;
}
