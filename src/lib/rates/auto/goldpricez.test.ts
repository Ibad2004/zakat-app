// @vitest-environment node
import { describe, expect, it } from "vitest";
import { fakeFetch, json, providerBody } from "./fixtures";
import {
  GOLDPRICEZ_CACHE_SECONDS,
  goldpricezAdapter,
  GOLDPRICEZ_SOURCE,
  parseProviderTime,
  readProviderBody,
} from "./goldpricez";
import { internationalPerTolaPaisas } from "./international";
import { ReadError } from "./types";

// A made-up key. No test uses a real key or reaches a real service.
const KEY = "test-key-not-real-0000";
const URL = "https://goldpricez.com/api/rates/currency/pkr/measure/gram/metal/all";
const NOW = new Date("2026-11-30T09:00:00Z");

describe("the provider's answer", () => {
  it("is turned into an international estimate for each karat and for silver", () => {
    const reading = readProviderBody(providerBody(), NOW.toISOString());
    expect(reading.kind).toBe("international-estimate");
    expect(reading.source).toBe(GOLDPRICEZ_SOURCE);
    expect(reading.perTola["24"]).toBe(internationalPerTolaPaisas("3664.95", "276.30", "24"));
    expect(reading.perTola["22"]).toBe(internationalPerTolaPaisas("3664.95", "276.30", "22"));
    expect(reading.perTola["21"]).toBe(internationalPerTolaPaisas("3664.95", "276.30", "21"));
    expect(reading.perTola["18"]).toBe(internationalPerTolaPaisas("3664.95", "276.30", "18"));
    expect(reading.perTola.silver).toBe(internationalPerTolaPaisas("44.71", "276.30", "silver"));
    expect(reading.perTenGram).toEqual({});
  });

  it("gives gold alone when there is no silver price in the answer", () => {
    const reading = readProviderBody(providerBody({ silver_ounce_price_usd: undefined }), NOW.toISOString());
    expect(reading.perTola.silver).toBeUndefined();
    expect(reading.perTola["24"]).toBeDefined();
  });

  it("refuses an answer with no usable price or no dollar rate", () => {
    expect(() => readProviderBody({}, NOW.toISOString())).toThrow(ReadError);
    expect(() => readProviderBody(providerBody({ usd_to_pkr: "abc" }), NOW.toISOString())).toThrow(ReadError);
    expect(() => readProviderBody(null, NOW.toISOString())).toThrow(ReadError);
  });

  it("reads the provider's GMT time", () => {
    expect(parseProviderTime("30-11-2026 03:05:00 am")).toBe("2026-11-30T03:05:00.000Z");
    expect(parseProviderTime("19-12-2018 01:16:01 pm")).toBe("2018-12-19T13:16:01.000Z");
    expect(parseProviderTime("12-12-2026 12:10:00 am")).toBe("2026-12-12T00:10:00.000Z");
    expect(parseProviderTime("soon")).toBeNull();
    expect(parseProviderTime(undefined)).toBeNull();
  });
});

describe("the provider's terms", () => {
  it("allow an answer to be reused for 60 seconds at most, and the reader keeps it no longer", () => {
    const adapter = goldpricezAdapter(KEY);
    expect(GOLDPRICEZ_CACHE_SECONDS).toBe(60);
    expect(adapter.cacheSeconds).toBeLessThanOrEqual(60);
    expect(adapter.retainSeconds).toBeLessThanOrEqual(60);
  });
});

describe("the provider reader", () => {
  it("sends the key in a header only, and never in the address", async () => {
    const { fetcher, calls } = fakeFetch({ [URL]: () => json(providerBody()) });
    await goldpricezAdapter(KEY).read({ fetch: fetcher, now: NOW });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).not.toContain(KEY);
    expect((calls[0].init?.headers as Record<string, string>)["X-API-KEY"]).toBe(KEY);
  });

  it.each([
    [429, "asked to be called less often", 300],
    [401, "did not accept the key", undefined],
    [403, "did not accept the key", undefined],
    [500, "status 500", undefined],
  ])("turns status %s into a plain message", async (status, text, pause) => {
    const { fetcher } = fakeFetch({ [URL]: () => json({ error: true, key: KEY }, status) });
    const error = (await goldpricezAdapter(KEY)
      .read({ fetch: fetcher, now: NOW })
      .catch((caught: unknown) => caught)) as ReadError;
    expect(error).toBeInstanceOf(ReadError);
    expect(error.message).toContain(text);
    expect(error.pauseSeconds).toBe(pause);
    expect(error.message).not.toContain(KEY);
  });

  it("fails plainly when the service cannot be reached or sends something unreadable", async () => {
    const down = fakeFetch({});
    await expect(goldpricezAdapter(KEY).read({ fetch: down.fetcher, now: NOW })).rejects.toThrow(
      "The international price service could not be reached.",
    );
    const broken = fakeFetch({ [URL]: () => new Response("<html>not json</html>") });
    await expect(goldpricezAdapter(KEY).read({ fetch: broken.fetcher, now: NOW })).rejects.toThrow(
      /could not be read/,
    );
  });
});
