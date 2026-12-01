import { describe, expect, it } from "vitest";
import { calculateZakat } from "../zakat/calculate";
import { emptyDraft, type Draft, type GoldItemDraft } from "./draft";
import { createDraftStore, memoryStorage } from "./store";
import { confirmPrices, exampleDraft, NO_LATER_ITEMS } from "./test-helpers";
import { toEngineInput } from "./toEngineInput";
import { validateStep } from "./validate";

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

const gold = (id: number, karat: GoldItemDraft["karat"], tola: string): GoldItemDraft => ({
  id,
  name: "",
  karat,
  use: "stored",
  weight: { tola, masha: "", grams: "" },
});

describe("a full draft becomes engine input", () => {
  it("converts cash, a bank account and 10 tola of 22K gold", () => {
    expect(input(exampleDraft())).toMatchObject({
      zakatDate: { year: 1448, month: 6, day: 20 },
      wealthFellToZeroSinceYearStart: false,
      cashPaisas: 5_000_000,
      bankBalances: [{ label: "Savings", amountPaisas: 15_000_050 }],
      gold: [{ label: "Bangles", karat: 22, grams: 116.64, use: "worn" }],
      silverGrams: 0,
      businessStock: [],
      rates: {
        goldPerGramPaisas: { 22: 3_429_355 },
        silverPerGramPaisas: 38_580,
        kind: "market",
        source: "user",
        date: "2026-11-30",
      },
      bankDeductionPaisas: 0,
    });
  });

  it("gives the engine's report for that draft", () => {
    const result = report(exampleDraft());
    // 116.64 g at Rs 34,293.55, plus Rs 50,000 and Rs 1,50,000.50.
    expect(result.counted.map((line) => line.amountPaisas)).toEqual([
      5_000_000, 15_000_050, 399_999_967,
    ]);
    expect(result.netWealthPaisas).toBe(420_000_017);
    expect(result.nisab).toMatchObject({ metal: "silver", valuePaisas: 23_624_849 });
    expect(result.status).toBe("due");
    expect(result.zakatPaisas).toBe(10_500_001);
  });

  it("uses the gold nisab for gold alone", () => {
    const draft = exampleDraft({
      cash: "",
      bankAccounts: [],
      goldItems: [gold(2, 22, "5")],
      none: { cash: true, bank: true, silver: true, "business-stock": true, ...NO_LATER_ITEMS },
    });
    const result = report(draft);
    expect(result.nisab.metal).toBe("gold");
    expect(result.status).toBe("not-due");
    expect(input(draft).cashPaisas).toBe(0);
  });

  it("handles every asset, two karats and per gram buy-back prices", () => {
    const draft = exampleDraft({
      goldItems: [gold(2, 24, "1"), { ...gold(3, 18, ""), weight: { tola: "", masha: "6", grams: "2" } }],
      silver: { tola: "20", masha: "", grams: "" },
      stockItems: [{ id: 4, name: "Cloth", value: "75,000" }],
      none: { ...NO_LATER_ITEMS },
    });
    draft.prices = {
      ...draft.prices,
      unit: "per-gram",
      kind: "buy-back",
      gold: { 24: "35,000", 22: "ignored, not held", 21: "", 18: "25,000" },
      silver: "380.25",
    };
    const confirmed = confirmPrices(draft);

    expect(input(confirmed)).toMatchObject({
      gold: [{ karat: 24, grams: 11.664 }, { karat: 18, grams: 7.832 }],
      silverGrams: 233.28,
      businessStock: [{ label: "Cloth", marketValuePaisas: 7_500_000 }],
      rates: { goldPerGramPaisas: { 24: 3_500_000, 18: 2_500_000 }, kind: "buy-back" },
    });
    // Only the karats held get a price.
    expect(Object.keys(input(confirmed).rates.goldPerGramPaisas)).toEqual(["18", "24"]);
    expect(report(confirmed).counted.map((line) => line.category)).toEqual([
      "cash", "bank", "gold", "gold", "silver", "business-stock",
    ]);
  });

  it("passes the zero-wealth answer on, and the engine restarts the year", () => {
    const draft = exampleDraft({
      wealthFellToZero: true,
      newStartDate: { day: "1", month: "1", year: "1448" },
    });
    expect(report(draft).status).toBe("year-restarted");
  });
});

describe("what blocks the conversion", () => {
  it("reports every unanswered step of a new draft, never treating it as zero", () => {
    const steps = new Set(problems(emptyDraft()).map((p) => p.step));
    expect([...steps]).toEqual([
      "setup", "cash", "bank", "gold", "silver", "business-stock", "money-owed", "shares",
      "plots", "committee", "provident-fund", "debts", "bank-deduction", "prices",
    ]);
  });

  it("asks for the price of a held karat, naming it", () => {
    const draft = exampleDraft();
    draft.prices.gold[22] = "";
    draft.prices.gold[24] = "4,50,000";
    expect(problems(confirmPrices(draft))).toContainEqual({
      step: "prices",
      field: "price-22",
      message: "Price needed for 22K",
    });
  });

  it("asks to confirm again after a price changes", () => {
    const draft = exampleDraft();
    draft.prices.silver = "4,600";
    expect(problems(draft)).toMatchObject([{ step: "prices", field: "confirm" }]);
  });

  it("asks for a new price when a new karat is added", () => {
    const draft = exampleDraft();
    draft.goldItems.push(gold(9, 21, "1"));
    expect(problems(draft).map((p) => p.message)).toContain("Price needed for 21K");
  });

  it("asks for the new start date when wealth fell to zero", () => {
    expect(problems(exampleDraft({ wealthFellToZero: true })).map((p) => p.field)).toEqual([
      "new-day", "new-month", "new-year",
    ]);
  });

  it("applies the price limits", () => {
    const draft = exampleDraft();
    draft.prices.gold[22] = "400";
    expect(problems(confirmPrices(draft))[0]).toMatchObject({ field: "price-22" });
  });

  it("passes on the engine's limit for very large totals", () => {
    const bankAccounts = Array.from({ length: 10 }, (_, id) => ({
      id, name: "", balance: "9999999999999",
    }));
    expect(problems(exampleDraft({ bankAccounts }))[0].message).toContain("too large");
  });
});

describe("each wizard step", () => {
  const fields = (draft: Draft, step: Parameters<typeof validateStep>[1]) =>
    validateStep(draft, step).map((error) => error.field);

  it("needs an entry or I have none", () => {
    const draft = emptyDraft();
    expect(fields(draft, "cash")).toEqual(["cash"]);
    expect(fields(draft, "bank")).toEqual(["add"]);
    expect(fields(draft, "gold")).toEqual(["add"]);
    expect(fields(draft, "silver")).toEqual(["silver-weight"]);
    expect(fields(draft, "business-stock")).toEqual(["add"]);
    expect(fields(draft, "bank-deduction")).toEqual(["bank-deduction"]);
    draft.none.gold = true;
    expect(fields(draft, "gold")).toEqual([]);
  });

  it("checks each value", () => {
    const draft = {
      ...emptyDraft(),
      cash: "-1",
      bankAccounts: [{ id: 1, name: "", balance: "" }],
      goldItems: [{ ...gold(2, null, "") }],
      silver: { tola: "a", masha: "", grams: "" },
      stockItems: [{ id: 3, name: "", value: "1.234" }],
    };
    expect(fields(draft, "cash")).toEqual(["cash"]);
    expect(fields(draft, "bank")).toEqual(["bank-1-balance"]);
    expect(fields(draft, "gold")).toEqual(["gold-2-karat", "gold-2-weight"]);
    expect(fields(draft, "silver")).toEqual(["silver-tola"]);
    expect(fields(draft, "business-stock")).toEqual(["stock-3-value"]);
  });

  it("accepts a cash amount of zero", () => {
    expect(fields({ ...emptyDraft(), cash: "0" }, "cash")).toEqual([]);
  });

  it("checks the unit, date and prices", () => {
    expect(fields(emptyDraft(), "prices")).toEqual(["unit", "price-date", "price-silver"]);
  });
});

describe("the draft store", () => {
  it("has a draft only once something is entered", () => {
    const store = createDraftStore(memoryStorage());
    expect(store.hasDraft()).toBe(false);
    expect(store.get()).toBe(store.get());

    let calls = 0;
    const stop = store.subscribe(() => calls++);
    store.update((draft) => ({ ...draft, cash: "5" }));
    expect(store.hasDraft()).toBe(true);
    expect(store.get().cash).toBe("5");

    store.reset();
    expect(store.hasDraft()).toBe(false);
    expect(calls).toBe(2);
    stop();
  });
});
