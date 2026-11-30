import { describe, expect, it } from "vitest";
import { DEFAULT_OPTIONS } from "./calculate";
import { debts, report } from "./test-helpers";

describe("section 9, open points", () => {
  it("reports every open point on every result", () => {
    expect(report().openPoints.map((point) => point.id)).toEqual([
      "bank-deduction",
      "price-day",
      "long-term-debts",
      "deferred-mahr",
      "long-term-shares",
      "money-lent",
      "committee",
      "prize-bonds",
      "overall-review",
    ]);
    expect(report().openPoints.every((point) => point.applied.length > 0)).toBe(true);
  });

  it("takes the default option from the doc", () => {
    expect(DEFAULT_OPTIONS).toEqual({ longTermDebtMethod: "one-year" });
    expect(report().options).toEqual(DEFAULT_OPTIONS);
  });

  it("says when another setting was chosen", () => {
    const result = report({ options: { longTermDebtMethod: "full-outstanding" } });
    expect(result.options.longTermDebtMethod).toBe("full-outstanding");
    expect(result.openPoints.find((p) => p.id === "long-term-debts")?.applied).toContain(
      "full outstanding",
    );
  });

  it("flags the points that what was entered depends on", () => {
    const flagged = (result: ReturnType<typeof report>) =>
      result.openPoints.filter((p) => p.affectsThisResult).map((p) => p.id);

    expect(flagged(report())).toEqual(["price-day", "overall-review"]);
    expect(
      flagged(
        report({
          bankDeductionPaisas: 1,
          shares: [{ purpose: "long-term", marketValuePaisas: 1 }],
          moneyOwedToThem: [{ amountPaisas: 1, expectation: "strong" }],
          committees: [{ paidInPaisas: 1, receivedPaisas: 0 }],
          prizeBonds: [{ faceValuePaisas: 1 }],
          debts: debts({
            deferredMahrPaisas: 1,
            longTerm: [
              { outstandingPaisas: 1, instalmentPaisas: 1, instalmentsDueInComingYear: 1 },
            ],
          }),
        }),
      ),
    ).toHaveLength(9);
  });

  it("does not choose an answer on the bank deduction", () => {
    const point = report({ bankDeductionPaisas: 1 }).openPoints[0];
    expect(point.applied).toBe("Not decided. Both results are shown.");
  });
});
