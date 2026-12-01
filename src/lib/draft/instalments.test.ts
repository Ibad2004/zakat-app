// Instalment debts: how often they are paid sets the most that can fall in a
// year. The number is never changed for the person, and a debt saved before
// this was asked blocks Calculate until a frequency is chosen.
import { describe, expect, it } from "vitest";
import { calculateZakat } from "../zakat/calculate";
import { FREQUENCIES, type Draft, type Frequency } from "./draft";
import { exampleDraft, NO_LATER_ITEMS } from "./test-helpers";
import { toEngineInput } from "./toEngineInput";
import { capMessage, instalmentCap, validateStep } from "./validate";

const rupees = (amount: number) => amount * 100;

function withLoan(frequency: Frequency | null, count: string, instalment = "1,00,000"): Draft {
  const later: Draft["none"] = { ...NO_LATER_ITEMS };
  delete later.debts;
  return exampleDraft({
    cash: "20,00,000",
    bankAccounts: [],
    goldItems: [],
    none: { gold: true, bank: true, silver: true, "business-stock": true, ...later },
    loans: [{ id: 5, name: "House", outstanding: "50,00,000", instalment, frequency, count }],
    nextId: 6,
  });
}

const errors = (draft: Draft) => validateStep(draft, "debts");

describe("the cap for each frequency", () => {
  it.each([
    ["monthly", 12],
    ["quarterly", 4],
    ["half-yearly", 2],
    ["yearly", 1],
  ] as const)("%s allows %i a year", (frequency, cap) => {
    expect(instalmentCap(frequency)).toBe(cap);
    expect(FREQUENCIES[frequency].perYear).toBe(cap);
    expect(errors(withLoan(frequency, String(cap)))).toEqual([]);
    expect(errors(withLoan(frequency, "1"))).toEqual([]);
    expect(errors(withLoan(frequency, "0"))).toEqual([]);
  });

  it.each([
    ["monthly", "13"],
    ["quarterly", "5"],
    ["half-yearly", "3"],
    ["yearly", "2"],
  ] as const)("%s refuses %s with a clear message and does not change the number", (frequency, count) => {
    const draft = withLoan(frequency, count);
    expect(errors(draft)).toEqual([{ field: "loan-5-count", message: capMessage(frequency) }]);
    // The text typed is left as it is.
    expect(draft.loans[0].count).toBe(count);
    expect(toEngineInput(draft).ok).toBe(false);
  });

  it("says the cap in plain words", () => {
    expect(capMessage("monthly")).toBe(
      "Paid monthly, at most 12 instalments fall in one year. Enter 12 or fewer",
    );
    expect(capMessage("quarterly")).toContain("at most 4 instalments");
    expect(capMessage("half-yearly")).toContain("at most 2 instalments");
    expect(capMessage("yearly")).toBe(
      "Paid yearly, at most 1 instalment falls in one year. Enter 1 or fewer",
    );
  });

  it("does not hold the number to a cap until a frequency is chosen", () => {
    expect(errors(withLoan(null, "50")).map((e) => e.field)).toEqual(["loan-5-frequency"]);
  });

  it("still checks that the count is a whole number", () => {
    expect(errors(withLoan("monthly", "1.5"))[0].message).toBe("Enter a whole number");
  });
});

describe("the amount the engine subtracts", () => {
  const report = (draft: Draft) => {
    const input = toEngineInput(draft);
    if (!input.ok) throw new Error(JSON.stringify(input.problems));
    const result = calculateZakat(input.input);
    if (!result.ok) throw new Error("rejected");
    return result.report;
  };

  it.each([
    ["monthly", "12", 1_200_000],
    ["quarterly", "4", 400_000],
    ["half-yearly", "2", 200_000],
    ["yearly", "1", 100_000],
  ] as const)("%s at the cap subtracts %i of one instalment each", (frequency, count, subtracted) => {
    expect(report(withLoan(frequency, count)).debts[0].subtractedPaisas).toBe(rupees(subtracted));
  });

  it("is still never more than is owed", () => {
    const small = withLoan("monthly", "12", "1,00,000");
    small.loans[0].outstanding = "5,00,000";
    expect(report(small).debts[0]).toMatchObject({
      owedPaisas: rupees(500_000),
      subtractedPaisas: rupees(500_000),
    });
  });

  it("does not send the frequency to the engine", () => {
    const input = toEngineInput(withLoan("quarterly", "4"));
    expect(input.ok && input.input.debts.longTerm[0]).toEqual({
      label: "House",
      outstandingPaisas: rupees(5_000_000),
      instalmentPaisas: rupees(100_000),
      instalmentsDueInComingYear: 4,
    });
  });
});

describe("a saved debt with no frequency", () => {
  it("blocks the calculation and points at the debts step", () => {
    const result = toEngineInput(withLoan(null, "12"));
    expect(result.ok).toBe(false);
    expect(!result.ok && result.problems).toEqual([
      {
        step: "debts",
        field: "loan-5-frequency",
        message: "Choose how often the instalments are paid",
      },
    ]);
  });

  it("is allowed again once a frequency is chosen", () => {
    expect(toEngineInput(withLoan("monthly", "12")).ok).toBe(true);
  });
});
