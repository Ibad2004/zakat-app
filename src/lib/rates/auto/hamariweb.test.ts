// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  fakeFetch,
  goldPage,
  html,
  ROBOTS_CLOSED,
  ROBOTS_OPEN,
  silverPage,
} from "./fixtures";
import {
  GOLD_PATH,
  hamariwebAdapter,
  HAMARIWEB_SOURCE,
  parseGoldPage,
  parseRupeesText,
  parseSilverPage,
  parseUpdated,
  SILVER_PATH,
} from "./hamariweb";
import { robotsAllows } from "./robots";
import { checkReading } from "./validate";

const NOW = new Date("2026-11-30T09:00:00Z");
const rupees = (value: number) => BigInt(value * 100);
const site = (path: string) => `https://hamariweb.com${path}`;

describe("reading the pages", () => {
  it("reads prices written with Rs and commas", () => {
    expect(parseRupeesText("Rs. 388,836")).toBe(rupees(388_836));
    expect(parseRupeesText("Rs 4,878")).toBe(rupees(4_878));
    expect(parseRupeesText("Rs. 5080")).toBe(rupees(5_080));
    expect(parseRupeesText("Rs. 4,878.50")).toBe(BigInt(487_850));
    for (const bad of ["", "388,836", "Rs. abc", "Rs. -5", "Rs. 1,23"]) {
      expect(parseRupeesText(bad)).toBeNull();
    }
  });

  it("reads each karat per tola and per 10 grams from the gold page", () => {
    const page = parseGoldPage(goldPage());
    expect(page.perTola).toEqual({
      "24": rupees(388_836),
      "22": rupees(356_425),
      "21": rupees(340_232),
      "18": rupees(291_627),
    });
    expect(page.perTenGram["24"]).toBe(rupees(333_366));
    // The 20K row is not one of the karats the app asks for.
    expect(Object.keys(page.perTola)).not.toContain("20");
  });

  it("reads the time of the rate as a Pakistan time", () => {
    expect(parseGoldPage(goldPage()).sourceTime).toBe("2026-11-30T01:10:00.000Z");
    expect(parseUpdated("Updated: Dec 03, 2026 at 01:21 AM (PKT)")).toBe("2026-12-02T20:21:00.000Z");
    expect(parseUpdated("Updated: Dec 03, 2026 at 12:30 PM (PKT)")).toBe("2026-12-03T07:30:00.000Z");
    expect(parseUpdated("sometime")).toBeNull();
  });

  it("reads the newest silver row", () => {
    const page = parseSilverPage(silverPage());
    expect(page.perTola.silver).toBe(rupees(4_878));
    expect(page.perTenGram.silver).toBe(rupees(4_182));
    expect(page.sourceTime).toBe("2026-11-29T20:21:00.000Z");
  });

  it("gives nothing for a page that has changed shape", () => {
    expect(parseGoldPage("<html>nothing here</html>").perTola).toEqual({});
    expect(parseSilverPage("<html>nothing here</html>").perTola).toEqual({});
  });

  it("passes the 30 Nov 2026 test values through the checks", () => {
    const gold = parseGoldPage(goldPage());
    const reading = {
      source: HAMARIWEB_SOURCE,
      kind: "pakistan-market" as const,
      fetchedAt: NOW.toISOString(),
      sourceTime: gold.sourceTime,
      perTola: { ...gold.perTola, ...parseSilverPage(silverPage()).perTola },
      perTenGram: { ...gold.perTenGram, ...parseSilverPage(silverPage()).perTenGram },
    };
    const { reading: kept, problems } = checkReading(reading, NOW);
    expect(problems).toEqual([]);
    expect(kept.perTola["24"]).toBe(rupees(388_836));
    expect(kept.perTola["22"]).toBe(rupees(356_425));
    expect(kept.perTola.silver).toBe(rupees(4_878));
  });
});

describe("robots.txt", () => {
  it("allows a path nothing disallows", () => {
    expect(robotsAllows(ROBOTS_OPEN, GOLD_PATH)).toBe(true);
    expect(robotsAllows(ROBOTS_OPEN, "/web/x")).toBe(false);
  });

  it("refuses everything when the whole site is disallowed", () => {
    expect(robotsAllows(ROBOTS_CLOSED, GOLD_PATH)).toBe(false);
  });

  it("lets a longer Allow rule win, and a group named for this app win over the general one", () => {
    expect(robotsAllows("User-agent: *\nDisallow: /finance/\nAllow: /finance/gold_rate/", GOLD_PATH)).toBe(true);
    expect(robotsAllows("User-agent: *\nDisallow: /\n\nUser-agent: zakat-app\nAllow: /\n", GOLD_PATH)).toBe(true);
  });

  it("allows everything when there is no file", () => {
    expect(robotsAllows("", GOLD_PATH)).toBe(true);
  });
});

describe("the Hamariweb reader", () => {
  const pages = (overrides: Record<string, () => Response> = {}) =>
    fakeFetch({
      [site("/robots.txt")]: () => html(ROBOTS_OPEN),
      [site(GOLD_PATH)]: () => html(goldPage()),
      [site(SILVER_PATH)]: () => html(silverPage()),
      ...overrides,
    });

  it("reads gold and silver, names itself, and says it is a Pakistani market rate", async () => {
    const { fetcher, calls } = pages();
    const reading = await hamariwebAdapter().read({ fetch: fetcher, now: NOW });
    expect(reading.kind).toBe("pakistan-market");
    expect(reading.source).toBe(HAMARIWEB_SOURCE);
    expect(reading.fetchedAt).toBe(NOW.toISOString());
    expect(reading.perTola["24"]).toBe(rupees(388_836));
    expect(reading.perTola.silver).toBe(rupees(4_878));
    // The older of the two times is the one shown.
    expect(reading.sourceTime).toBe("2026-11-29T20:21:00.000Z");
    const agent = (calls[0].init?.headers as Record<string, string>)["user-agent"];
    expect(agent).toMatch(/^zakat-app\//);
  });

  it("asks robots.txt once, not for every read", async () => {
    const { fetcher, calls } = pages();
    const adapter = hamariwebAdapter();
    await adapter.read({ fetch: fetcher, now: NOW });
    await adapter.read({ fetch: fetcher, now: new Date(NOW.getTime() + 60_000) });
    expect(calls.filter((call) => call.url.endsWith("/robots.txt"))).toHaveLength(1);
  });

  it("does not read a page that robots.txt disallows", async () => {
    const { fetcher, calls } = pages({ [site("/robots.txt")]: () => html(ROBOTS_CLOSED) });
    await expect(hamariwebAdapter().read({ fetch: fetcher, now: NOW })).rejects.toThrow(
      /does not allow automated reading/,
    );
    expect(calls.map((call) => call.url)).toEqual([site("/robots.txt")]);
  });

  it("still gives gold when the silver page fails", async () => {
    const { fetcher } = pages({ [site(SILVER_PATH)]: () => html("error", 500) });
    const reading = await hamariwebAdapter().read({ fetch: fetcher, now: NOW });
    expect(reading.perTola["24"]).toBe(rupees(388_836));
    expect(reading.perTola.silver).toBeUndefined();
  });

  it("fails with a plain message when the site is down, and the message holds no address", async () => {
    const { fetcher } = fakeFetch({});
    const error = await hamariwebAdapter()
      .read({ fetch: fetcher, now: NOW })
      .catch((caught: Error) => caught);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("The Pakistani rate site could not be reached.");
  });
});

describe("when the Pakistani site refuses", () => {
  const refuse = (status: number) => () => html("blocked", status);
  const site = (path: string) => `https://hamariweb.com${path}`;

  it("is left alone for six hours after a 403, and does not try to get past it", async () => {
    const adapter = hamariwebAdapter();
    const { fetcher, calls } = fakeFetch({
      [site("/robots.txt")]: () => html(ROBOTS_OPEN),
      [site(GOLD_PATH)]: refuse(403),
    });
    const error = (await adapter
      .read({ fetch: fetcher, now: NOW })
      .catch((caught: unknown) => caught)) as { pauseSeconds?: number };
    expect(error.pauseSeconds).toBe(6 * 60 * 60);

    const before = calls.length;
    const later = new Date(NOW.getTime() + 60 * 60 * 1000);
    await expect(adapter.read({ fetch: fetcher, now: later })).rejects.toThrow(/not asked again/);
    expect(calls.length).toBe(before);

    // After six hours it may ask again.
    const after = new Date(NOW.getTime() + 6 * 60 * 60 * 1000 + 1000);
    await expect(adapter.read({ fetch: fetcher, now: after })).rejects.toThrow();
    expect(calls.length).toBeGreaterThan(before);
  });

  it("gives the gold it read, and then leaves the site alone, when only the silver page is refused", async () => {
    const adapter = hamariwebAdapter();
    const { fetcher, calls } = fakeFetch({
      [site("/robots.txt")]: () => html(ROBOTS_OPEN),
      [site(GOLD_PATH)]: () => html(goldPage()),
      [site(SILVER_PATH)]: refuse(429),
    });
    const reading = await adapter.read({ fetch: fetcher, now: NOW });
    expect(reading.perTola["24"]).toBe(rupees(388_836));
    expect(reading.perTola.silver).toBeUndefined();
    const before = calls.length;
    await expect(
      adapter.read({ fetch: fetcher, now: new Date(NOW.getTime() + 20 * 60 * 1000) }),
    ).rejects.toThrow(/not asked again/);
    expect(calls.length).toBe(before);
  });
});
