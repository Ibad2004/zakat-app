// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createPriceService } from "./service";
import {
  PRICE_KEYS,
  ReadError,
  type PriceAdapter,
  type PriceKey,
  type SourceKind,
  type SourceReading,
} from "./types";
import { PROBLEM } from "./validate";

const rupees = (value: number) => BigInt(Math.round(value * 100));
const START = new Date("2026-11-30T09:00:00Z").getTime();

/** The Sarafa test values for 30 Nov 2026: 24K Rs 388,836, 22K Rs 356,425, silver Rs 4,878. */
const SARAFA: Partial<Record<PriceKey, number>> = {
  "24": 388_836,
  "22": 356_425,
  "21": 340_232,
  "18": 291_627,
  silver: 4_878,
};

function reading(
  kind: SourceKind,
  source: string,
  prices: Partial<Record<PriceKey, number>>,
  at: number,
): SourceReading {
  const perTola: SourceReading["perTola"] = {};
  for (const key of PRICE_KEYS) if (prices[key] !== undefined) perTola[key] = rupees(prices[key]!);
  return {
    source,
    kind,
    fetchedAt: new Date(at).toISOString(),
    sourceTime: new Date(START - 3 * 3_600_000).toISOString(),
    perTola,
    perTenGram: {},
  };
}

interface Fake extends PriceAdapter {
  calls: number;
  /** What the next read does. */
  next: () => Promise<SourceReading> | SourceReading;
}

function fake(
  id: string,
  kind: SourceKind,
  next: (at: number) => SourceReading | Promise<SourceReading>,
  limits: { cacheSeconds?: number; retainSeconds?: number } = {},
): Fake {
  const adapter: Fake = {
    id,
    kind,
    cacheSeconds: limits.cacheSeconds ?? 60,
    retainSeconds: limits.retainSeconds ?? limits.cacheSeconds ?? 60,
    calls: 0,
    next: () => next(clock.now),
    async read() {
      adapter.calls++;
      return adapter.next();
    },
  };
  return adapter;
}

const clock = { now: START };
const service = (adapters: PriceAdapter[], notes: string[] = []) =>
  createPriceService({
    adapters,
    fetch: (() => {
      throw new Error("the service must not fetch by itself");
    }) as unknown as typeof fetch,
    now: () => new Date(clock.now),
    notes,
  });

const pakistan = (name: string, prices = SARAFA, limits = { cacheSeconds: 900, retainSeconds: 604_800 }) =>
  fake(name, "pakistan-market", (at) => reading("pakistan-market", name, prices, at), limits);
const international = (prices: Partial<Record<PriceKey, number>>) =>
  fake("intl", "international-estimate", (at) => reading("international-estimate", "Provider", prices, at));
const failing = (id: string, kind: SourceKind, error: Error = new ReadError("It failed.")) =>
  fake(id, kind, () => {
    throw error;
  });

describe("the order of the sources", () => {
  it("uses the Pakistani rate, and does not call the provider when it has every price", async () => {
    clock.now = START;
    const a = pakistan("a");
    const b = international({ "24": 300_000 });
    const result = await service([a, b]).get();
    expect(result.status).toBe("ok");
    expect(result.prices["24"]).toEqual({
      perTolaPaisas: String(rupees(388_836)),
      source: "a",
      kind: "pakistan-market",
      fetchedAt: new Date(START).toISOString(),
    });
    expect(result.prices.silver?.perTolaPaisas).toBe(String(rupees(4_878)));
    expect(b.calls).toBe(0);
  });

  it("gives prices as strings of whole paisas, so no digit is lost", async () => {
    clock.now = START;
    const result = await service([pakistan("a", { "24": 388_836.5 })]).get();
    expect(result.prices["24"]?.perTolaPaisas).toBe("38883650");
    expect(typeof result.prices["24"]?.perTolaPaisas).toBe("string");
  });

  it("falls back to the international estimate when the Pakistani source fails, and says what it is", async () => {
    clock.now = START;
    const result = await service([
      failing("a", "pakistan-market", new ReadError("The Pakistani rate site could not be reached.")),
      international({ "24": 300_000, "22": 275_000, "21": 262_500, "18": 225_000, silver: 3_900 }),
    ]).get();
    expect(result.status).toBe("ok");
    expect(result.prices["24"]?.kind).toBe("international-estimate");
    expect(result.prices.silver?.kind).toBe("international-estimate");
    expect(result.problems).toContain("The Pakistani rate site could not be reached.");
  });

  it("fills only what the Pakistani source lacks, and labels each price with its own source", async () => {
    clock.now = START;
    const { silver: _unused, ...goldOnly } = SARAFA;
    void _unused;
    const result = await service([
      pakistan("a", goldOnly),
      international({ "24": 300_000, silver: 3_900 }),
    ]).get();
    expect(result.status).toBe("ok");
    expect(result.prices["24"]?.kind).toBe("pakistan-market");
    expect(result.prices.silver?.kind).toBe("international-estimate");
    expect(result.prices.silver?.source).toBe("Provider");
  });

  it("reports a partial result when some prices are missing everywhere", async () => {
    clock.now = START;
    const result = await service([pakistan("a", { "24": 388_836 })]).get();
    expect(result.status).toBe("partial");
    expect(Object.keys(result.prices)).toEqual(["24"]);
  });

  it("never derives one karat from another", async () => {
    clock.now = START;
    const result = await service([pakistan("a", { "24": 388_836 })]).get();
    expect(result.prices["22"]).toBeUndefined();
    expect(result.prices["21"]).toBeUndefined();
  });
});

describe("two Pakistani sources", () => {
  it("are used when they agree within 2 percent, and the first wins", async () => {
    clock.now = START;
    const close = Object.fromEntries(
      Object.entries(SARAFA).map(([key, price]) => [key, price! * 1.01]),
    ) as typeof SARAFA;
    const result = await service([pakistan("a"), pakistan("b", close)]).get();
    expect(result.status).toBe("ok");
    expect(result.prices["24"]?.source).toBe("a");
    expect(result.problems).not.toContain(PROBLEM.disagree);
  });

  it("are not shown as confirmed when they differ by more than 2 percent, and the app falls back", async () => {
    clock.now = START;
    const far = Object.fromEntries(
      Object.entries(SARAFA).map(([key, price]) => [key, price! * 1.05]),
    ) as typeof SARAFA;
    const result = await service([
      pakistan("a"),
      pakistan("b", far),
      international({ "24": 300_000, "22": 275_000, "21": 262_500, "18": 225_000, silver: 3_900 }),
    ]).get();
    expect(result.problems).toContain(PROBLEM.disagree);
    expect(Object.values(result.prices).every((entry) => entry.kind === "international-estimate")).toBe(true);
  });

  it("leave the person to type when they disagree and nothing else is available", async () => {
    clock.now = START;
    const far = Object.fromEntries(
      Object.entries(SARAFA).map(([key, price]) => [key, price! * 1.05]),
    ) as typeof SARAFA;
    const result = await service([pakistan("a"), pakistan("b", far)]).get();
    expect(result.status).toBe("unavailable");
    expect(result.prices).toEqual({});
    expect(result.lastGood).toBeNull();
  });
});

describe("validation in the service", () => {
  it("leaves out a price outside the range", async () => {
    clock.now = START;
    const result = await service([pakistan("a", { ...SARAFA, "24": 3_888_360 })]).get();
    expect(result.prices["24"]).toBeUndefined();
    expect(result.prices["22"]).toBeDefined();
    expect(result.status).toBe("partial");
    expect(result.problems).toContain(PROBLEM.range("24"));
  });

  it("refuses a rate its source dated three days ago", async () => {
    clock.now = START;
    const old = fake("a", "pakistan-market", (at) => ({
      ...reading("pakistan-market", "a", SARAFA, at),
      sourceTime: new Date(START - 72 * 3_600_000).toISOString(),
    }));
    const result = await service([old]).get();
    expect(result.status).toBe("unavailable");
    expect(result.problems).toContain(PROBLEM.old);
  });

  it("checks the ratio of one tola to ten grams where both are published", async () => {
    clock.now = START;
    const wrong = fake("a", "pakistan-market", (at) => ({
      ...reading("pakistan-market", "a", { "24": 388_836 }, at),
      perTenGram: { "24": rupees(388_836) },
    }));
    const result = await service([wrong]).get();
    expect(result.prices["24"]).toBeUndefined();
    expect(result.problems).toContain(PROBLEM.ratio("24"));
  });
});

describe("when everything fails", () => {
  it("says the prices are unavailable, with plain reasons and no secrets", async () => {
    clock.now = START;
    const result = await service(
      [
        failing("a", "pakistan-market", new ReadError("The Pakistani rate site could not be reached.")),
        failing("b", "international-estimate", new Error("secret-key-123 at https://example.test/?key=secret-key-123")),
      ],
      ["The international price service is not set up."],
    ).get();
    expect(result.status).toBe("unavailable");
    expect(result.prices).toEqual({});
    expect(result.problems).toEqual([
      "The international price service is not set up.",
      "The Pakistani rate site could not be reached.",
      "A price source could not be read.",
    ]);
    expect(JSON.stringify(result)).not.toContain("secret-key-123");
  });

  it("offers the last good Pakistani prices with their own date, never as current prices", async () => {
    clock.now = START;
    const a = pakistan("a");
    const s = service([a]);
    await s.get();
    // A day later the source fails.
    clock.now = START + 24 * 3_600_000;
    a.next = () => {
      throw new ReadError("The Pakistani rate site could not be reached.");
    };
    const result = await s.get();
    expect(result.status).toBe("unavailable");
    expect(result.prices).toEqual({});
    expect(result.lastGood?.["24"]).toMatchObject({
      perTolaPaisas: String(rupees(388_836)),
      kind: "pakistan-market",
      fetchedAt: new Date(START).toISOString(),
    });
  });

  it("does not keep an international estimate longer than its provider's limit of 60 seconds", async () => {
    clock.now = START;
    const b = international({ "24": 300_000 });
    const s = service([b]);
    expect((await s.get()).status).toBe("partial");
    clock.now = START + 61_000;
    b.next = () => {
      throw new ReadError("The international price service could not be reached.");
    };
    const result = await s.get();
    expect(result.status).toBe("unavailable");
    expect(result.lastGood).toBeNull();
  });

  it("forgets a Pakistani last good price after a week", async () => {
    clock.now = START;
    const a = pakistan("a");
    const s = service([a]);
    await s.get();
    clock.now = START + 8 * 24 * 3_600_000;
    a.next = () => {
      throw new ReadError("The Pakistani rate site could not be reached.");
    };
    expect((await s.get()).lastGood).toBeNull();
  });
});

describe("caching", () => {
  it("reuses an answer within its limit and reads again after it", async () => {
    clock.now = START;
    const a = pakistan("a");
    const s = service([a]);
    await s.get();
    clock.now = START + 899_000;
    await s.get();
    expect(a.calls).toBe(1);
    clock.now = START + 901_000;
    await s.get();
    expect(a.calls).toBe(2);
  });

  it("reuses a provider answer for no more than 60 seconds", async () => {
    clock.now = START;
    const b = international({ "24": 300_000 });
    const s = service([b]);
    await s.get();
    clock.now = START + 59_000;
    await s.get();
    expect(b.calls).toBe(1);
    clock.now = START + 61_000;
    await s.get();
    expect(b.calls).toBe(2);
  });

  it("makes one read when many callers ask at once", async () => {
    clock.now = START;
    const a = pakistan("a");
    const s = service([a]);
    await Promise.all([s.get(), s.get(), s.get()]);
    expect(a.calls).toBe(1);
  });

  it("leaves a source alone for a while after it fails, and for longer after it asks to slow down", async () => {
    clock.now = START;
    const a = failing("a", "pakistan-market");
    const b = failing("b", "international-estimate", new ReadError("Slow down.", true));
    const s = service([a, b]);
    await s.get();
    clock.now = START + 30_000;
    await s.get();
    expect([a.calls, b.calls]).toEqual([1, 1]);
    clock.now = START + 90_000;
    await s.get();
    expect([a.calls, b.calls]).toEqual([2, 1]);
    clock.now = START + 301_000;
    await s.get();
    expect(b.calls).toBe(2);
  });
});
