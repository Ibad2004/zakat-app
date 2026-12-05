// The international gold and silver price from MetalCharts, as an estimate of what
// one tola costs in rupees. The result is lower than the Pakistani market price and
// is always labelled as an international estimate.
//
// What the provider's documents say, as read on 5 Dec 2026
// (https://metalcharts.org/free-metals-api, /api-terms, /api-pricing and the OpenAPI
// spec at https://api.metalcharts.org/docs/json):
// - GET https://api.metalcharts.org/v1/prices, key in "Authorization: Bearer <key>".
//   The key must stay on the server. Gold is data.XAU, silver is data.XAG, each with
//   price, currency, unit, timestamp and stale.
// - currency takes 32 ISO codes (the list below). Pakistani rupees (PKR) are not
//   among them, and no exchange rate is guessed here, so until PKR is added this
//   reader answers "not available" without calling the service.
// - unit takes toz, g, kg, lb, mt or tola. Grams are asked for, and the tola is
//   worked out with this app's own 11.664 grams, as for every other source.
// - Free plan: 200 calls a month for the whole account, 10 a minute, one key. Over
//   the limit the answer is 429 with Retry-After in seconds and retryAt in the body.
// - Answers may be cached for as long as is reasonable. Commercial use is allowed on
//   the free plan with a visible "Metal prices by MetalCharts" link (attribution.ts).
import { METALCHARTS_SOURCE } from "./attribution";
import { perGramToPerTolaPaisas } from "./international";
import { ReadError, type PriceAdapter, type PriceKey, type SourceReading } from "./types";

export { METALCHARTS_SOURCE };

/** The currencies the provider converts to, from its spec, as read on 5 Dec 2026. */
export const METALCHARTS_CURRENCIES: readonly string[] = [
  "USD", "EUR", "GBP", "JPY", "CHF", "AUD", "CAD", "CNY", "INR", "SGD", "HKD",
  "NZD", "SEK", "NOK", "DKK", "MXN", "BRL", "ZAR", "TRY", "PLN", "CZK", "HUF",
  "RON", "ISK", "ILS", "KRW", "IDR", "MYR", "PHP", "THB", "AED", "SAR",
];

const CURRENCY = "PKR";
const UNIT = "g";
export const METALCHARTS_ENDPOINT = `https://api.metalcharts.org/v1/prices?symbols=XAU,XAG&currency=${CURRENCY}&unit=${UNIT}`;
const TIMEOUT_MS = 10_000;

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** A good answer is reused for four hours, so the free plan is enough. */
export const METALCHARTS_CACHE_SECONDS = 4 * HOUR;
/** A good answer may be offered as the last good result for a day. */
export const METALCHARTS_RETAIN_SECONDS = DAY;
/** The service is never called twice within a minute. */
export const METALCHARTS_MIN_GAP_SECONDS = MINUTE;
/** After a failure without its own time, the service is left alone this long. */
export const METALCHARTS_FAILURE_PAUSE_SECONDS = 15 * MINUTE;
/** After a 429 that gives no time. */
export const METALCHARTS_LIMIT_PAUSE_SECONDS = HOUR;
/** After the key was refused. */
export const METALCHARTS_KEY_PAUSE_SECONDS = HOUR;
/** The longest pause, a little over a month, in case a reset time is far off. */
const LONGEST_PAUSE_SECONDS = 32 * DAY;

export const METALCHARTS_NO_PKR =
  "MetalCharts does not give prices in Pakistani rupees, so no estimate from it is available.";

const GOLD_KEYS = ["24", "22", "21", "18"] as const satisfies readonly PriceKey[];

const clampPause = (seconds: number) =>
  Math.min(LONGEST_PAUSE_SECONDS, Math.max(METALCHARTS_MIN_GAP_SECONDS, Math.ceil(seconds)));

/** Seconds from now to the start of the next month, in UTC, when the monthly count resets. */
function untilNextMonth(now: Date): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
  return (next - now.getTime()) / 1000;
}

/** How long to wait after a 429: Retry-After, then retryAt, then the window, then an hour. */
export function pauseAfterLimit(headers: Headers, body: unknown, now: Date): number {
  const retryAfter = Number(headers.get("retry-after"));
  if (Number.isFinite(retryAfter) && retryAfter > 0) return clampPause(retryAfter);
  const data = (body ?? {}) as Record<string, unknown>;
  if (typeof data.retryAt === "string") {
    const at = Date.parse(data.retryAt);
    if (!Number.isNaN(at) && at > now.getTime()) return clampPause((at - now.getTime()) / 1000);
  }
  if (data.window === "1mo") return clampPause(untilNextMonth(now));
  return METALCHARTS_LIMIT_PAUSE_SECONDS;
}

interface Quote {
  price: unknown;
  timestamp: string | null;
}

/** One metal from the answer, only if it is in rupees per gram and not marked stale. */
function quoteOf(data: Record<string, unknown>, symbol: string): Quote | null {
  const entry = data[symbol];
  if (entry === null || typeof entry !== "object") return null;
  const quote = entry as Record<string, unknown>;
  if (quote.currency !== CURRENCY || quote.unit !== UNIT) {
    throw new ReadError("MetalCharts did not answer in Pakistani rupees per gram.");
  }
  if (quote.stale === true) return null;
  const at = typeof quote.timestamp === "string" ? Date.parse(quote.timestamp) : NaN;
  return { price: quote.price, timestamp: Number.isNaN(at) ? null : new Date(at).toISOString() };
}

/** What the provider's answer holds that this app uses. Anything else is ignored. */
export function readMetalchartsBody(body: unknown, fetchedAt: string): SourceReading {
  const top = (body ?? {}) as Record<string, unknown>;
  if (top.success !== true || top.data === null || typeof top.data !== "object") {
    throw new ReadError("The price service answered, but without prices this app can use.");
  }
  if (top.currency !== undefined && top.currency !== CURRENCY) {
    throw new ReadError("MetalCharts did not answer in Pakistani rupees per gram.");
  }
  const data = top.data as Record<string, unknown>;
  const gold = quoteOf(data, "XAU");
  const silver = quoteOf(data, "XAG");

  const perTola: SourceReading["perTola"] = {};
  const times: string[] = [];
  if (gold) {
    for (const key of GOLD_KEYS) {
      const price = perGramToPerTolaPaisas(gold.price, key);
      if (price !== null) perTola[key] = price;
    }
    if (perTola["24"] !== undefined && gold.timestamp) times.push(gold.timestamp);
  }
  if (silver) {
    const price = perGramToPerTolaPaisas(silver.price, "silver");
    if (price !== null) {
      perTola.silver = price;
      if (silver.timestamp) times.push(silver.timestamp);
    }
  }
  if (Object.keys(perTola).length === 0) {
    throw new ReadError("The price service answered, but without prices this app can use.");
  }
  // The older time is the one checked, so that no stale price passes with a fresh one.
  const fallback = typeof top.timestamp === "string" && !Number.isNaN(Date.parse(top.timestamp))
    ? new Date(Date.parse(top.timestamp)).toISOString()
    : null;
  const sourceTime = times.length > 0 ? times.sort()[0] : fallback;
  return {
    source: METALCHARTS_SOURCE,
    kind: "international-estimate",
    fetchedAt,
    sourceTime,
    perTola,
    // Only grams are asked for, so there is no separate ten gram price to compare.
    perTenGram: {},
  };
}

export interface MetalchartsOptions {
  /** The currencies the service supports. Only tests change it. */
  currencies?: readonly string[];
}

export function metalchartsAdapter(apiKey: string, options: MetalchartsOptions = {}): PriceAdapter {
  const currencies = options.currencies ?? METALCHARTS_CURRENCIES;
  /** When the service was last called, in milliseconds. One reader per server. */
  let lastCall = Number.NEGATIVE_INFINITY;

  return {
    id: "metalcharts",
    kind: "international-estimate",
    cacheSeconds: METALCHARTS_CACHE_SECONDS,
    retainSeconds: METALCHARTS_RETAIN_SECONDS,
    async read(context): Promise<SourceReading> {
      if (!currencies.includes(CURRENCY)) {
        // Nothing is sent: an answer in another currency would need a guessed rate.
        throw new ReadError(METALCHARTS_NO_PKR, DAY);
      }
      const now = context.now.getTime();
      const since = (now - lastCall) / 1000;
      if (since < METALCHARTS_MIN_GAP_SECONDS) {
        throw new ReadError(
          "The international price service was asked less than a minute ago.",
          clampPause(METALCHARTS_MIN_GAP_SECONDS - since),
        );
      }
      lastCall = now;

      let response: Response;
      try {
        response = await context.fetch(METALCHARTS_ENDPOINT, {
          headers: { Authorization: `Bearer ${apiKey}`, accept: "application/json" },
          signal: AbortSignal.timeout(TIMEOUT_MS),
          cache: "no-store",
        });
      } catch {
        throw new ReadError(
          "The international price service could not be reached.",
          METALCHARTS_FAILURE_PAUSE_SECONDS,
        );
      }
      if (response.status === 429) {
        const body: unknown = await response.json().catch(() => null);
        throw new ReadError(
          "The international price service asked to be called less often.",
          pauseAfterLimit(response.headers, body, context.now),
        );
      }
      if (response.status === 401 || response.status === 403) {
        throw new ReadError(
          "The international price service did not accept the key.",
          METALCHARTS_KEY_PAUSE_SECONDS,
        );
      }
      if (!response.ok) {
        throw new ReadError(
          `The international price service answered with status ${response.status}.`,
          METALCHARTS_FAILURE_PAUSE_SECONDS,
        );
      }
      let body: unknown;
      try {
        body = await response.json();
      } catch {
        throw new ReadError(
          "The international price service sent an answer that could not be read.",
          METALCHARTS_FAILURE_PAUSE_SECONDS,
        );
      }
      try {
        return readMetalchartsBody(body, context.now.toISOString());
      } catch (error) {
        if (error instanceof ReadError) {
          throw new ReadError(error.message, METALCHARTS_FAILURE_PAUSE_SECONDS);
        }
        throw error;
      }
    },
  };
}
