// The Pakistani market rate, read from hamariweb.com, which publishes the daily
// rate of the All Pakistan Gems and Jewellers Sarafa Association (APGJSA) with
// its source and time.
//
// Checked before this reader was written (see the README, "Automatic prices"):
// robots.txt allows these two pages, and the site has no terms of use that
// forbid reading them. The reader reads two pages, at most once in a quarter of
// an hour, says who it is, and does nothing when robots.txt disallows a page.
import { robotsAllows, ROBOT_NAME } from "./robots";
import { ReadError, type PriceAdapter, type PriceKey, type ReadContext, type SourceReading } from "./types";

const SITE = "https://hamariweb.com";
export const GOLD_PATH = "/finance/gold_rate/";
export const SILVER_PATH = "/finance/silver_rate/";

export const HAMARIWEB_SOURCE = "hamariweb.com (Sarafa Association rate)";

/** The Sarafa rate is set once a day, so a quarter of an hour is plenty. */
const CACHE_SECONDS = 15 * 60;
const RETAIN_SECONDS = 7 * 24 * 60 * 60;
const TIMEOUT_MS = 10_000;

/**
 * The site sits behind a service that sometimes challenges automated requests, and
 * answers 403 or 429. This reader does not try to get past that. It leaves the
 * site alone for six hours, and the other sources are used instead.
 */
const REFUSED_PAUSE_SECONDS = 6 * 60 * 60;

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

/** "Rs. 395,000" or "Rs 4,878.50" as whole paisas. */
export function parseRupeesText(text: string): bigint | null {
  const match = /^\s*Rs\.?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?\s*$/i.exec(text);
  if (!match) return null;
  const paisas = (match[2] ?? "").padEnd(2, "0");
  return BigInt(match[1].replace(/,/g, "")) * BigInt(100) + BigInt(paisas || "0");
}

/** A time in Pakistan (UTC+5) as an ISO time. */
function pakistanTime(year: number, month: number, day: number, hour: number, minute: number): string | null {
  if (!month || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  // Date.UTC carries a negative hour into the day before.
  return new Date(Date.UTC(year, month - 1, day, hour - 5, minute)).toISOString();
}

/** "Updated on Wed, Dec 02 2026, 06:10 PKT" or "Updated: Dec 03, 2026 at 01:21 AM (PKT)". */
export function parseUpdated(text: string): string | null {
  const plain = /Updated on\s+\w+,\s+([A-Za-z]{3})\w*\s+(\d{1,2})\s+(\d{4}),\s+(\d{1,2}):(\d{2})\s+PKT/.exec(text);
  if (plain) {
    const [, month, day, year, hour, minute] = plain;
    return pakistanTime(Number(year), MONTHS[month.toLowerCase()], Number(day), Number(hour), Number(minute));
  }
  const twelve =
    /Updated:\s+([A-Za-z]{3})\w*\s+(\d{1,2}),\s+(\d{4})\s+at\s+(\d{1,2}):(\d{2})\s+(AM|PM)\s+\(PKT\)/i.exec(text);
  if (!twelve) return null;
  const [, month, day, year, hour, minute, half] = twelve;
  const hour24 = (Number(hour) % 12) + (half.toUpperCase() === "PM" ? 12 : 0);
  return pakistanTime(Number(year), MONTHS[month.toLowerCase()], Number(day), hour24, Number(minute));
}

const GOLD_KEYS: PriceKey[] = ["24", "22", "21", "18"];

export interface Page {
  perTola: Partial<Record<PriceKey, bigint>>;
  perTenGram: Partial<Record<PriceKey, bigint>>;
  sourceTime: string | null;
}

/** The table "Purity, Tola, 10 Gram" on the gold page. */
export function parseGoldPage(html: string): Page {
  const perTola: Page["perTola"] = {};
  const perTenGram: Page["perTenGram"] = {};
  const row =
    /<tr>\s*<td>\s*(\d{2})K\s*<\/td>\s*<td[^>]*>\s*([^<]*?)\s*<\/td>\s*<td[^>]*>\s*([^<]*?)\s*<\/td>\s*<\/tr>/g;
  for (const match of html.matchAll(row)) {
    const key = match[1] as PriceKey;
    if (!GOLD_KEYS.includes(key)) continue;
    const tola = parseRupeesText(match[2]);
    const ten = parseRupeesText(match[3]);
    if (tola !== null) perTola[key] = tola;
    if (ten !== null) perTenGram[key] = ten;
  }
  const source = /Source:[^<]*APGJSA[^<]*/.exec(html);
  return { perTola, perTenGram, sourceTime: source ? parseUpdated(source[0]) : null };
}

/** The newest row of the history table on the silver page, and the time of the update. */
export function parseSilverPage(html: string): Page {
  const perTola: Page["perTola"] = {};
  const perTenGram: Page["perTenGram"] = {};
  const row =
    /<tbody>\s*<tr>\s*<th>[^<]*<\/th>\s*<td[^>]*>\s*([^<]*?)\s*<\/td>\s*<td[^>]*>\s*([^<]*?)\s*<\/td>/.exec(html);
  if (row) {
    const tola = parseRupeesText(row[1]);
    const ten = parseRupeesText(row[2]);
    if (tola !== null) perTola.silver = tola;
    if (ten !== null) perTenGram.silver = ten;
  }
  const source = /Source:[^<]*APGJSA[^<]*Updated:[^<]*/.exec(html);
  return { perTola, perTenGram, sourceTime: source ? parseUpdated(source[0]) : null };
}

async function get(fetcher: typeof fetch, path: string): Promise<string> {
  let response: Response;
  try {
    response = await fetcher(`${SITE}${path}`, {
      headers: { "user-agent": `${ROBOT_NAME}/1.0`, accept: "text/html" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: "follow",
      cache: "no-store",
    });
  } catch {
    throw new ReadError("The Pakistani rate site could not be reached.");
  }
  if (response.status === 403 || response.status === 429) {
    throw new ReadError(
      "The Pakistani rate site did not allow this request, so it is not asked again for a while.",
      REFUSED_PAUSE_SECONDS,
    );
  }
  if (!response.ok) {
    throw new ReadError(`The Pakistani rate site answered with status ${response.status}.`);
  }
  return response.text();
}

export function hamariwebAdapter(): PriceAdapter {
  // robots.txt is read again once a day.
  let robots: { text: string; at: number } | null = null;
  // Set when the site refused a request. Nothing is asked of it until then.
  let leftAloneUntil = 0;

  async function allowed(context: ReadContext, paths: string[]): Promise<void> {
    if (!robots || context.now.getTime() - robots.at > 24 * 60 * 60 * 1000) {
      robots = { text: await get(context.fetch, "/robots.txt"), at: context.now.getTime() };
    }
    for (const path of paths) {
      if (!robotsAllows(robots.text, path)) {
        throw new ReadError("The Pakistani rate site does not allow automated reading of this page.");
      }
    }
  }

  return {
    id: "hamariweb",
    kind: "pakistan-market",
    cacheSeconds: CACHE_SECONDS,
    retainSeconds: RETAIN_SECONDS,
    async read(context): Promise<SourceReading> {
      const left = leftAloneUntil - context.now.getTime();
      if (left > 0) {
        throw new ReadError(
          "The Pakistani rate site did not allow a request, so it is not asked again for a while.",
          Math.ceil(left / 1000),
        );
      }
      const refused = (error: unknown) => {
        if (error instanceof ReadError && error.pauseSeconds) {
          leftAloneUntil = context.now.getTime() + error.pauseSeconds * 1000;
        }
      };
      try {
        await allowed(context, [GOLD_PATH, SILVER_PATH]);
      } catch (error) {
        refused(error);
        throw error;
      }
      let goldPage: string;
      try {
        goldPage = await get(context.fetch, GOLD_PATH);
      } catch (error) {
        refused(error);
        throw error;
      }
      const gold = parseGoldPage(goldPage);
      // Gold alone is still useful, so a silver page that fails is left out.
      let silver: Page | null = null;
      try {
        silver = parseSilverPage(await get(context.fetch, SILVER_PATH));
      } catch (error) {
        refused(error);
        silver = null;
      }
      const times = [gold.sourceTime, silver?.sourceTime ?? null].filter(
        (time): time is string => time !== null,
      );
      return {
        source: HAMARIWEB_SOURCE,
        kind: "pakistan-market",
        fetchedAt: context.now.toISOString(),
        // The older time is shown, so that the label never claims to be newer than its oldest price.
        sourceTime: times.length > 0 ? times.sort()[0] : null,
        perTola: { ...gold.perTola, ...silver?.perTola },
        perTenGram: { ...gold.perTenGram, ...silver?.perTenGram },
      };
    },
  };
}
