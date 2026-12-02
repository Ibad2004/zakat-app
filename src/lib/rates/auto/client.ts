// What the browser does with automatic prices: asks the server, checks the answer,
// and fills the Prices step when the rules allow it. Typed prices stay as the
// fallback, and as the way to correct a value.
//
// Rules from docs/zakat-rules.md that this follows:
// - 2.4: one day's price, never an average. Automatic prices are filled in only
//   when the zakat date is today. For any other day the person types the price.
// - 2.5: the price is a market price, so the kind of an automatic price is "market".
// - The person still confirms the prices, and every price can be edited. An
//   edited price has source "user".
import { KARATS } from "../schema";
import { perTolaToPerGramPaisas } from "../convert";
import {
  userOrigin,
  type Draft,
  type PriceOrigin,
  type PricesDraft,
} from "../../draft/draft";
import { formatRupees } from "../../draft/format";
import { heldKarats, zakatGregorianDate } from "../../draft/validate";
import { silverPriceNeeded } from "../../draft/partial";
import type { Karat } from "../../zakat/types";
import { responseSchema } from "./schema";
import type { PriceEntries, PriceEntry, PriceKey, PricesResponse } from "./types";

/** Asks the server for the prices. Throws when it cannot be reached or answers badly. */
export async function fetchPrices(fetcher: typeof fetch = fetch): Promise<PricesResponse> {
  const response = await fetcher("/api/prices", {
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error("The server did not give prices.");
  return responseSchema.parse(await response.json());
}

const rowText = (prices: PricesDraft, key: PriceKey): string =>
  key === "silver" ? prices.silver : prices.gold[Number(key) as Karat];

export const rowOrigin = (prices: PricesDraft, key: PriceKey): PriceOrigin =>
  key === "silver" ? prices.origins.silver : prices.origins.gold[Number(key) as Karat];

/** The prices the person needs: the karats they own, and silver when the nisab needs it. */
export function neededKeys(draft: Draft): PriceKey[] {
  const held = heldKarats(draft);
  const keys: PriceKey[] = KARATS.filter((karat) => held.includes(karat)).map(
    (karat) => String(karat) as PriceKey,
  );
  if (silverPriceNeeded(draft)) keys.push("silver");
  return keys;
}

/** A price in whole paisas as the text a person would type, such as 3,88,836. */
function textOf(paisas: number): string {
  return formatRupees(paisas).slice("Rs ".length);
}

function withRow(prices: PricesDraft, key: PriceKey, text: string, origin: PriceOrigin): PricesDraft {
  if (key === "silver") {
    return { ...prices, silver: text, origins: { ...prices.origins, silver: origin } };
  }
  const karat = Number(key) as Karat;
  return {
    ...prices,
    gold: { ...prices.gold, [karat]: text },
    origins: { ...prices.origins, gold: { ...prices.origins.gold, [karat]: origin } },
  };
}

/** A price the person typed or edited. Its source becomes "user". */
export function editPrice(draft: Draft, key: PriceKey, text: string): Draft {
  return { ...draft, prices: withRow(draft.prices, key, text, userOrigin()) };
}

/** Empties the typed prices, so that automatic ones can be filled in instead. */
export function clearTypedPrices(draft: Draft): Draft {
  let prices = draft.prices;
  for (const key of ["24", "22", "21", "18", "silver"] as const) {
    if (rowOrigin(prices, key).kind === "user") prices = withRow(prices, key, "", userOrigin());
  }
  return { ...draft, prices: { ...prices, confirmed: null } };
}

/** Empties the automatic prices, so that the person can type their own. */
export function clearAutomaticPrices(draft: Draft): Draft {
  let prices = draft.prices;
  for (const key of ["24", "22", "21", "18", "silver"] as const) {
    if (rowOrigin(prices, key).kind !== "user") prices = withRow(prices, key, "", userOrigin());
  }
  return { ...draft, prices: { ...prices, confirmed: null } };
}

export type Applied =
  | { status: "filled"; draft: Draft }
  /** The zakat date is another day, or it is not known. Nothing was filled in. */
  | { status: "not-today"; draft: Draft }
  /** The person typed prices for another day, or chose buy-back. They are kept, and nothing was filled in. */
  | { status: "typed-prices-kept"; reason: "other-day" | "buy-back"; draft: Draft }
  /** The server had none of the prices needed. */
  | { status: "none-available"; draft: Draft };

/**
 * Pre-fills the prices that are needed, from the server's answer. A price the
 * person typed is never overwritten, and neither is the date they gave it.
 */
export function applyAutoPrices(draft: Draft, entries: PriceEntries, today: string): Applied {
  if (zakatGregorianDate(draft) !== today) return { status: "not-today", draft };

  const keys = neededKeys(draft);
  const { prices } = draft;
  const typed = keys.filter(
    (key) => rowOrigin(prices, key).kind === "user" && rowText(prices, key).trim() !== "",
  );
  if (typed.length > 0 && prices.date !== today) {
    return { status: "typed-prices-kept", reason: "other-day", draft };
  }
  if (typed.length > 0 && prices.kind === "buy-back") {
    return { status: "typed-prices-kept", reason: "buy-back", draft };
  }

  // Typed prices keep their unit. Otherwise the prices are per tola, as they come.
  const unit = typed.length > 0 && prices.unit !== null ? prices.unit : "per-tola";
  let next: PricesDraft = { ...prices, unit, kind: "market", date: today };
  let filled = 0;
  for (const key of keys) {
    const found: PriceEntry | undefined = entries[key];
    if (!found || typed.includes(key)) continue;
    const perTola = Number(found.perTolaPaisas);
    if (!Number.isSafeInteger(perTola)) continue;
    const value = unit === "per-gram" ? perTolaToPerGramPaisas(perTola) : perTola;
    next = withRow(next, key, textOf(value), {
      source: found.source,
      kind: found.kind,
      fetchedAt: found.fetchedAt,
    });
    filled++;
  }
  if (filled === 0) return { status: "none-available", draft };
  return { status: "filled", draft: { ...draft, prices: next } };
}
