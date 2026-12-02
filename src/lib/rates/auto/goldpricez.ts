// The international gold and silver price from goldpricez.com, turned into an
// estimate of what one tola costs in rupees. The result is lower than the
// Pakistani market price and is always labelled as an international estimate.
//
// What the provider's terms say, as read on 2 Dec 2026 (https://goldpricez.com/tos
// and https://goldpricez.com/about/api):
// - A free key is used. The key is sent in the X-API-KEY header and only from the server.
// - A response may be cached for at most 60 seconds, and must not be shown as live.
//   So the answer is reused for 60 seconds and is not kept longer.
// - Free use is for public web pages, and needs a visible link to GoldPriceZ.com.
// - Free keys have 30 to 60 requests an hour.
import { internationalPerTolaPaisas } from "./international";
import { ReadError, type PriceAdapter, type PriceKey, type SourceReading } from "./types";

export const GOLDPRICEZ_SOURCE = "GoldPriceZ.com";
const ENDPOINT = "https://goldpricez.com/api/rates/currency/pkr/measure/gram/metal/all";
const TIMEOUT_MS = 10_000;

/** After a "too many requests" answer, the provider is left alone for five minutes. */
const SLOW_DOWN_SECONDS = 5 * 60;

/** The longest a response may be reused. The provider's terms set this. */
export const GOLDPRICEZ_CACHE_SECONDS = 60;

const GOLD_KEYS = ["24", "22", "21", "18"] as const satisfies readonly PriceKey[];

/** "19-12-2018 01:16:01 pm", in GMT, as an ISO time. */
export function parseProviderTime(text: unknown): string | null {
  if (typeof text !== "string") return null;
  const match = /^(\d{2})-(\d{2})-(\d{4})\s+(\d{1,2}):(\d{2}):(\d{2})\s*(am|pm)?$/i.exec(text.trim());
  if (!match) return null;
  const [, day, month, year, hour, minute, second, half] = match;
  let hours = Number(hour);
  if (half) hours = (hours % 12) + (half.toLowerCase() === "pm" ? 12 : 0);
  const stamp = Date.UTC(Number(year), Number(month) - 1, Number(day), hours, Number(minute), Number(second));
  return Number.isNaN(stamp) ? null : new Date(stamp).toISOString();
}

/** What the provider's answer holds that this app uses. Anything else is ignored. */
export function readProviderBody(body: unknown, fetchedAt: string): SourceReading {
  const data = (body ?? {}) as Record<string, unknown>;
  // Dollars an ounce, and rupees for a dollar.
  const goldOunce = data.ounce_price_usd;
  const silverOunce = data.silver_ounce_price_usd;
  const dollar = data.usd_to_pkr;

  const perTola: SourceReading["perTola"] = {};
  for (const key of GOLD_KEYS) {
    const price = internationalPerTolaPaisas(goldOunce, dollar, key);
    if (price !== null) perTola[key] = price;
  }
  const silver = internationalPerTolaPaisas(silverOunce, dollar, "silver");
  if (silver !== null) perTola.silver = silver;

  if (Object.keys(perTola).length === 0) {
    throw new ReadError("The price service answered, but without prices this app can use.");
  }
  return {
    source: GOLDPRICEZ_SOURCE,
    kind: "international-estimate",
    fetchedAt,
    sourceTime: parseProviderTime(data.gmt_ounce_price_usd_updated),
    perTola,
    perTenGram: {},
  };
}

export function goldpricezAdapter(apiKey: string): PriceAdapter {
  return {
    id: "goldpricez",
    kind: "international-estimate",
    cacheSeconds: GOLDPRICEZ_CACHE_SECONDS,
    retainSeconds: GOLDPRICEZ_CACHE_SECONDS,
    async read(context): Promise<SourceReading> {
      let response: Response;
      try {
        response = await context.fetch(ENDPOINT, {
          headers: { "X-API-KEY": apiKey, accept: "application/json" },
          signal: AbortSignal.timeout(TIMEOUT_MS),
          cache: "no-store",
        });
      } catch {
        throw new ReadError("The international price service could not be reached.");
      }
      if (response.status === 429) {
        throw new ReadError("The international price service asked to be called less often.", SLOW_DOWN_SECONDS);
      }
      if (response.status === 401 || response.status === 403) {
        throw new ReadError("The international price service did not accept the key.");
      }
      if (!response.ok) {
        throw new ReadError(`The international price service answered with status ${response.status}.`);
      }
      let body: unknown;
      try {
        body = await response.json();
      } catch {
        throw new ReadError("The international price service sent an answer that could not be read.");
      }
      return readProviderBody(body, context.now.toISOString());
    },
  };
}
