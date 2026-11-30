import { describe, expect, it } from "vitest";
import { GOLD_NISAB_MILLIGRAMS, SILVER_NISAB_MILLIGRAMS } from "./nisab";
import { debts, report, rupees, SILVER_NISAB_VALUE } from "./test-helpers";
import type { ZakatInput } from "./types";

const gold = (grams: number, karat: 24 | 22 | 21 | 18 = 24): ZakatInput["gold"][number] => ({
  karat,
  grams,
  use: "stored",
});
const owes = (amountPaisas: number) => debts({ shortTerm: [{ amountPaisas }] });

describe("Rule 1.3, weights", () => {
  it("uses 87.480 g of gold and 612.360 g of silver", () => {
    expect(GOLD_NISAB_MILLIGRAMS).toBe(87_480);
    expect(SILVER_NISAB_MILLIGRAMS).toBe(612_360);
  });
});

describe("silver nisab boundary", () => {
  it("is not due one paisa below", () => {
    const result = report({ cashPaisas: SILVER_NISAB_VALUE - 1 });
    expect(result.nisab.valuePaisas).toBe(SILVER_NISAB_VALUE);
    expect(result.status).toBe("not-due");
    expect(result.zakatPaisas).toBe(0);
  });

  it("is due exactly at the nisab", () => {
    const result = report({ cashPaisas: SILVER_NISAB_VALUE });
    expect(result.due).toBe(true);
    expect(result.zakatPaisas).toBe(459_270);
  });

  it("is due just above the nisab", () => {
    expect(report({ cashPaisas: SILVER_NISAB_VALUE + 1 }).due).toBe(true);
  });

  it("applies to silver alone, by weight of silver", () => {
    expect(report({ silverGrams: 612.359 }).due).toBe(false);
    const exact = report({ silverGrams: 612.36 });
    expect(exact.due).toBe(true);
    expect(exact.nisab).toMatchObject({ metal: "silver", ruleId: "1" });
  });
});

describe("gold nisab boundary", () => {
  it("is not due just below 87.48 g", () => {
    expect(report({ gold: [gold(87.479)] }).due).toBe(false);
  });

  it("is due exactly at and just above 87.48 g", () => {
    expect(report({ gold: [gold(87.48)] }).due).toBe(true);
    expect(report({ gold: [gold(87.481)] }).due).toBe(true);
  });

  it("compares weight for each karat and for a mix of karats without debts", () => {
    expect(report({ gold: [gold(87.48, 18)] }).due).toBe(true);
    const mixed = report({ gold: [gold(50, 24), gold(37.48, 18)] });
    expect(mixed.due).toBe(true);
    expect(mixed.nisab.comparedBy).toBe("weight");
    expect(mixed.nisab.valuePaisas).toBeNull();
  });
});

describe("gold only with debts", () => {
  // 100 g of 24K is Rs 3,000,000; 87.48 g of 24K is Rs 2,624,400.
  const toExactNisab = rupees(3_000_000 - 2_624_400);

  it("is due when net wealth is exactly the nisab value of the karat held", () => {
    const result = report({ gold: [gold(100)], debts: owes(toExactNisab) });
    expect(result.nisab).toMatchObject({ metal: "gold", comparedBy: "value" });
    expect(result.netWealthPaisas).toBe(result.nisab.valuePaisas);
    expect(result.due).toBe(true);
  });

  it("is not due one paisa below it", () => {
    expect(report({ gold: [gold(100)], debts: owes(toExactNisab + 1) }).due).toBe(false);
  });

  it("is not due for less than 87.48 g, whatever the debts", () => {
    expect(report({ gold: [gold(80, 24), gold(1, 18)], debts: owes(1) }).due).toBe(false);
  });

  const mixed = [gold(50, 24), gold(50, 18)]; // Rs 2,625,000

  it("leaves several karats undetermined when the karat price changes the answer", () => {
    const result = report({ gold: mixed, debts: owes(rupees(100_000)) });
    expect(result.status).toBe("undetermined");
    expect(result.due).toBeNull();
    expect(result.zakatPaisas).toBeNull();
    expect(result.explanation.message).toContain("Ask a scholar");
  });

  it("decides several karats when every karat price gives the same answer", () => {
    // 87.48 g costs Rs 1,968,300 at 18K and Rs 2,624,400 at 24K.
    expect(report({ gold: mixed, debts: owes(100) }).due).toBe(true);
    expect(report({ gold: mixed, debts: owes(rupees(700_000)) }).due).toBe(false);
  });
});

describe("Rules 1.1 and 1.2, which nisab applies", () => {
  const fiveTola = [gold(58.32)];

  it("uses the gold nisab for gold and nothing else", () => {
    const result = report({ gold: fiveTola });
    expect(result.nisab).toMatchObject({ metal: "gold", ruleId: "1.2" });
    expect(result.due).toBe(false);
  });

  it.each<[string, Partial<ZakatInput>]>([
    ["one paisa of cash", { cashPaisas: 1 }],
    ["a bank balance", { bankBalances: [{ amountPaisas: 100 }] }],
    ["silver", { silverGrams: 1 }],
    ["business stock", { businessStock: [{ marketValuePaisas: 100 }] }],
    ["money expected back", { moneyOwedToThem: [{ amountPaisas: 100, expectation: "strong" }] }],
    ["shares", { shares: [{ purpose: "trade", marketValuePaisas: 100 }] }],
    ["a prize bond", { prizeBonds: [{ faceValuePaisas: 100 }] }],
    ["a plot to resell", { plots: [{ currentMarketValuePaisas: 100, firmResaleIntention: true }] }],
    ["committee money paid in", { committees: [{ paidInPaisas: 100, receivedPaisas: 0 }] }],
  ])("uses the silver nisab for gold plus %s", (_name, extra) => {
    const result = report({ gold: fiveTola, ...extra });
    expect(result.nisab).toMatchObject({ metal: "silver", ruleId: "1.1" });
    expect(result.due).toBe(true);
  });

  it.each<[string, Partial<ZakatInput>]>([
    ["zero cash", { cashPaisas: 0, bankBalances: [{ amountPaisas: 0 }] }],
    ["money not expected back", { moneyOwedToThem: [{ amountPaisas: 100, expectation: "doubtful" }] }],
    ["a plot to live in", { plots: [{ currentMarketValuePaisas: 100, firmResaleIntention: false }] }],
    ["a car", { otherItems: [{ kind: "car", valuePaisas: 100 }] }],
  ])("keeps the gold nisab for gold plus %s", (_name, extra) => {
    expect(report({ gold: fiveTola, ...extra }).nisab.metal).toBe("gold");
  });
});

describe("Rule 1.4, the rate", () => {
  it("takes 2.5% of the whole net wealth, not only the part above the nisab", () => {
    const result = report({ cashPaisas: rupees(1_000_000) });
    expect(result.zakatPaisas).toBe(rupees(25_000));
    expect(result.zakatRuleId).toBe("1.4");
  });
});
