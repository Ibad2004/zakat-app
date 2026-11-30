import { describe, expect, it } from "vitest";
import { calculateZakat } from "../zakat/calculate";
import { makeInput } from "../zakat/test-helpers";
import type { Karat } from "../zakat/types";
import { buildRates, karatsHeld } from "./build";
import { KARATS, PER_GRAM_LIMITS_PAISAS, RATE_MESSAGES } from "./schema";

// Round made-up prices in paisas per gram, not market rates.
const typed = (changes: Record<string, unknown> = {}) => ({
  unit: "per-gram",
  kind: "market",
  date: "2026-11-30",
  goldPaisas: { 24: 3_000_000, 22: 2_750_000, 21: 2_625_000, 18: 2_250_000 },
  silverPaisas: 30_000,
  ...changes,
});

function built(raw: unknown, held: Karat[] = []) {
  const result = buildRates(raw, held);
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.rates;
}

function errors(raw: unknown, held: Karat[] = []) {
  const result = buildRates(raw, held);
  if (result.ok) throw new Error("Expected the rates to be rejected");
  return result.errors;
}

describe("building the engine's rates", () => {
  it.each(["market", "buy-back"] as const)("builds %s rates typed by the user", (kind) => {
    expect(built(typed({ kind }), [24, 22])).toEqual({
      goldPerGramPaisas: { 24: 3_000_000, 22: 2_750_000, 21: 2_625_000, 18: 2_250_000 },
      silverPerGramPaisas: 30_000,
      kind,
      source: "user",
      date: "2026-11-30",
    });
  });

  it("uses the market rate when no kind is given", () => {
    expect(built(typed({ kind: undefined })).kind).toBe("market");
  });

  it("converts per tola prices to per gram", () => {
    const rates = built(
      typed({ unit: "per-tola", goldPaisas: { 22: 32_076_000 }, silverPaisas: 349_920 }),
      [22],
    );
    expect(rates.goldPerGramPaisas).toEqual({ 22: 2_750_000 });
    expect(rates.silverPerGramPaisas).toBe(30_000);
  });

  it("is accepted by the zakat engine", () => {
    const rates = built(typed({ kind: "buy-back", goldPaisas: { 22: 2_750_000 } }), [22]);
    const result = calculateZakat(
      makeInput({ rates, gold: [{ karat: 22, grams: 100, use: "worn" }] }),
    );

    expect(result.ok && result.report.totalCountedPaisas).toBe(275_000_000);
    expect(result.ok && result.report.ratesUsed).toEqual(rates);
  });

  it("needs no gold price when no gold is held", () => {
    expect(built(typed({ goldPaisas: {} })).goldPerGramPaisas).toEqual({});
  });
});

describe("a missing karat price", () => {
  it("names the karat that needs a price", () => {
    expect(errors(typed({ goldPaisas: { 24: 3_000_000 } }), [22])).toEqual([
      { path: "goldPaisas.22", message: "Price needed for 22K" },
    ]);
  });

  it("names every karat that needs one", () => {
    expect(errors(typed({ goldPaisas: {} }), [18, 24]).map((e) => e.message)).toEqual([
      "Price needed for 24K",
      "Price needed for 18K",
    ]);
  });

  it("finds the karats held from the weights", () => {
    expect(
      karatsHeld([
        { karat: 18, grams: 2 },
        { karat: 22, grams: 0 },
        { karat: 24, grams: 1 },
        { karat: 18, grams: 3 },
      ]),
    ).toEqual([24, 18]);
  });
});

describe("no karat price is derived from another", () => {
  it.each(KARATS)("gives only %iK when only that price is typed", (karat) => {
    const rates = built(typed({ goldPaisas: { [karat]: 2_000_000 } }), [karat]);
    expect(rates.goldPerGramPaisas).toEqual({ [karat]: 2_000_000 });
  });

  it.each(KARATS)("asks for every other karat when only %iK is typed", (typedKarat) => {
    const others = KARATS.filter((karat) => karat !== typedKarat);
    const result = errors(typed({ goldPaisas: { [typedKarat]: 2_000_000 } }), [...others]);
    expect(result.map((e) => e.message)).toEqual(others.map((k) => `Price needed for ${k}K`));
  });

  it("keeps typed prices that are in no karat proportion", () => {
    const goldPaisas = { 24: 1_000_000, 22: 2_000_001, 21: 150_003, 18: 3_000_007 };
    expect(built(typed({ goldPaisas }), [...KARATS]).goldPerGramPaisas).toEqual(goldPaisas);
  });

  it("changes no other karat when one price changes", () => {
    const before = built(typed()).goldPerGramPaisas;
    const after = built(
      typed({ goldPaisas: { ...typed().goldPaisas, 24: 9_000_000 } }),
    ).goldPerGramPaisas;
    expect(after).toEqual({ ...before, 24: 9_000_000 });
  });
});

describe("validation", () => {
  const badPrices: [string, unknown, string][] = [
    ["zero", 0, RATE_MESSAGES.zero],
    ["negative", -100, RATE_MESSAGES.negative],
    ["not a number", Number.NaN, RATE_MESSAGES.number],
    ["infinite", Number.POSITIVE_INFINITY, RATE_MESSAGES.number],
    ["minus infinity", Number.NEGATIVE_INFINITY, RATE_MESSAGES.number],
    ["empty text", "", RATE_MESSAGES.number],
    ["text", "30000", RATE_MESSAGES.number],
    ["null", null, RATE_MESSAGES.number],
    ["part of a paisa", 3_000_000.5, RATE_MESSAGES.wholePaisas],
    ["far too low", 100, RATE_MESSAGES.tooLow],
    ["far too high", 5_000_000_000, RATE_MESSAGES.tooHigh],
    ["enormous", 1e300, RATE_MESSAGES.tooHigh],
  ];

  it.each(badPrices)("rejects a gold price that is %s", (_name, value, message) => {
    expect(errors(typed({ goldPaisas: { 22: value } }))).toEqual([
      { path: "goldPaisas.22", message },
    ]);
  });

  it.each(badPrices)("rejects a silver price that is %s", (_name, value, message) => {
    // Rs 5,00,00,000 per gram is too high for silver too, and Re 1 too low.
    expect(errors(typed({ silverPaisas: value }))).toEqual([{ path: "silverPaisas", message }]);
  });

  it("requires a silver price", () => {
    expect(errors(typed({ silverPaisas: undefined }))[0].path).toBe("silverPaisas");
  });

  it.each(["gold", "silver"] as const)("accepts %s exactly at both limits", (metal) => {
    for (const limit of [PER_GRAM_LIMITS_PAISAS[metal].min, PER_GRAM_LIMITS_PAISAS[metal].max]) {
      const changes = metal === "gold" ? { goldPaisas: { 24: limit } } : { silverPaisas: limit };
      expect(buildRates(typed(changes), []).ok).toBe(true);
    }
  });

  it("applies the limits to the per gram price", () => {
    // Rs 10,00,000 is within the gold limit per tola, and Rs 5,000 is below it.
    const perTola = (price: number) =>
      typed({ unit: "per-tola", goldPaisas: { 24: price }, silverPaisas: 400_000 });
    expect(buildRates(perTola(100_000_000), []).ok).toBe(true);
    expect(errors(perTola(500_000))[0].message).toBe(RATE_MESSAGES.tooLow);
  });

  it.each<[string, unknown, string, string]>([
    ["unit", "per-ounce", "unit", RATE_MESSAGES.unit],
    ["unit", undefined, "unit", RATE_MESSAGES.unit],
    ["kind", "own", "kind", RATE_MESSAGES.kind],
    ["date", "", "date", RATE_MESSAGES.date],
    ["date", "30-11-2026", "date", RATE_MESSAGES.date],
    ["date", "2026-02-30", "date", RATE_MESSAGES.date],
    ["date", undefined, "date", RATE_MESSAGES.date],
  ])("rejects the %s %s", (field, value, path, message) => {
    expect(errors(typed({ [field]: value }))).toEqual([{ path, message }]);
  });

  it("rejects unknown fields and karats", () => {
    expect(errors(typed({ yearlyAveragePaisas: 1 }))).toEqual([
      { path: "yearlyAveragePaisas", message: RATE_MESSAGES.unknownField },
    ]);
    expect(errors(typed({ goldPaisas: { 20: 2_000_000 } }))).toEqual([
      { path: "goldPaisas.20", message: RATE_MESSAGES.unknownField },
    ]);
  });

  it.each([undefined, null, "", 5])("rejects empty input: %s", (raw) => {
    expect(buildRates(raw, []).ok).toBe(false);
  });
});
