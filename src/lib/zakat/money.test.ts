import { describe, expect, it } from "vitest";
import {
  gramsToMilligrams,
  isWholeMilligrams,
  metalValuePaisas,
  tolaToMilligrams,
  zakatOnPaisas,
} from "./money";
import { report, rupees } from "./test-helpers";

describe("rounding rule", () => {
  it("rounds a metal value to the nearest paisa, half up", () => {
    expect(metalValuePaisas(1, 499)).toBe(0);
    expect(metalValuePaisas(1, 500)).toBe(1);
    expect(metalValuePaisas(1, 501)).toBe(1);
    expect(metalValuePaisas(3, 500)).toBe(2);
  });

  it("stays exact when the product is larger than a safe integer", () => {
    expect(metalValuePaisas(1_000_000_001, 1_000_000_001)).toBe(1_000_000_002_000_000);
  });

  it("rounds zakat up to the next whole paisa", () => {
    expect(zakatOnPaisas(40)).toBe(1);
    expect(zakatOnPaisas(41)).toBe(2);
    expect(zakatOnPaisas(100)).toBe(3);
    expect(zakatOnPaisas(rupees(1_000_000))).toBe(rupees(25_000));
  });

  it("gives no zakat on zero or less", () => {
    expect(zakatOnPaisas(0)).toBe(0);
    expect(zakatOnPaisas(-500)).toBe(0);
  });

  it("has no floating-point drift when weights are added", () => {
    const gold = Array.from({ length: 10 }, () => ({
      karat: 24 as const,
      grams: 0.1,
      use: "stored" as const,
    }));

    expect(report({ gold }).counted[0].weight?.totalMilligrams).toBe(1000);
    expect(report({ gold }).totalCountedPaisas).toBe(rupees(30_000));
  });

  it("values each karat once, so splitting an item cannot change the result", () => {
    const rates = { ...report().ratesUsed, silverPerGramPaisas: 333 };
    rates.goldPerGramPaisas = { 24: 333 };
    const part = { karat: 24 as const, grams: 43.74, use: "stored" as const };

    const split = report({ rates, gold: [part, { ...part, use: "worn" }] });
    const whole = report({ rates, gold: [{ ...part, grams: 87.48 }] });

    expect(split.totalCountedPaisas).toBe(whole.totalCountedPaisas);
  });

  it("makes the lines add up to the totals", () => {
    const result = report({
      cashPaisas: 101,
      silverGrams: 1.001,
      gold: [{ karat: 22, grams: 1.003, use: "worn" }],
    });
    const lines = result.counted.reduce((total, line) => total + line.amountPaisas, 0);

    expect(lines).toBe(result.totalCountedPaisas);
    expect(Number.isInteger(result.zakatPaisas ?? 0)).toBe(true);
  });
});

describe("weights", () => {
  it("converts tola using the gram figures of Rule 1.3", () => {
    expect(tolaToMilligrams(7.5)).toBe(87_480);
    expect(tolaToMilligrams(52.5)).toBe(612_360);
    expect(tolaToMilligrams(5)).toBe(58_320);
  });

  it("works in whole milligrams", () => {
    expect(gramsToMilligrams(87.48)).toBe(87_480);
    expect(isWholeMilligrams(58.32)).toBe(true);
    expect(isWholeMilligrams(1.0005)).toBe(false);
    expect(isWholeMilligrams(0.1 + 0.2)).toBe(false);
  });
});
