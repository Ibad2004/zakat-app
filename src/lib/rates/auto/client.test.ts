import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyDraft, userOrigin, type Draft } from "../../draft/draft";
import { exampleDraft } from "../../draft/test-helpers";
import { readPrices } from "../../draft/validate";
import {
  applyAutoPrices,
  clearAutomaticPrices,
  clearTypedPrices,
  editPrice,
  fetchPrices,
  neededKeys,
} from "./client";
import { formatDateTime, kindName, sourceLabel, sourceLines } from "./labels";
import type { PriceEntry } from "./types";

const TODAY = "2026-11-30";
const FETCHED = "2026-11-30T09:05:00.000Z";

const entry = (
  rupees: number,
  kind: PriceEntry["kind"] = "pakistan-market",
  source = "Test site",
): PriceEntry => ({
  perTolaPaisas: String(rupees * 100),
  source,
  kind,
  fetchedAt: FETCHED,
});

/** 10 tola of 22K, and cash. The zakat date is 30 Nov 2026. */
const start = (changes: Partial<Draft> = {}): Draft => ({
  ...exampleDraft(),
  prices: emptyDraft().prices,
  ...changes,
});

const typedPrices = (changes: Partial<Draft["prices"]>): Draft =>
  start({
    prices: {
      ...emptyDraft().prices,
      unit: "per-tola",
      date: TODAY,
      gold: { 24: "", 22: "3,50,000", 21: "", 18: "" },
      ...changes,
    },
  });

afterEach(() => vi.unstubAllGlobals());

describe("which prices are needed", () => {
  it("are the karats held, and silver when the nisab needs it", () => {
    expect(neededKeys(start())).toEqual(["22", "silver"]);
  });

  it("are the karats held alone when the wealth is gold alone", () => {
    const goldOnly = start({
      cash: "",
      bankAccounts: [],
      none: { ...start().none, cash: true, bank: true },
    });
    expect(neededKeys(goldOnly)).toEqual(["22"]);
  });
});

describe("filling in the prices", () => {
  it("fills each needed price with its source, kind and time, and sets the rate to market, per tola, dated today", () => {
    const result = applyAutoPrices(
      start(),
      { "22": entry(356_425), silver: entry(4_878), "24": entry(388_836) },
      TODAY,
    );
    expect(result.status).toBe("filled");
    const { prices } = result.draft;
    expect(prices).toMatchObject({
      unit: "per-tola",
      kind: "market",
      date: TODAY,
      gold: { 24: "", 22: "3,56,425", 21: "", 18: "" },
      silver: "4,878",
    });
    expect(prices.origins.gold[22]).toEqual({
      source: "Test site",
      kind: "pakistan-market",
      fetchedAt: FETCHED,
    });
    expect(prices.origins.gold[24]).toEqual(userOrigin());
  });

  it("never works one karat out from another", () => {
    const result = applyAutoPrices(start(), { "24": entry(388_836), silver: entry(4_878) }, TODAY);
    expect(result.draft.prices.gold[22]).toBe("");
    expect(result.draft.prices.silver).toBe("4,878");
  });

  it("keeps the paisas of a price", () => {
    const result = applyAutoPrices(
      start(),
      { "22": { ...entry(0), perTolaPaisas: "35642550" }, silver: entry(4_878) },
      TODAY,
    );
    expect(result.draft.prices.gold[22]).toBe("3,56,425.50");
  });

  it("does nothing, and says so, when the zakat date is not today", () => {
    const draft = start();
    const result = applyAutoPrices(draft, { "22": entry(356_425) }, "2026-12-01");
    expect(result.status).toBe("not-today");
    expect(result.draft).toBe(draft);
  });

  it("does nothing when the zakat date cannot be worked out", () => {
    const blank = { ...start(), zakatDate: emptyDraft().zakatDate };
    expect(applyAutoPrices(blank, { "22": entry(356_425) }, TODAY).status).toBe("not-today");
  });

  it("does nothing when the server has none of the prices needed", () => {
    expect(applyAutoPrices(start(), {}, TODAY).status).toBe("none-available");
    expect(applyAutoPrices(start(), { "18": entry(290_000) }, TODAY).status).toBe("none-available");
  });

  it("keeps a typed price, and fills the others", () => {
    const result = applyAutoPrices(
      typedPrices({}),
      { "22": entry(356_425), silver: entry(4_878) },
      TODAY,
    );
    expect(result.draft.prices.gold[22]).toBe("3,50,000");
    expect(result.draft.prices.origins.gold[22].kind).toBe("user");
    expect(result.draft.prices.silver).toBe("4,878");
  });

  it("shows the price per gram when the typed prices were per gram", () => {
    const typed = typedPrices({
      unit: "per-gram",
      gold: { 24: "", 22: "30,000", 21: "", 18: "" },
    });
    const result = applyAutoPrices(typed, { silver: entry(4_878) }, TODAY);
    expect(result.draft.prices.unit).toBe("per-gram");
    // Rs 4,878 a tola is Rs 418.21 a gram.
    expect(result.draft.prices.silver).toBe("418.21");
  });

  it("leaves typed prices for another day alone", () => {
    const typed = typedPrices({ date: "2026-11-25" });
    const result = applyAutoPrices(typed, { "22": entry(356_425), silver: entry(4_878) }, TODAY);
    expect(result).toMatchObject({ status: "typed-prices-kept", reason: "other-day" });
    expect(result.draft).toBe(typed);
  });

  it("leaves typed buy-back prices alone", () => {
    const typed = typedPrices({ kind: "buy-back" });
    expect(applyAutoPrices(typed, { silver: entry(4_878) }, TODAY)).toMatchObject({
      status: "typed-prices-kept",
      reason: "buy-back",
    });
  });

  it("replaces an automatic price of an earlier day with today's", () => {
    const first = applyAutoPrices(start(), { "22": entry(350_000), silver: entry(4_800) }, TODAY).draft;
    const again = applyAutoPrices(first, { "22": entry(356_425), silver: entry(4_878) }, TODAY);
    expect(again.draft.prices.gold[22]).toBe("3,56,425");
  });

  it("works with the existing price checks: the filled prices are accepted", () => {
    const filled = applyAutoPrices(start(), { "22": entry(356_425), silver: entry(4_878) }, TODAY).draft;
    expect(readPrices(filled).ok).toBe(true);
  });
});

describe("editing", () => {
  const filled = () =>
    applyAutoPrices(start(), { "22": entry(356_425), silver: entry(4_878) }, TODAY).draft;

  it("makes the source of the price user", () => {
    const edited = editPrice(filled(), "22", "3,60,000");
    expect(edited.prices.gold[22]).toBe("3,60,000");
    expect(edited.prices.origins.gold[22]).toEqual(userOrigin());
    expect(edited.prices.origins.silver.kind).toBe("pakistan-market");
  });

  it("can empty the automatic prices, or the typed ones", () => {
    const mixed = editPrice(filled(), "22", "3,60,000");
    expect(clearAutomaticPrices(mixed).prices).toMatchObject({ silver: "", gold: { 22: "3,60,000" } });
    expect(clearTypedPrices(mixed).prices).toMatchObject({ silver: "4,878", gold: { 22: "" } });
  });
});

describe("asking the server", () => {
  const answer = { status: "ok", prices: { "22": entry(356_425) }, lastGood: null, problems: [] };
  const asFetch = (fn: unknown) => fn as typeof fetch;

  it("reads an answer, and refuses one that does not fit", async () => {
    const good = vi.fn(async () => new Response(JSON.stringify(answer)));
    expect((await fetchPrices(asFetch(good))).prices["22"]?.perTolaPaisas).toBe("35642500");

    for (const bad of [
      { ...answer, prices: { "22": { ...entry(1), perTolaPaisas: "abc" } } },
      { ...answer, prices: { "22": { ...entry(1), kind: "guess" } } },
      { ...answer, status: "great" },
      "nothing",
    ]) {
      const fetcher = vi.fn(async () => new Response(JSON.stringify(bad)));
      await expect(fetchPrices(asFetch(fetcher))).rejects.toThrow();
    }
  });

  it("fails when the server does", async () => {
    const fetcher = vi.fn(async () => new Response("no", { status: 500 }));
    await expect(fetchPrices(asFetch(fetcher))).rejects.toThrow();
  });

  it("asks the app's own server only", async () => {
    const fetcher = vi.fn((address: string) => Promise.resolve(new Response(JSON.stringify(answer), { headers: { "x-for": address } })));
    await fetchPrices(asFetch(fetcher));
    expect(fetcher.mock.calls[0][0]).toBe("/api/prices");
  });
});

describe("the labels", () => {
  const market = {
    source: "hamariweb.com (Sarafa Association rate)",
    kind: "pakistan-market",
    fetchedAt: "2026-11-30T09:05:00.000Z",
  } as const;
  const estimate = {
    source: "GoldPriceZ.com",
    kind: "international-estimate",
    fetchedAt: "2026-11-30T09:05:00.000Z",
  } as const;

  it("write a Pakistani market rate as the task words it", () => {
    expect(sourceLabel(market, "Asia/Karachi")).toBe(
      "Market rate from hamariweb.com (Sarafa Association rate), 30 Nov 2026, 2:05 pm. Confirm with your jeweller.",
    );
  });

  it("write an international estimate as the task words it, and never as the exact rate", () => {
    expect(sourceLabel(estimate, "Asia/Karachi")).toBe(
      "International estimate from GoldPriceZ.com, 30 Nov 2026, 2:05 pm. Usually lower than the local rate. Confirm with your jeweller.",
    );
    expect(sourceLabel(estimate, "Asia/Karachi")).not.toMatch(/^Market rate/);
  });

  it("write a MetalCharts estimate the same way, with its credit link, once for each source and time", () => {
    const metalcharts = { ...estimate, source: "MetalCharts" };
    const lines = sourceLines([metalcharts, metalcharts, market, userOrigin()], "Asia/Karachi");
    expect(lines).toEqual([
      {
        text: "International estimate from MetalCharts, 30 Nov 2026, 2:05 pm. Usually lower than the local rate. Confirm with your jeweller.",
        attribution: { text: "Metal prices by MetalCharts", href: "https://metalcharts.org" },
      },
      {
        text: "Market rate from hamariweb.com (Sarafa Association rate), 30 Nov 2026, 2:05 pm. Confirm with your jeweller.",
        attribution: null,
      },
    ]);
    expect(sourceLines([estimate])[0].attribution).toBeNull();
  });

  it("have no line for a price the person typed", () => {
    expect(sourceLabel(userOrigin())).toBeNull();
    expect(kindName("user")).toBe("Typed by you");
  });

  it("show the time in the time zone asked for", () => {
    expect(formatDateTime("2026-11-30T21:30:00.000Z", "UTC")).toBe("30 Nov 2026, 9:30 pm");
    expect(formatDateTime("2026-11-30T21:30:00.000Z", "Asia/Karachi")).toBe("1 Dec 2026, 2:30 am");
  });
});
