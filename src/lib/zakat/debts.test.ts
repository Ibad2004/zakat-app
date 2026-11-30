import { describe, expect, it } from "vitest";
import { debts, report, rupees, SILVER_NISAB_VALUE } from "./test-helpers";
import type { LongTermDebtMethod } from "./types";

const cash = rupees(10_000_000);
const houseLoan = {
  label: "House loan",
  outstandingPaisas: rupees(5_000_000),
  instalmentPaisas: rupees(100_000),
  instalmentsDueInComingYear: 12,
};

describe("Rule 5.1, debts due now", () => {
  it("subtracts them in full", () => {
    const result = report({
      cashPaisas: cash,
      debts: debts({
        shortTerm: [{ amountPaisas: rupees(30_000) }, { amountPaisas: rupees(20_000) }],
      }),
    });
    expect(result.totalDebtsSubtractedPaisas).toBe(rupees(50_000));
    expect(result.netWealthPaisas).toBe(cash - rupees(50_000));
    expect(result.debts.map((line) => line.ruleId)).toEqual(["5.1", "5.1"]);
  });

  it("can push wealth below the nisab", () => {
    const result = report({
      cashPaisas: SILVER_NISAB_VALUE,
      debts: debts({ shortTerm: [{ amountPaisas: 1 }] }),
    });
    expect(result.netWealthPaisas).toBe(SILVER_NISAB_VALUE - 1);
    expect(result.due).toBe(false);
    expect(result.zakatPaisas).toBe(0);
  });

  it("never gives negative zakat when debts exceed wealth", () => {
    const result = report({
      cashPaisas: 100,
      debts: debts({ shortTerm: [{ amountPaisas: rupees(1_000) }] }),
    });
    expect(result.netWealthPaisas).toBeLessThan(0);
    expect(result.zakatPaisas).toBe(0);
    expect(result.status).toBe("not-due");
  });
});

describe("Rule 5.2, long-term debts", () => {
  const subtracted = (
    loan: typeof houseLoan,
    longTermDebtMethod?: LongTermDebtMethod,
  ) =>
    report({
      cashPaisas: cash,
      debts: debts({ longTerm: [loan] }),
      options: longTermDebtMethod ? { longTermDebtMethod } : undefined,
    }).totalDebtsSubtractedPaisas;

  it("subtracts only one year of instalments by default", () => {
    expect(subtracted(houseLoan)).toBe(rupees(1_200_000));
  });

  it("never subtracts more than is still owed", () => {
    const nearlyPaid = { ...houseLoan, outstandingPaisas: rupees(250_000) };
    expect(subtracted(nearlyPaid)).toBe(rupees(250_000));
    expect(subtracted(nearlyPaid, "full-outstanding")).toBe(rupees(250_000));
    expect(
      subtracted({ ...nearlyPaid, outstandingPaisas: rupees(40_000) }, "next-instalment"),
    ).toBe(rupees(40_000));
  });

  it("offers the other views as explicit settings", () => {
    expect(subtracted(houseLoan, "next-instalment")).toBe(rupees(100_000));
    expect(subtracted(houseLoan, "full-outstanding")).toBe(rupees(5_000_000));
  });

  it("subtracts nothing under the one-year rule when no instalment is due this year", () => {
    expect(subtracted({ ...houseLoan, instalmentsDueInComingYear: 0 })).toBe(0);
  });

  it("shows what is owed next to what is subtracted", () => {
    const result = report({ cashPaisas: cash, debts: debts({ longTerm: [houseLoan] }) });
    expect(result.debts[0]).toMatchObject({
      ruleId: "5.2",
      owedPaisas: rupees(5_000_000),
      subtractedPaisas: rupees(1_200_000),
    });
  });
});

describe("Rule 5.3, committee received early", () => {
  const committee = { paidInPaisas: rupees(40_000), receivedPaisas: rupees(120_000) };

  it("subtracts the excess when it will be paid back within the year", () => {
    const result = report({
      cashPaisas: cash,
      committees: [{ ...committee, excessRepaidWithinComingYear: true }],
    });
    expect(result.totalDebtsSubtractedPaisas).toBe(rupees(80_000));
    expect(result.totalCountedPaisas).toBe(cash);
  });

  it("does not subtract it when it will not be, and still lists it", () => {
    const result = report({
      cashPaisas: cash,
      committees: [{ ...committee, excessRepaidWithinComingYear: false }],
    });
    expect(result.debts).toMatchObject([
      { ruleId: "5.3", owedPaisas: rupees(80_000), subtractedPaisas: 0 },
    ]);
  });

  it("requires an answer about repayment", () => {
    expect(() => report({ committees: [committee] })).toThrow("excessRepaidWithinComingYear");
  });
});

describe("Rule 5.4, deferred mahr", () => {
  it("is listed, not subtracted, and refers to a scholar", () => {
    const result = report({
      cashPaisas: cash,
      debts: debts({ deferredMahrPaisas: rupees(500_000) }),
    });
    expect(result.totalDebtsSubtractedPaisas).toBe(0);
    expect(result.netWealthPaisas).toBe(cash);
    expect(result.debts).toMatchObject([{ ruleId: "5.4", subtractedPaisas: 0 }]);
    expect(result.notes.find((note) => note.ruleId === "5.4")?.message).toContain("Ask a scholar");
  });
});
