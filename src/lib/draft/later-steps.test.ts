// The steps after business stock: what each one asks for, and that every answer
// reaches the engine as the rules say. Reports come from calculateZakat on full
// drafts. The base draft holds Rs 10,00,000 in cash and nothing else, so zakat
// on it alone is Rs 25,000.
import { describe, expect, it } from "vitest";
import { calculateZakat } from "../zakat/calculate";
import { MESSAGES } from "../zakat/schema";
import { emptyDraft, type Draft } from "./draft";
import { exampleDraft, NO_LATER_ITEMS } from "./test-helpers";
import { toEngineInput } from "./toEngineInput";
import { validateStep, type FieldError } from "./validate";

type Step = Parameters<typeof validateStep>[1];

const rupees = (amount: number) => amount * 100;

/** Cash only, with every later step answered "I have none". */
function base(changes: Partial<Draft> = {}, skipped: Step[] = []): Draft {
  const none: Draft["none"] = { gold: true, bank: true, silver: true, "business-stock": true };
  const later = { ...NO_LATER_ITEMS } as Draft["none"];
  for (const step of skipped) delete later[step as keyof typeof later];
  return exampleDraft({
    cash: "10,00,000",
    bankAccounts: [],
    goldItems: [],
    none: { ...none, ...later },
    ...changes,
  });
}

function input(draft: Draft) {
  const result = toEngineInput(draft);
  if (!result.ok) throw new Error(JSON.stringify(result.problems));
  return result.input;
}

function report(draft: Draft) {
  const result = calculateZakat(input(draft));
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.report;
}

function problems(draft: Draft) {
  const result = toEngineInput(draft);
  if (result.ok) throw new Error("Expected problems");
  return result.problems.map(({ step, field, message }) => ({ step, field, message }));
}

const errors = (draft: Draft, step: Step): FieldError[] => validateStep(draft, step);
const fields = (draft: Draft, step: Step) => errors(draft, step).map((error) => error.field);

describe("the base draft", () => {
  it("gives Rs 25,000 on Rs 10,00,000 of cash", () => {
    const result = report(base());
    expect(result.netWealthPaisas).toBe(rupees(1_000_000));
    expect(result.zakatPaisas).toBe(rupees(25_000));
  });
});

describe("money owed to you", () => {
  const owed = (expectation: "strong" | "doubtful" | null, amount = "2,00,000") =>
    base({ moneyOwed: [{ id: 5, name: "Brother", amount, expectation }], nextId: 6 }, ["money-owed"]);

  it("counts money expected back", () => {
    const result = report(owed("strong"));
    expect(input(owed("strong")).moneyOwedToThem).toEqual([
      { label: "Brother", amountPaisas: rupees(200_000), expectation: "strong" },
    ]);
    expect(result.counted.map((line) => line.label)).toContain("Brother");
    expect(result.zakatPaisas).toBe(rupees(30_000));
  });

  it("lists money not expected back as not counted", () => {
    const result = report(owed("doubtful"));
    expect(result.notCounted).toMatchObject([
      { label: "Brother", ruleId: "4", amountPaisas: rupees(200_000) },
    ]);
    expect(result.zakatPaisas).toBe(rupees(25_000));
  });

  it("needs an amount and an answer, or I have none", () => {
    expect(fields(base({}, ["money-owed"]), "money-owed")).toEqual(["add"]);
    expect(fields(owed(null, ""), "money-owed")).toEqual([
      "owed-5-amount",
      "owed-5-expectation",
    ]);
    expect(fields(base(), "money-owed")).toEqual([]);
  });
});

describe("shares", () => {
  const share = (changes: Partial<Draft["shares"][number]>) =>
    base(
      {
        shares: [
          {
            id: 5,
            name: "Bank shares",
            value: "4,00,000",
            purpose: "long-term",
            zakatablePart: "",
            ...changes,
          },
        ],
        nextId: 6,
      },
      ["shares"],
    );

  it("counts long-term shares at the full value when no zakatable part is entered", () => {
    const result = report(share({}));
    expect(result.counted.find((line) => line.label === "Bank shares")).toMatchObject({
      amountPaisas: rupees(400_000),
      valuation: expect.stringContaining("full market value"),
    });
    expect(result.zakatPaisas).toBe(rupees(35_000));
    expect(result.openPoints.find((p) => p.id === "long-term-shares")?.affectsThisResult).toBe(
      true,
    );
  });

  it("counts only the zakatable part when it is entered, and lists the rest", () => {
    const result = report(share({ zakatablePart: "1,00,000" }));
    expect(input(share({ zakatablePart: "1,00,000" })).shares[0].zakatablePartPaisas).toBe(
      rupees(100_000),
    );
    expect(result.counted.find((line) => line.label === "Bank shares")?.amountPaisas).toBe(
      rupees(100_000),
    );
    expect(result.notCounted).toMatchObject([
      { label: "Bank shares", amountPaisas: rupees(300_000) },
    ]);
  });

  it("counts shares bought to trade at market value, and ignores a part left from before", () => {
    const draft = share({ purpose: "trade", zakatablePart: "1,00,000" });
    expect(input(draft).shares[0]).not.toHaveProperty("zakatablePartPaisas");
    expect(report(draft).counted.find((line) => line.label === "Bank shares")?.amountPaisas).toBe(
      rupees(400_000),
    );
  });

  it("refuses a zakatable part above the market value, in the engine's words", () => {
    expect(errors(share({ zakatablePart: "5,00,000" }), "shares")).toEqual([
      { field: "share-5-part", message: MESSAGES.zakatablePart },
    ]);
    expect(fields(share({ zakatablePart: "x" }), "shares")).toEqual(["share-5-part"]);
  });

  it("needs a purpose and a value", () => {
    expect(fields(share({ purpose: null, value: "" }), "shares")).toEqual([
      "share-5-purpose",
      "share-5-value",
    ]);
  });

  it("counts prize bonds at face value", () => {
    const draft = base(
      { prizeBonds: [{ id: 5, name: "", value: "1,00,000" }], nextId: 6 },
      ["shares"],
    );
    expect(report(draft).counted.find((line) => line.category === "prize-bond")).toMatchObject({
      amountPaisas: rupees(100_000),
      valuation: "Face value",
    });
    expect(fields({ ...draft, prizeBonds: [{ id: 5, name: "", value: "-1" }] }, "shares")).toEqual(
      ["bond-5-value"],
    );
  });

  it("is answered by prize bonds alone, and empty without either", () => {
    expect(fields(base({}, ["shares"]), "shares")).toEqual(["add"]);
    const bondsOnly = base({ prizeBonds: [{ id: 5, name: "", value: "5" }], nextId: 6 }, ["shares"]);
    expect(fields(bondsOnly, "shares")).toEqual([]);
  });
});

describe("plots", () => {
  const plot = (intention: Draft["plots"][number]["intention"]) =>
    base(
      { plots: [{ id: 5, name: "DHA plot", value: "5,00,000", intention }], nextId: 6 },
      ["plots"],
    );

  it("counts a plot held with a firm intention to resell, at the value entered", () => {
    const result = report(plot("resell"));
    expect(input(plot("resell")).plots).toEqual([
      { label: "DHA plot", currentMarketValuePaisas: rupees(500_000), firmResaleIntention: true },
    ]);
    expect(result.counted.find((line) => line.label === "DHA plot")?.amountPaisas).toBe(
      rupees(500_000),
    );
    expect(result.zakatPaisas).toBe(rupees(37_500));
  });

  it.each(["live-in", "build", "rent-out", "keep", "unclear"] as const)(
    "does not count a plot to %s",
    (intention) => {
      const result = report(plot(intention));
      expect(input(plot(intention)).plots[0].firmResaleIntention).toBe(false);
      expect(result.counted.map((line) => line.label)).not.toContain("DHA plot");
      expect(result.notCounted).toMatchObject([{ label: "DHA plot", ruleId: "4" }]);
      expect(result.zakatPaisas).toBe(rupees(25_000));
    },
  );

  it("takes the plot out of the count when the intention changes to keeping it", () => {
    const before = report(plot("resell")).zakatPaisas;
    const after = report(plot("keep")).zakatPaisas;
    expect(before).toBe(rupees(37_500));
    expect(after).toBe(rupees(25_000));
  });

  it("needs a value and an intention", () => {
    expect(fields(base({ plots: [{ id: 5, name: "", value: "", intention: null }], nextId: 6 }, ["plots"]), "plots")).toEqual([
      "plot-5-value",
      "plot-5-intention",
    ]);
  });
});

describe("committee (BC)", () => {
  const committee = (
    paidIn: string,
    received: string,
    repaidWithinYear: boolean | null = null,
  ) =>
    base(
      { committees: [{ id: 5, name: "Office", paidIn, received, repaidWithinYear }], nextId: 6 },
      ["committee"],
    );

  it("counts what was paid in and not yet received: Rs 60,000", () => {
    const result = report(committee("60,000", "0"));
    expect(result.counted.find((line) => line.label === "Office")?.amountPaisas).toBe(
      rupees(60_000),
    );
    expect(result.zakatPaisas).toBe(rupees(26_500));
  });

  it("subtracts the difference when it will be repaid within the year: Rs 80,000", () => {
    const draft = committee("40,000", "1,20,000", true);
    expect(input(draft).committees[0]).toMatchObject({ excessRepaidWithinComingYear: true });
    const result = report(draft);
    expect(result.debts).toMatchObject([
      { ruleId: "5.3", owedPaisas: rupees(80_000), subtractedPaisas: rupees(80_000) },
    ]);
    expect(result.zakatPaisas).toBe(rupees(23_000));
  });

  it("does not subtract the difference when it will not be repaid within the year", () => {
    const result = report(committee("40,000", "1,20,000", false));
    expect(result.debts).toMatchObject([
      { owedPaisas: rupees(80_000), subtractedPaisas: 0 },
    ]);
    expect(result.zakatPaisas).toBe(rupees(25_000));
  });

  it("asks about repayment only when more was received than paid in", () => {
    expect(fields(committee("40,000", "1,20,000"), "committee")).toEqual(["bc-5-repaid"]);
    expect(errors(committee("40,000", "1,20,000"), "committee")[0].message).toBe(
      MESSAGES.committeeRepayment,
    );
    expect(fields(committee("40,000", "40,000"), "committee")).toEqual([]);
    // An answer left over from before the amounts changed is not sent.
    expect(input(committee("40,000", "40,000", true)).committees[0]).not.toHaveProperty(
      "excessRepaidWithinComingYear",
    );
  });

  it("explains a committee that was received but for less than was paid in", () => {
    const draft = committee("40,000", "10,000");
    const [error] = errors(draft, "committee");
    expect(error).toEqual({ field: "bc-5-received", message: MESSAGES.committeePartial });
    expect(error.message).toMatch(/^The rules do not cover a committee where some money was received/);
    expect(error.message).toContain("Ask a scholar");
    // The engine would reject it too, so it never gets that far.
    expect(problems(draft)).toEqual([
      { step: "committee", field: "bc-5-received", message: MESSAGES.committeePartial },
    ]);
  });

  it("needs both amounts", () => {
    expect(fields(committee("", ""), "committee")).toEqual(["bc-5-paid", "bc-5-received"]);
  });
});

describe("provident fund", () => {
  const fund = (
    contribution: "compulsory" | "voluntary" | null,
    received: boolean | null,
    amount = "3,00,000",
  ) =>
    base(
      {
        providentFunds: [{ id: 5, name: "GP fund", contribution, received, amount }],
        nextId: 6,
      },
      ["provident-fund"],
    );

  it("does not count a compulsory fund that has not been received", () => {
    const result = report(fund("compulsory", false));
    expect(result.notCounted).toMatchObject([
      { label: "GP fund", amountPaisas: rupees(300_000) },
    ]);
    expect(result.zakatPaisas).toBe(rupees(25_000));
  });

  it("counts a voluntary deduction", () => {
    const result = report(fund("voluntary", false));
    expect(result.counted.find((line) => line.label === "GP fund")?.amountPaisas).toBe(
      rupees(300_000),
    );
    expect(result.zakatPaisas).toBe(rupees(32_500));
  });

  it("counts a compulsory fund once received, for what is still held", () => {
    const result = report(fund("compulsory", true, "1,00,000"));
    expect(result.counted.find((line) => line.label === "GP fund")?.amountPaisas).toBe(
      rupees(100_000),
    );
  });

  it("needs each answer and an amount", () => {
    expect(fields(fund(null, null, ""), "provident-fund")).toEqual([
      "pf-5-contribution",
      "pf-5-received",
      "pf-5-amount",
    ]);
  });
});

describe("debts", () => {
  const debts = (changes: Partial<Draft>) => base({ nextId: 9, ...changes }, ["debts"]);
  const loan = (outstanding: string, instalment: string, count: string) =>
    debts({
      loans: [{ id: 5, name: "House", outstanding, instalment, frequency: "monthly", count }],
    });

  it("subtracts a debt due now in full", () => {
    const draft = debts({ dueDebts: [{ id: 5, name: "Rent", amount: "1,00,000" }] });
    expect(report(draft).debts).toMatchObject([
      { ruleId: "5.1", subtractedPaisas: rupees(100_000) },
    ]);
    expect(report(draft).zakatPaisas).toBe(rupees(22_500));
  });

  it("subtracts one year of instalments: Rs 12 lakh of a Rs 50 lakh loan", () => {
    const draft = loan("50,00,000", "1,00,000", "12");
    expect(input(draft).debts.longTerm).toEqual([
      {
        label: "House",
        outstandingPaisas: rupees(5_000_000),
        instalmentPaisas: rupees(100_000),
        instalmentsDueInComingYear: 12,
      },
    ]);
    const result = report({ ...draft, cash: "20,00,000" });
    expect(result.debts).toMatchObject([
      { ruleId: "5.2", owedPaisas: rupees(5_000_000), subtractedPaisas: rupees(1_200_000) },
    ]);
    expect(result.zakatPaisas).toBe(rupees(20_000));
  });

  it("never subtracts more than is still owed", () => {
    const draft = loan("5,00,000", "1,00,000", "12");
    expect(report(draft).debts).toMatchObject([
      { owedPaisas: rupees(500_000), subtractedPaisas: rupees(500_000) },
    ]);
    expect(report(draft).zakatPaisas).toBe(rupees(12_500));
  });

  it("uses the engine's default of one year, and offers no other method", () => {
    expect(input(loan("5,00,000", "1,00,000", "2")).options).toBeUndefined();
    expect(report(loan("5,00,000", "1,00,000", "2")).options.longTermDebtMethod).toBe("one-year");
  });

  it("lists deferred mahr and never subtracts it", () => {
    const draft = debts({ deferredMahr: "1,00,000" });
    const result = report(draft);
    expect(result.debts).toMatchObject([
      { ruleId: "5.4", owedPaisas: rupees(100_000), subtractedPaisas: 0 },
    ]);
    expect(result.zakatPaisas).toBe(rupees(25_000));
    expect(result.notes.some((note) => note.ruleId === "5.4")).toBe(true);
  });

  it("is answered by mahr alone, and empty mahr counts as none", () => {
    expect(fields(debts({}), "debts")).toEqual(["add"]);
    expect(fields(debts({ deferredMahr: "5" }), "debts")).toEqual([]);
    expect(input(debts({ dueDebts: [{ id: 5, name: "", amount: "5" }] })).debts.deferredMahrPaisas).toBe(0);
    expect(fields(debts({ deferredMahr: "abc" }), "debts")).toEqual(["mahr"]);
  });

  it("checks every value of a loan", () => {
    expect(fields(loan("", "", ""), "debts")).toEqual([
      "loan-5-outstanding",
      "loan-5-instalment",
      "loan-5-count",
    ]);
    expect(errors(loan("1", "1", "1.5"), "debts")[0].message).toBe(MESSAGES.wholeCount);
    expect(errors(loan("1", "1", "-2"), "debts")[0].message).toBe(MESSAGES.negative);
    expect(errors(loan("1", "1", "1001"), "debts")[0].message).toBe(MESSAGES.tooLarge);
    expect(fields(loan("1", "1", "0"), "debts")).toEqual([]);
  });

  it("reads Urdu digits in the count", () => {
    expect(input(loan("5,00,000", "10,000", "۱۲")).debts.longTerm[0].instalmentsDueInComingYear).toBe(12);
  });
});

describe("bank deduction", () => {
  const deducted = (text: string) => base({ bankDeduction: text }, ["bank-deduction"]);

  it("passes the amount to the engine and shows both results", () => {
    const result = report(deducted("10,000"));
    expect(input(deducted("10,000")).bankDeductionPaisas).toBe(rupees(10_000));
    expect(result.bankDeduction.ifCounted).toMatchObject({
      treatedAsPaidPaisas: rupees(10_000),
      remainingPaisas: rupees(15_000),
    });
    expect(result.bankDeduction.ifNotCounted).toMatchObject({
      treatedAsPaidPaisas: 0,
      remainingPaisas: rupees(25_000),
    });
    // The deduction does not change the zakat amount; the app does not decide.
    expect(result.zakatPaisas).toBe(rupees(25_000));
  });

  it("shows the deduction above the zakat amount", () => {
    const result = report(deducted("30,000"));
    expect(result.bankDeduction.ifCounted).toMatchObject({
      remainingPaisas: 0,
      excessPaisas: rupees(5_000),
    });
  });

  it("is zero after I have none, and needs a number otherwise", () => {
    expect(input(base()).bankDeductionPaisas).toBe(0);
    expect(fields(base({}, ["bank-deduction"]), "bank-deduction")).toEqual(["bank-deduction"]);
    expect(fields(deducted("-5"), "bank-deduction")).toEqual(["bank-deduction"]);
    expect(fields(deducted("0"), "bank-deduction")).toEqual([]);
  });
});

describe("answering", () => {
  it("reports each unanswered step on a new draft, never treating it as none", () => {
    const steps = new Set(problems(emptyDraft()).map((p) => p.step));
    for (const step of [
      "money-owed", "shares", "plots", "committee", "provident-fund", "debts", "bank-deduction",
    ]) {
      expect(steps.has(step as never)).toBe(true);
    }
  });

  it("passes on the engine's limit for very large totals", () => {
    const plots = Array.from({ length: 10 }, (_, i) => ({
      id: i + 10,
      name: "",
      value: "9999999999999",
      intention: "resell" as const,
    }));
    expect(problems(base({ plots, nextId: 30 }, ["plots"]))[0].message).toContain("too large");
  });
});
