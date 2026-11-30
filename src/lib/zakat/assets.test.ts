import { describe, expect, it } from "vitest";
import { MESSAGES } from "./schema";
import { errorsFor, makeInput, report, rupees } from "./test-helpers";
import type { ExcludedItemKind } from "./types";

describe("section 3, what is counted", () => {
  it("counts cash and every bank account in full", () => {
    const result = report({
      cashPaisas: rupees(10_000),
      bankBalances: [
        { label: "Savings", amountPaisas: rupees(20_000) },
        { label: "Current", amountPaisas: rupees(30_000) },
      ],
    });
    expect(result.totalCountedPaisas).toBe(rupees(60_000));
    expect(result.counted.map((line) => line.ruleId)).toEqual(["3", "3", "3"]);
  });

  it("counts worn jewellery like stored gold", () => {
    const worn = report({ gold: [{ karat: 22, grams: 10, use: "worn" }] });
    const stored = report({ gold: [{ karat: 22, grams: 10, use: "stored" }] });

    expect(worn.totalCountedPaisas).toBe(rupees(275_000));
    expect(worn.totalCountedPaisas).toBe(stored.totalCountedPaisas);
    expect(worn.counted[0].weight).toEqual({
      totalMilligrams: 10_000,
      wornMilligrams: 10_000,
      storedMilligrams: 0,
    });
  });

  it("Rule 2.6: values each karat at its own price", () => {
    const result = report({
      gold: ([24, 22, 21, 18] as const).map((karat) => ({ karat, grams: 1, use: "worn" })),
    });
    expect(result.counted.map((line) => line.amountPaisas)).toEqual(
      [30_000, 27_500, 26_250, 22_500].map(rupees),
    );
  });

  it("Rule 2.6: asks for the karat's price instead of working one out", () => {
    const input = makeInput({ gold: [{ karat: 21, grams: 1, use: "worn" }] });
    input.rates.goldPerGramPaisas = { 24: rupees(30_000) };

    expect(errorsFor(input)).toEqual([
      { path: "rates.goldPerGramPaisas.21", message: MESSAGES.missingGoldRate },
    ]);
  });

  it("counts silver at the silver price", () => {
    expect(report({ silverGrams: 100 }).totalCountedPaisas).toBe(rupees(30_000));
  });

  it("counts business stock at market value", () => {
    const result = report({ businessStock: [{ marketValuePaisas: rupees(500_000) }] });
    expect(result.counted[0]).toMatchObject({
      category: "business-stock",
      ruleId: "3",
      amountPaisas: rupees(500_000),
    });
  });

  it("counts money expected back and lists money not expected back", () => {
    const result = report({
      moneyOwedToThem: [
        { label: "Friend", amountPaisas: rupees(10_000), expectation: "strong" },
        { label: "Old loan", amountPaisas: rupees(7_000), expectation: "doubtful" },
      ],
    });
    expect(result.totalCountedPaisas).toBe(rupees(10_000));
    expect(result.notCounted).toMatchObject([{ label: "Old loan", ruleId: "4" }]);
  });

  it("counts shares bought to trade at market value", () => {
    const result = report({ shares: [{ purpose: "trade", marketValuePaisas: rupees(80_000) }] });
    expect(result.totalCountedPaisas).toBe(rupees(80_000));
  });

  it("counts long-term shares in full when no zakatable part is entered", () => {
    const result = report({
      shares: [{ purpose: "long-term", marketValuePaisas: rupees(80_000) }],
    });
    expect(result.totalCountedPaisas).toBe(rupees(80_000));
  });

  it("counts only the zakatable part when entered, and shows the rest", () => {
    const result = report({
      shares: [
        {
          purpose: "long-term",
          marketValuePaisas: rupees(80_000),
          zakatablePartPaisas: rupees(30_000),
        },
      ],
    });
    expect(result.totalCountedPaisas).toBe(rupees(30_000));
    expect(result.notCounted[0].amountPaisas).toBe(rupees(50_000));
  });

  it("counts prize bonds at face value", () => {
    const result = report({ prizeBonds: [{ faceValuePaisas: rupees(1_500) }] });
    expect(result.counted[0]).toMatchObject({ valuation: "Face value", amountPaisas: 150_000 });
  });

  it("counts a plot only with a firm intention to resell", () => {
    const result = report({
      plots: [
        { label: "To sell", currentMarketValuePaisas: rupees(900_000), firmResaleIntention: true },
        { label: "To keep", currentMarketValuePaisas: rupees(800_000), firmResaleIntention: false },
      ],
    });
    expect(result.counted.map((line) => line.label)).toEqual(["To sell"]);
    expect(result.notCounted.map((line) => line.label)).toEqual(["To keep"]);
    expect(result.totalCountedPaisas).toBe(rupees(900_000));
  });

  it("has no place for a purchase price", () => {
    const plot = { currentMarketValuePaisas: 1, firmResaleIntention: true, purchasePricePaisas: 1 };
    expect(errorsFor(makeInput({ plots: [plot] }))).toEqual([
      { path: "plots.0.purchasePricePaisas", message: MESSAGES.unknownField },
    ]);
  });
});

describe("committee (BC)", () => {
  it("counts what is paid in and not yet received", () => {
    const result = report({
      committees: [{ paidInPaisas: rupees(60_000), receivedPaisas: 0 }],
    });
    expect(result.totalCountedPaisas).toBe(rupees(60_000));
    expect(result.debts).toEqual([]);
  });

  it("neither counts nor subtracts when received equals paid in", () => {
    const result = report({
      committees: [{ paidInPaisas: rupees(60_000), receivedPaisas: rupees(60_000) }],
    });
    expect(result.counted).toEqual([]);
    expect(result.debts).toEqual([]);
  });

  it("rejects the case the rules do not cover: some received, less than paid in", () => {
    const committees = [{ paidInPaisas: 100, receivedPaisas: 50 }];
    expect(errorsFor(makeInput({ committees }))).toEqual([
      { path: "committees.0.receivedPaisas", message: MESSAGES.committeePartial },
    ]);
  });
});

describe("provident fund", () => {
  it.each([
    ["compulsory", false, 0],
    ["compulsory", true, 500],
    ["voluntary", false, 500],
    ["voluntary", true, 500],
  ] as const)("%s, received %s: counts %i", (contribution, received, counted) => {
    const result = report({
      providentFunds: [{ contribution, received, amountPaisas: 500 }],
    });
    expect(result.totalCountedPaisas).toBe(counted);
    expect([...result.counted, ...result.notCounted][0].ruleId).toBe("4");
  });
});

describe("section 4, what is not counted", () => {
  const personal: ExcludedItemKind[] = [
    "home",
    "car",
    "clothes",
    "furniture",
    "utensils",
    "appliances",
    "personal-electronics",
    "precious-stones",
    "platinum",
  ];

  it.each(personal)("does not count %s, however expensive", (kind) => {
    const result = report({ otherItems: [{ kind, valuePaisas: rupees(10_000_000) }] });
    expect(result.totalCountedPaisas).toBe(0);
    expect(result.notCounted).toMatchObject([{ ruleId: "4", amountPaisas: rupees(10_000_000) }]);
    expect(result.due).toBe(false);
  });

  it("lists an item with no value", () => {
    expect(report({ otherItems: [{ kind: "home" }] }).notCounted[0].amountPaisas).toBeNull();
  });

  it.each(["precious-stones", "platinum"] as const)("counts %s bought to trade", (kind) => {
    const result = report({ otherItems: [{ kind, valuePaisas: 900, boughtToTrade: true }] });
    expect(result.totalCountedPaisas).toBe(900);
  });

  it("does not let a personal-use item be marked as bought to trade", () => {
    const otherItems = [{ kind: "car" as const, valuePaisas: 1, boughtToTrade: true }];
    expect(errorsFor(makeInput({ otherItems }))[0].message).toBe(MESSAGES.boughtToTrade);
  });

  it("does not count stones set in jewellery: only the metal weight is accepted", () => {
    const plain = report({ gold: [{ karat: 22, grams: 10, use: "worn" }] });
    const withStones = report({
      gold: [{ karat: 22, grams: 10, use: "worn" }],
      otherItems: [{ kind: "precious-stones", valuePaisas: rupees(500_000) }],
    });
    expect(withStones.totalCountedPaisas).toBe(plain.totalCountedPaisas);

    const item = { karat: 22 as const, grams: 10, use: "worn" as const, stoneGrams: 2 };
    expect(errorsFor(makeInput({ gold: [item] }))[0].path).toBe("gold.0.stoneGrams");
  });
});
