import { describe, expect, it } from "vitest";
import { report, rupees } from "./test-helpers";

const cash = rupees(1_000_000); // zakat Rs 25,000

describe("section 6, bank deduction shown both ways", () => {
  it("returns two different results and hides neither", () => {
    const { bankDeduction, zakatPaisas } = report({
      cashPaisas: cash,
      bankDeductionPaisas: rupees(10_000),
    });
    expect(zakatPaisas).toBe(rupees(25_000));
    expect(bankDeduction.ifCounted).toEqual({
      treatedAsPaidPaisas: rupees(10_000),
      remainingPaisas: rupees(15_000),
      excessPaisas: 0,
    });
    expect(bankDeduction.ifNotCounted).toEqual({
      treatedAsPaidPaisas: 0,
      remainingPaisas: rupees(25_000),
      excessPaisas: 0,
    });
    expect(bankDeduction.note).toContain("Scholars differ");
    expect(bankDeduction.note).toContain("Ask your scholar");
  });

  it("does not change the zakat amount or the net wealth", () => {
    const without = report({ cashPaisas: cash });
    const withDeduction = report({ cashPaisas: cash, bankDeductionPaisas: rupees(10_000) });
    expect(withDeduction.zakatPaisas).toBe(without.zakatPaisas);
    expect(withDeduction.netWealthPaisas).toBe(without.netWealthPaisas);
  });

  it("never gives a negative remainder when more was deducted", () => {
    const { bankDeduction } = report({ cashPaisas: cash, bankDeductionPaisas: rupees(30_000) });
    expect(bankDeduction.ifCounted.remainingPaisas).toBe(0);
    expect(bankDeduction.ifCounted.excessPaisas).toBe(rupees(5_000));
    expect(bankDeduction.ifNotCounted.remainingPaisas).toBe(rupees(25_000));
  });

  it("returns both results when nothing was deducted", () => {
    const { bankDeduction } = report({ cashPaisas: cash });
    expect(bankDeduction.ifCounted).toEqual(bankDeduction.ifNotCounted);
  });

  it("leaves both remainders empty when the amount is not decided", () => {
    const { bankDeduction } = report({
      cashPaisas: cash,
      wealthFellToZeroSinceYearStart: true,
      bankDeductionPaisas: 100,
    });
    expect(bankDeduction.ifCounted.remainingPaisas).toBeNull();
    expect(bankDeduction.ifNotCounted.remainingPaisas).toBeNull();
  });

  it("never uses the government figure as the nisab", () => {
    // Above the silver nisab here, but below the 2026 government figure of Rs 503,529.
    const result = report({ cashPaisas: rupees(200_000) });
    expect(result.due).toBe(true);
    expect(result.nisab.valuePaisas).not.toBe(rupees(503_529));
  });
});
