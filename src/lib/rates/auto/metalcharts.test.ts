// @vitest-environment node
import { describe, expect, it } from "vitest";
import { fakeFetch, json } from "./fixtures";
import { perGramToPerTolaPaisas } from "./international";
import {
  METALCHARTS_CACHE_SECONDS,
  METALCHARTS_CURRENCIES,
  METALCHARTS_ENDPOINT,
  METALCHARTS_NO_PKR,
  METALCHARTS_SOURCE,
  metalchartsAdapter,
  pauseAfterLimit,
  readMetalchartsBody,
} from "./metalcharts";
import { createPriceService } from "./service";
import { ReadError } from "./types";

// A made-up key. No test uses a real key or reaches a real service.
const KEY = "mc_test_not_real_0000";
const NOW = new Date("2026-11-30T09:00:00Z");
/** As if the service supported rupees, so that the rest of the reader can be tested. */
const WITH_PKR = { currencies: [...METALCHARTS_CURRENCIES, "PKR"] };

function quote(price: unknown, changes: Record<string, unknown> = {}) {
  return { price, currency: "PKR", unit: "g", timestamp: "2026-11-30T08:55:00.000Z", stale: false, ...changes };
}

function body(changes: Record<string, unknown> = {}, data: Record<string, unknown> = {}) {
  return {
    success: true,
    currency: "PKR",
    timestamp: "2026-11-30T08:56:00.000Z",
    isStale: false,
    data: { XAU: quote("36000.50"), XAG: quote(450.25), ...data },
    ...changes,
  };
}

const errorOf = (promise: Promise<unknown>) => promise.catch((caught: unknown) => caught) as Promise<ReadError>;

describe("rupees", () => {
  it("are not among the currencies MetalCharts gives, as its documents list them", () => {
    expect(METALCHARTS_CURRENCIES).toHaveLength(32);
    expect(METALCHARTS_CURRENCIES).not.toContain("PKR");
  });

  it("so the reader answers not available, calls nothing and guesses no exchange rate", async () => {
    const { fetcher, calls } = fakeFetch({ [METALCHARTS_ENDPOINT]: () => json(body()) });
    const error = await errorOf(metalchartsAdapter(KEY).read({ fetch: fetcher, now: NOW }));
    expect(error).toBeInstanceOf(ReadError);
    expect(error.message).toBe(METALCHARTS_NO_PKR);
    expect(error.pauseSeconds).toBe(24 * 60 * 60);
    expect(calls).toHaveLength(0);
  });

  it("leaves the person to type the prices when it is the only source", async () => {
    const { fetcher } = fakeFetch({});
    const service = createPriceService({ adapters: [metalchartsAdapter(KEY)], fetch: fetcher, now: () => NOW });
    const answer = await service.get();
    expect(answer.status).toBe("unavailable");
    expect(answer.prices).toEqual({});
    expect(answer.problems).toContain(METALCHARTS_NO_PKR);
  });
});

describe("the provider's answer", () => {
  it("is turned into a price per tola for each karat and for silver, in whole paisas", () => {
    const reading = readMetalchartsBody(body(), NOW.toISOString());
    expect(reading.source).toBe(METALCHARTS_SOURCE);
    expect(reading.kind).toBe("international-estimate");
    // 36,000.50 a gram x 11.664 = 4,19,909.832 a tola, so 4,19,909.83.
    expect(reading.perTola["24"]).toBe(BigInt(41990983));
    expect(reading.perTola["22"]).toBe(perGramToPerTolaPaisas("36000.50", "22"));
    expect(reading.perTola["21"]).toBe(perGramToPerTolaPaisas("36000.50", "21"));
    expect(reading.perTola["18"]).toBe(perGramToPerTolaPaisas("36000.50", "18"));
    // 450.25 x 11.664 = 5,251.716, so 5,251.72.
    expect(reading.perTola.silver).toBe(BigInt(525172));
    expect(reading.perTenGram).toEqual({});
    expect(reading.sourceTime).toBe("2026-11-30T08:55:00.000Z");
  });

  it("refuses an answer in another currency or unit, and never converts it", () => {
    expect(() => readMetalchartsBody(body({ currency: "USD" }), NOW.toISOString())).toThrow(ReadError);
    expect(() =>
      readMetalchartsBody(body({}, { XAU: quote(4000, { currency: "USD" }) }), NOW.toISOString()),
    ).toThrow(/Pakistani rupees per gram/);
    expect(() =>
      readMetalchartsBody(body({}, { XAU: quote(4000, { unit: "toz" }) }), NOW.toISOString()),
    ).toThrow(/Pakistani rupees per gram/);
  });

  it("leaves out a metal the service marks stale", () => {
    const reading = readMetalchartsBody(body({}, { XAG: quote(450, { stale: true }) }), NOW.toISOString());
    expect(reading.perTola.silver).toBeUndefined();
    expect(reading.perTola["24"]).toBeDefined();
  });

  it("refuses an answer without a usable price", () => {
    expect(() => readMetalchartsBody({}, NOW.toISOString())).toThrow(ReadError);
    expect(() => readMetalchartsBody(body({ success: false }), NOW.toISOString())).toThrow(ReadError);
    expect(() =>
      readMetalchartsBody(body({}, { XAU: quote("abc"), XAG: quote(-1) }), NOW.toISOString()),
    ).toThrow(ReadError);
  });

  it("dates the reading by its older price, so the freshness check sees the older one", () => {
    const reading = readMetalchartsBody(
      body({}, { XAG: quote(450, { timestamp: "2026-11-25T00:00:00Z" }) }),
      NOW.toISOString(),
    );
    expect(reading.sourceTime).toBe("2026-11-25T00:00:00.000Z");
  });
});

describe("the provider reader", () => {
  it("sends the key in a header only, asks for rupees per gram, and never puts the key in the address", async () => {
    const { fetcher, calls } = fakeFetch({ [METALCHARTS_ENDPOINT]: () => json(body()) });
    await metalchartsAdapter(KEY, WITH_PKR).read({ fetch: fetcher, now: NOW });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.metalcharts.org/v1/prices?symbols=XAU,XAG&currency=PKR&unit=g");
    expect(calls[0].url).not.toContain(KEY);
    expect((calls[0].init?.headers as Record<string, string>).Authorization).toBe(`Bearer ${KEY}`);
  });

  it("never calls twice within a minute", async () => {
    const { fetcher, calls } = fakeFetch({ [METALCHARTS_ENDPOINT]: () => json(body()) });
    const adapter = metalchartsAdapter(KEY, WITH_PKR);
    await adapter.read({ fetch: fetcher, now: NOW });
    const error = await errorOf(adapter.read({ fetch: fetcher, now: new Date(NOW.getTime() + 30_000) }));
    expect(error).toBeInstanceOf(ReadError);
    expect(error.pauseSeconds).toBe(60);
    expect(calls).toHaveLength(1);
    await adapter.read({ fetch: fetcher, now: new Date(NOW.getTime() + 60_000) });
    expect(calls).toHaveLength(2);
  });

  it.each([
    [429, "asked to be called less often", 60 * 60],
    [401, "did not accept the key", 60 * 60],
    [403, "did not accept the key", 60 * 60],
    [500, "status 500", 15 * 60],
  ])("turns status %s into a plain message and a pause", async (status, text, pause) => {
    const { fetcher } = fakeFetch({ [METALCHARTS_ENDPOINT]: () => json({ error: "no", key: KEY }, status) });
    const error = await errorOf(metalchartsAdapter(KEY, WITH_PKR).read({ fetch: fetcher, now: NOW }));
    expect(error).toBeInstanceOf(ReadError);
    expect(error.message).toContain(text);
    expect(error.message).not.toContain(KEY);
    expect(error.pauseSeconds).toBe(pause);
  });

  it("fails plainly when the service cannot be reached or sends something unreadable", async () => {
    const down = fakeFetch({});
    await expect(metalchartsAdapter(KEY, WITH_PKR).read({ fetch: down.fetcher, now: NOW })).rejects.toThrow(
      "The international price service could not be reached.",
    );
    const broken = fakeFetch({ [METALCHARTS_ENDPOINT]: () => new Response("<html>not json</html>") });
    await expect(metalchartsAdapter(KEY, WITH_PKR).read({ fetch: broken.fetcher, now: NOW })).rejects.toThrow(
      /could not be read/,
    );
  });
});

describe("after a 429", () => {
  it("waits as long as Retry-After says", () => {
    expect(pauseAfterLimit(new Headers({ "retry-after": "42" }), null, NOW)).toBe(60);
    expect(pauseAfterLimit(new Headers({ "retry-after": "900" }), null, NOW)).toBe(900);
  });

  it("otherwise until retryAt", () => {
    expect(pauseAfterLimit(new Headers(), { retryAt: "2026-11-30T09:30:00Z" }, NOW)).toBe(30 * 60);
  });

  it("otherwise, for the monthly limit, until the month starts again", () => {
    expect(pauseAfterLimit(new Headers(), { window: "1mo" }, NOW)).toBe(15 * 60 * 60);
  });

  it("otherwise for an hour", () => {
    expect(pauseAfterLimit(new Headers(), {}, NOW)).toBe(60 * 60);
  });

  it("and the service does not call again during the pause", async () => {
    const { fetcher, calls } = fakeFetch({
      [METALCHARTS_ENDPOINT]: () =>
        new Response(JSON.stringify({ error: "limit" }), { status: 429, headers: { "retry-after": "600" } }),
    });
    let now = NOW;
    const service = createPriceService({
      adapters: [metalchartsAdapter(KEY, WITH_PKR)],
      fetch: fetcher,
      now: () => now,
    });
    await service.get();
    now = new Date(NOW.getTime() + 599_000);
    await service.get();
    expect(calls).toHaveLength(1);
    now = new Date(NOW.getTime() + 600_000);
    await service.get();
    expect(calls).toHaveLength(2);
  });
});

describe("caching", () => {
  it("reuses a good answer for four hours, then reads again", async () => {
    expect(METALCHARTS_CACHE_SECONDS).toBe(4 * 60 * 60);
    const { fetcher, calls } = fakeFetch({ [METALCHARTS_ENDPOINT]: () => json(body()) });
    let now = NOW;
    const service = createPriceService({
      adapters: [metalchartsAdapter(KEY, WITH_PKR)],
      fetch: fetcher,
      now: () => now,
    });
    const first = await service.get();
    expect(first.status).toBe("ok");
    expect(first.prices["24"]).toEqual({
      perTolaPaisas: "41990983",
      source: "MetalCharts",
      kind: "international-estimate",
      fetchedAt: NOW.toISOString(),
    });
    now = new Date(NOW.getTime() + 4 * 60 * 60 * 1000 - 1000);
    await service.get();
    expect(calls).toHaveLength(1);
    now = new Date(NOW.getTime() + 4 * 60 * 60 * 1000);
    await service.get();
    expect(calls).toHaveLength(2);
  });

  it("puts every price through the usual checks, such as the sane range", async () => {
    const { fetcher } = fakeFetch({
      [METALCHARTS_ENDPOINT]: () => json(body({}, { XAU: quote(1), XAG: quote(450) })),
    });
    const service = createPriceService({
      adapters: [metalchartsAdapter(KEY, WITH_PKR)],
      fetch: fetcher,
      now: () => NOW,
    });
    const answer = await service.get();
    expect(answer.prices["24"]).toBeUndefined();
    expect(answer.prices.silver).toBeDefined();
    expect(answer.problems).toContain("The 24K price is outside the range the app accepts.");
  });

  it("refuses a reading dated more than four days ago", async () => {
    const old = "2026-11-25T00:00:00Z";
    const { fetcher } = fakeFetch({
      [METALCHARTS_ENDPOINT]: () =>
        json(body({}, { XAU: quote(36000, { timestamp: old }), XAG: quote(450, { timestamp: old }) })),
    });
    const service = createPriceService({
      adapters: [metalchartsAdapter(KEY, WITH_PKR)],
      fetch: fetcher,
      now: () => NOW,
    });
    const answer = await service.get();
    expect(answer.status).toBe("unavailable");
    expect(answer.problems).toContain("The rate is too old.");
  });
});
