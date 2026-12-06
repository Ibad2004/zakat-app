// The "Zakat so far" figure, and the silver price that is asked for only when needed.
import { describe, expect, it } from "vitest";
import { calculateZakat } from "../zakat/calculate";
import { emptyOrigins, type Draft } from "./draft";
import { roundUpToRupee } from "./format";
import { liveEstimate, LIVE_REASONS } from "./live";
import { silverPriceNeeded } from "./partial";
import { exampleDraft, NO_LATER_ITEMS } from "./test-helpers";
import { toEngineInput } from "./toEngineInput";
import { readPrices, validateStep } from "./validate";

const withPrices = (draft: Draft, changes: Partial<Draft["prices"]>): Draft => ({
  ...draft,
  prices: { ...draft.prices, ...changes },
});

const NOTHING_ELSE = { cash: true, bank: true, silver: true, "business-stock": true } as const;

/** 10 tola of 22K gold and nothing else. */
const goldOnly = (changes: Partial<Draft> = {}) =>
  exampleDraft({
    cash: "",
    bankAccounts: [],
    none: { ...NOTHING_ELSE, ...NO_LATER_ITEMS },
    owned: { gold: true },
    ...changes,
  });

/** What the result screen shows for the same entries. */
function resultFigure(draft: Draft): number | null {
  const converted = toEngineInput(draft);
  if (!converted.ok) throw new Error("The example is complete");
  const result = calculateZakat(converted.input);
  if (!result.ok || result.report.zakatPaisas === null) return null;
  return roundUpToRupee(result.report.zakatPaisas);
}

describe("the amount", () => {
  it("is the engine amount, rounded up to the next whole rupee like the result screen", () => {
    const draft = exampleDraft();
    const estimate = liveEstimate(draft);
    expect(estimate.kind).toBe("due");
    if (estimate.kind !== "due") return;
    // The bank balance has paise, so the exact amount is not a whole rupee.
    expect(estimate.exactPaisas % 100).not.toBe(0);
    expect(estimate.paisas % 100).toBe(0);
    expect(estimate.paisas).toBeGreaterThan(estimate.exactPaisas);
    expect(estimate.paisas).toBe(resultFigure(draft));
  });

  it("changes as the person types", () => {
    const small = liveEstimate(exampleDraft({ cash: "50,000" }));
    const large = liveEstimate(exampleDraft({ cash: "5,00,000" }));
    expect(small.kind === "due" && large.kind === "due" && large.paisas > small.paisas).toBe(true);
  });

  it("is not due, in the engine's words, when the entries are below the nisab", () => {
    const estimate = liveEstimate(
      exampleDraft({
        cash: "1,000",
        goldItems: [],
        bankAccounts: [],
        none: { gold: true, ...NOTHING_ELSE, ...NO_LATER_ITEMS },
      }),
    );
    expect(estimate).toEqual({
      kind: "below-nisab",
      message: "No zakat due. Your net wealth is below the nisab.",
      skipped: 0,
    });
  });

  it("counts what is entered so far, and says how many unfinished entries it left out", () => {
    const draft = exampleDraft({
      bankAccounts: [
        { id: 1, name: "Savings", balance: "1,50,000.50" },
        { id: 9, name: "New", balance: "" },
        { id: 10, name: "Typo", balance: "12x" },
      ],
      nextId: 11,
    });
    const estimate = liveEstimate(draft);
    expect(estimate.kind).toBe("due");
    expect(estimate.skipped).toBe(2);
    expect(estimate.kind === "due" && estimate.paisas).toBe(
      resultFigure({ ...draft, bankAccounts: [draft.bankAccounts[0]] }),
    );
  });

  it("works before the later forms are answered, which count as nothing", () => {
    const draft = exampleDraft({ none: { silver: true } });
    expect(liveEstimate(draft).kind).toBe("due");
  });
});

describe("not enough information", () => {
  it("says so, with the reason, when a gold price is missing", () => {
    const draft = exampleDraft();
    const estimate = liveEstimate(withPrices(draft, { gold: { ...draft.prices.gold, 22: "" } }));
    expect(estimate).toEqual({
      kind: "not-enough",
      reason: "Add the 22K gold price under Gold and silver prices.",
      skipped: 0,
      missing: true,
    });
  });

  it("says so, with the reason, when the silver price is missing and needed", () => {
    expect(liveEstimate(withPrices(exampleDraft(), { silver: "" }))).toMatchObject({
      kind: "not-enough",
      reason: LIVE_REASONS.silver,
      missing: true,
    });
  });

  it("says so before any price has been typed", () => {
    const draft = withPrices(exampleDraft(), {
      unit: null,
      date: "",
      gold: { 24: "", 22: "", 21: "", 18: "" },
      silver: "",
    });
    expect(liveEstimate(draft).kind).toBe("not-enough");
  });

  it("says so, and never says no zakat is due, when the year restarts", () => {
    const estimate = liveEstimate(exampleDraft({ wealthFellToZero: true }));
    // Not something missing, so it is not shown as an error.
    expect(estimate).toEqual({
      kind: "not-enough",
      reason: LIVE_REASONS.restarted,
      skipped: 0,
      missing: false,
    });
  });

  it("says so, and never says no zakat is due, when the engine cannot decide", () => {
    // Two karats of gold with a debt, where the answer depends on which karat price is used.
    const draft = goldOnly({
      goldItems: [
        { id: 1, name: "", karat: 24, use: "stored", weight: { tola: "", masha: "", grams: "50" } },
        { id: 2, name: "", karat: 18, use: "stored", weight: { tola: "", masha: "", grams: "50" } },
      ],
      dueDebts: [{ id: 3, name: "", amount: "1,00,000" }],
      none: { ...NOTHING_ELSE, ...NO_LATER_ITEMS, debts: undefined },
      owned: { gold: true, debts: true },
      prices: {
        unit: "per-gram",
        kind: "market",
        date: "2026-11-30",
        gold: { 24: "20,000", 22: "", 21: "", 18: "10,000" },
        silver: "",
        origins: emptyOrigins(),
        confirmed: null,
      },
      nextId: 4,
    });
    const converted = toEngineInput(draft);
    expect(converted.ok).toBe(true);
    const result = converted.ok ? calculateZakat(converted.input) : null;
    expect(result?.ok && result.report.status).toBe("undetermined");

    const estimate = liveEstimate(draft);
    expect(estimate.kind).toBe("not-enough");
    expect(estimate.kind === "not-enough" && estimate.reason).toMatch(/Ask a scholar/);
    expect(estimate.kind === "not-enough" && estimate.missing).toBe(false);
  });

  it("asks for the zakat date first", () => {
    const estimate = liveEstimate(
      exampleDraft({ zakatDate: { day: "", month: "", year: "", adjustment: 0 } }),
    );
    expect(estimate).toMatchObject({ kind: "not-enough", reason: LIVE_REASONS.date, missing: true });
  });
});

describe("the silver price", () => {
  it("is not needed when the wealth is gold alone", () => {
    expect(silverPriceNeeded(goldOnly())).toBe(false);
  });

  it.each([
    ["cash", { cash: "100" }],
    ["a bank balance", { bankAccounts: [{ id: 7, name: "", balance: "100" }], nextId: 8 }],
    ["silver", { silver: { tola: "1", masha: "", grams: "" } }],
    ["goods to sell", { stockItems: [{ id: 7, name: "", value: "100" }], nextId: 8 }],
  ] as const)("is needed once there is %s as well", (_, changes) => {
    expect(silverPriceNeeded(goldOnly(changes as Partial<Draft>))).toBe(true);
  });

  it("is not needed for something the rules do not count, such as money not expected back", () => {
    const draft = goldOnly({
      moneyOwed: [{ id: 7, name: "", amount: "5,000", expectation: "doubtful" }],
      nextId: 8,
    });
    expect(silverPriceNeeded(draft)).toBe(false);
  });

  it("is needed with nothing at all, because only gold alone uses the gold nisab", () => {
    expect(silverPriceNeeded(goldOnly({ goldItems: [] }))).toBe(true);
  });

  it("is not asked for when the wealth is gold alone", () => {
    const draft = goldOnly({ prices: { ...goldOnly().prices, silver: "" } });
    expect(readPrices(draft).ok).toBe(true);
  });

  it("is asked for, with a plain reason, when it is needed and missing", () => {
    const draft = withPrices(exampleDraft(), { silver: "" });
    const read = readPrices(draft);
    expect(read.ok).toBe(false);
    expect(!read.ok && read.errors).toEqual([
      { field: "price-silver", message: "Enter the silver price. It is needed for the nisab" },
    ]);
    expect(validateStep(draft, "prices").map((error) => error.field)).toEqual(["price-silver"]);
  });

  it("is used when it is typed anyway", () => {
    const read = readPrices(goldOnly());
    expect(read.ok && read.rates.silverPerGramPaisas).toBe(38_580);
  });

  it("gives the same gold-only answer with or without a silver price", () => {
    const withSilver = goldOnly();
    const without = goldOnly({ prices: { ...withSilver.prices, silver: "" } });
    expect(resultFigure(without)).toBe(resultFigure(withSilver));
    expect(resultFigure(without)).toBe(10_000_000);
  });

  it("still shows the live figure for gold alone with no silver price", () => {
    const draft = goldOnly({ prices: { ...goldOnly().prices, silver: "" } });
    expect(liveEstimate(draft)).toMatchObject({ kind: "due", paisas: 10_000_000 });
  });
});
