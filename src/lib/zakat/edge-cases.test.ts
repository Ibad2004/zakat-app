// @vitest-environment node
// One test for each row of the edge-case table in section 8, named after the row.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MESSAGES } from "./schema";
import { debts, errorsFor, makeInput, report, rupees } from "./test-helpers";
import type { ZakatInput } from "./types";

const worn = (grams: number): ZakatInput["gold"] => [{ karat: 22, grams, use: "worn" }];
const FIVE_TOLA = 58.32;
const LAKH = 100_000;
const richCash = rupees(100 * LAKH);

const cases: Record<string, () => void> = {
  "Only 5 tola of gold, no cash at all": () => {
    const result = report({ gold: worn(FIVE_TOLA) });
    expect(result.nisab).toMatchObject({ metal: "gold", ruleId: "1.2" });
    expect(result.due).toBe(false);
    expect(result.zakatPaisas).toBe(0);
  },

  "5 tola of gold and Rs 1,000 cash": () => {
    const result = report({ gold: worn(FIVE_TOLA), cashPaisas: rupees(1_000) });
    expect(result.nisab).toMatchObject({ metal: "silver", ruleId: "1.1" });
    // 2.5% of Rs 1,603,800 + Rs 1,000
    expect(result.zakatPaisas).toBe(rupees(40_120));
  },

  "Wealth fell during the year but is above nisab on the zakat date": () => {
    // Only the holdings on the zakat date are entered; there is no history.
    const result = report({ cashPaisas: rupees(200_000) });
    expect(result.due).toBe(true);
    expect(result.zakatPaisas).toBe(rupees(5_000));
  },

  "Wealth fell to zero during the year": () => {
    const result = report({ cashPaisas: richCash, wealthFellToZeroSinceYearStart: true });
    expect(result.status).toBe("year-restarted");
    expect(result.zakatPaisas).toBeNull();
    expect(result.explanation).toMatchObject({ ruleId: "2.2" });
    expect(result.explanation.message).toContain("new start date");
  },

  "Salary received last week": () => {
    // The balance on the day already includes it; nothing is taken out for its age.
    const result = report({ bankBalances: [{ amountPaisas: rupees(300_000) }] });
    expect(result.totalCountedPaisas).toBe(rupees(300_000));
    expect(result.zakatPaisas).toBe(rupees(7_500));
  },

  "User wants to use the yearly average gold price": () => {
    const input = makeInput();
    const rates = { ...input.rates, yearlyAverageGoldPerGramPaisas: 1 };
    expect(errorsFor({ ...input, rates })[0].message).toBe(MESSAGES.unknownField);

    const note = report().notes.find((n) => n.ruleId === "2.4")?.message;
    expect(note).toContain("never a yearly average");
    expect(note).toContain("extra charity");
  },

  "Jeweller's buy-back rate is lower than the market rate": () => {
    const market = report({ gold: worn(100) });
    expect(market.ratesUsed.kind).toBe("market");

    const rates = makeInput().rates;
    const buyBack = report({
      gold: worn(100),
      rates: { ...rates, kind: "buy-back", goldPerGramPaisas: { 22: rupees(26_000) } },
    });
    expect(buyBack.ratesUsed.kind).toBe("buy-back");
    expect(buyBack.totalCountedPaisas).toBe(rupees(2_600_000));
    expect(buyBack.notes.find((n) => n.ruleId === "2.5")?.message).toContain(
      "market rate is the safer choice",
    );
  },

  "Jewellery with diamonds": () => {
    const result = report({
      gold: worn(20),
      otherItems: [{ kind: "precious-stones", valuePaisas: rupees(900_000) }],
    });
    expect(result.totalCountedPaisas).toBe(rupees(550_000));
    expect(result.notCounted).toMatchObject([{ ruleId: "4" }]);
    expect(result.notes.some((n) => n.message.includes("Stones"))).toBe(true);
  },

  "Wife's jewellery": () => {
    const husband = report({ cashPaisas: rupees(400_000) });
    const wife = report({ gold: worn(100) });
    expect(husband.counted.map((l) => l.category)).toEqual(["cash"]);
    expect(wife.counted.map((l) => l.category)).toEqual(["gold"]);
    expect(husband.zakatPaisas).toBe(rupees(10_000));
    expect(wife.zakatPaisas).toBe(rupees(68_750));
  },

  "Plot bought to build a house later": () => {
    const result = report({
      plots: [{ currentMarketValuePaisas: richCash, firmResaleIntention: false }],
    });
    expect(result.totalCountedPaisas).toBe(0);
    expect(result.notCounted).toMatchObject([{ category: "plot", ruleId: "4" }]);
  },

  "Plot bought to resell, intention later changed to keep it": () => {
    const plot = { currentMarketValuePaisas: richCash };
    expect(report({ plots: [{ ...plot, firmResaleIntention: true }] }).due).toBe(true);
    const changed = report({ plots: [{ ...plot, firmResaleIntention: false }] });
    expect(changed.counted).toEqual([]);
    expect(changed.due).toBe(false);
  },

  "House loan Rs 50 lakh, instalments Rs 1 lakh a month": () => {
    const result = report({
      cashPaisas: richCash,
      debts: debts({
        longTerm: [
          {
            outstandingPaisas: rupees(50 * LAKH),
            instalmentPaisas: rupees(LAKH),
            instalmentsDueInComingYear: 12,
          },
        ],
      }),
    });
    expect(result.totalDebtsSubtractedPaisas).toBe(rupees(12 * LAKH));
    expect(result.debts[0].ruleId).toBe("5.2");
  },

  "Committee: paid in Rs 60,000, not yet received": () => {
    const result = report({
      committees: [{ paidInPaisas: rupees(60_000), receivedPaisas: 0 }],
    });
    expect(result.counted).toMatchObject([{ ruleId: "3", amountPaisas: rupees(60_000) }]);
  },

  "Committee: received Rs 1,20,000, paid in Rs 40,000": () => {
    const result = report({
      cashPaisas: richCash,
      committees: [
        {
          paidInPaisas: rupees(40_000),
          receivedPaisas: rupees(1.2 * LAKH),
          excessRepaidWithinComingYear: true,
        },
      ],
    });
    expect(result.debts).toMatchObject([{ ruleId: "5.3", subtractedPaisas: rupees(80_000) }]);
    expect(result.counted.map((l) => l.category)).toEqual(["cash"]);
  },

  "Money lent to a brother, expected back": () => {
    const result = report({
      moneyOwedToThem: [
        { label: "Brother", amountPaisas: rupees(300_000), expectation: "strong" },
      ],
    });
    expect(result.counted).toMatchObject([{ ruleId: "3", amountPaisas: rupees(300_000) }]);
    expect(result.notes.some((n) => n.message.includes("when it is returned"))).toBe(true);
  },

  "Debts larger than assets": () => {
    const result = report({
      cashPaisas: rupees(100_000),
      debts: debts({ shortTerm: [{ amountPaisas: rupees(400_000) }] }),
    });
    expect(result.netWealthPaisas).toBe(-rupees(300_000));
    expect(result.due).toBe(false);
    expect(result.zakatPaisas).toBe(0);
    expect(result.explanation.ruleId).toBe("5");
  },

  "Bank already deducted zakat on 1st Ramadan": () => {
    const { bankDeduction } = report({
      cashPaisas: rupees(1_000_000),
      bankDeductionPaisas: rupees(12_000),
    });
    expect(bankDeduction.ruleId).toBe("6");
    expect(bankDeduction.ifCounted.remainingPaisas).toBe(rupees(13_000));
    expect(bankDeduction.ifNotCounted.remainingPaisas).toBe(rupees(25_000));
    expect(bankDeduction.note).toContain("Ask your scholar");
  },

  "Compulsory GP fund not yet received": () => {
    const result = report({
      providentFunds: [{ contribution: "compulsory", received: false, amountPaisas: richCash }],
    });
    expect(result.totalCountedPaisas).toBe(0);
    expect(result.notCounted).toMatchObject([{ ruleId: "4" }]);
  },

  "User follows Fiqh Jafaria or another school": () => {
    const result = report();
    expect(result.fiqh).toBe("hanafi");
    expect(result.notes.some((n) => n.message.includes("Hanafi rules only"))).toBe(true);
    expect(errorsFor({ ...makeInput(), fiqh: "jafaria" })[0].path).toBe("fiqh");
  },

  "Empty, negative or non-number input": () => {
    for (const cashPaisas of ["", -1, "abc", Number.NaN]) {
      expect(errorsFor({ ...makeInput(), cashPaisas })[0].message).toBeTruthy();
    }
  },

  // The engine's part of this row: it accepts a saved or own rate and reports it.
  // Fetching and saving rates belongs to the rates service.
  "Rates API down": () => {
    for (const source of ["last-saved", "user"] as const) {
      const rates = { ...makeInput().rates, source, date: "2026-11-28" };
      expect(report({ rates }).ratesUsed).toMatchObject({ source, date: "2026-11-28" });
    }
  },
};

describe("section 8, edge cases", () => {
  for (const [name, run] of Object.entries(cases)) {
    it(name, run);
  }

  it("has a test for every row of the table in the doc", () => {
    const doc = readFileSync("docs/zakat-rules.md", "utf8");
    const section = doc.split("## 8. Edge cases")[1].split("\n## ")[0];
    const rows = section
      .split("\n")
      .filter((line) => line.startsWith("|"))
      .slice(2)
      .map((line) => line.split("|")[1].trim());

    expect(Object.keys(cases)).toEqual(rows);
  });
});
