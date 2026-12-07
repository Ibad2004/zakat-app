// Which forms appear, and how skipping and unticking work.
import { describe, expect, it } from "vitest";
import { calculateZakat } from "../zakat/calculate";
import { emptyDraft, type AssetStepId, type Draft } from "./draft";
import {
  clearStepData,
  COMMON_TILES,
  flowSteps,
  notAsked,
  RARE_TILES,
  tileLabel,
  TILE_ORDER,
  numberedFlow,
  saidNone,
  setTile,
  TILE_GROUPS,
  TILES,
} from "./flow";
import { hasEntries } from "./items";
import { continueHref, hasEnteredAnything } from "./progress";
import { confirmPrices, exampleDraft } from "./test-helpers";
import { listProblems, toEngineInput } from "./toEngineInput";
import { validateStep } from "./validate";

const ids = (draft: Draft, current?: Parameters<typeof flowSteps>[1]) =>
  flowSteps(draft, current).map((step) => step.id);

/** A draft with only cash ticked and answered, and the prices confirmed. */
const cashOnly = () =>
  exampleDraft({
    cash: "5,00,000",
    bankAccounts: [],
    goldItems: [],
    none: {},
    owned: { cash: true },
  });

describe("the tiles", () => {
  it("are the twelve forms, in four groups, with the names from the design", () => {
    expect(TILE_GROUPS.map((group) => [group.title, group.tiles.map((t) => t.label)])).toEqual([
      ["Money", ["Cash", "Bank", "Gold", "Silver"]],
      ["Investments", ["Business goods", "Shares", "Plots", "Committee (BC)"]],
      ["Owed to you", ["Money owed to you", "Provident fund"]],
      ["What you owe", ["Debts", "Bank took zakat"]],
    ]);
    expect(new Set(TILES.map((tile) => tile.id)).size).toBe(12);
  });

  it("puts the common tiles first and the rarer situations last", () => {
    expect(COMMON_TILES.map(tileLabel)).toEqual([
      "Cash",
      "Bank",
      "Gold",
      "Silver",
      "Business goods",
      "Shares",
      "Plots",
      "Money owed to you",
      "Debts",
    ]);
    expect(RARE_TILES.map(tileLabel)).toEqual(["Committee (BC)", "Provident fund", "Bank took zakat"]);
    expect(new Set(TILE_ORDER)).toEqual(new Set(TILES.map((tile) => tile.id)));
  });
});

describe("only the ticked forms appear", () => {
  it("shows every form, then prices, until the person has chosen", () => {
    expect(emptyDraft().owned).toBeNull();
    expect(ids(emptyDraft())).toHaveLength(13);
    expect(ids(emptyDraft()).at(-1)).toBe("prices");
  });

  it("shows the ticked forms in the usual order, then prices", () => {
    const draft = { ...emptyDraft(), owned: { debts: true, cash: true, gold: true } } as Draft;
    expect(ids(draft)).toEqual(["cash", "gold", "debts", "prices"]);
  });

  it("numbers only the ticked forms, and gives prices no number", () => {
    const draft = { ...emptyDraft(), owned: { silver: true, plots: true } } as Draft;
    expect(numberedFlow(draft).map((step) => step.id)).toEqual(["silver", "plots"]);
    expect(numberedFlow(draft, "prices")).toHaveLength(2);
  });

  it("keeps a form that is opened by its address, so it can still go back and forward", () => {
    const draft = { ...emptyDraft(), owned: { cash: true } } as Draft;
    expect(ids(draft, "gold")).toEqual(["cash", "gold", "prices"]);
  });

  it("asks nothing about a form that is not ticked", () => {
    const draft = cashOnly();
    const steps = listProblems(draft).map((problem) => problem.step);
    expect(steps).toEqual([]);
    expect(validateStep(draft, "bank")).toEqual([]);
    expect(saidNone(draft, "bank")).toBe(true);
  });

  it("still asks about a ticked form that has not been answered", () => {
    const draft = { ...cashOnly(), cash: "", owned: { cash: true, bank: true } } as Draft;
    const problems = listProblems(draft);
    expect(new Set(problems.map((problem) => problem.step))).toEqual(new Set(["cash", "bank"]));
  });

  it("calculates from the ticked forms alone", () => {
    const converted = toEngineInput(cashOnly());
    expect(converted.ok).toBe(true);
    if (!converted.ok) return;
    expect(converted.input.cashPaisas).toBe(50_000_000);
    expect(converted.input.bankBalances).toEqual([]);
    expect(converted.input.gold).toEqual([]);
    const result = calculateZakat(converted.input);
    expect(result.ok && result.report.zakatPaisas).toBe(1_250_000);
  });

  it("sends a person who has not ticked anything to the tiles, not the first form", () => {
    const date = { day: "20", month: "6", year: "1448", adjustment: 0 } as const;
    const draft = { ...emptyDraft(), zakatDate: date, wealthFellToZero: false } as Draft;
    expect(continueHref(draft)).toBe("/calculate#what-you-own");
    expect(continueHref({ ...draft, owned: { gold: true } })).toBe("/calculate#form-gold");
  });

  it("counts a ticked tile as something entered", () => {
    expect(hasEnteredAnything({ ...emptyDraft(), owned: { cash: true } })).toBe(true);
  });
});

describe("skipping", () => {
  it("counts a skipped form as nothing entered, with no amount", () => {
    const draft = exampleDraft({
      cash: "",
      none: { cash: true, silver: true, "business-stock": true },
      owned: { cash: true, bank: true, gold: true },
    });
    expect(validateStep(draft, "cash")).toEqual([]);
    const converted = toEngineInput(draft);
    expect(converted.ok && converted.input.cashPaisas).toBe(0);
  });

  it("empties a form and takes the skip mark off it", () => {
    const draft = exampleDraft({ none: { cash: true } });
    const cleared = clearStepData(draft, "cash");
    expect(cleared.cash).toBe("");
    expect(cleared.none.cash).toBeUndefined();
    expect(hasEntries(cleared, "cash")).toBe(false);
  });

  it.each([
    ["bank", "bankAccounts"],
    ["gold", "goldItems"],
  ] as const)("empties the %s form", (step, key) => {
    const cleared = clearStepData(exampleDraft(), step);
    expect(cleared[key]).toEqual([]);
    // Nothing else changes.
    expect(cleared.cash).toBe("50,000");
  });

  it("empties both lists of the shares form and every list of the debts form", () => {
    const draft = exampleDraft({
      shares: [{ id: 5, name: "", value: "100", purpose: "trade", zakatablePart: "" }],
      prizeBonds: [{ id: 6, name: "", value: "100" }],
      dueDebts: [{ id: 7, name: "", amount: "100" }],
      loans: [
        { id: 8, name: "", outstanding: "1", instalment: "1", frequency: "monthly", count: "1" },
      ],
      deferredMahr: "5",
      bankDeduction: "10",
      balancesBeforeDeduction: true,
      nextId: 9,
    });
    const shares = clearStepData(draft, "shares");
    expect([shares.shares, shares.prizeBonds]).toEqual([[], []]);
    const debts = clearStepData(draft, "debts");
    expect([debts.dueDebts, debts.loans, debts.deferredMahr]).toEqual([[], [], ""]);
    const bank = clearStepData(draft, "bank-deduction");
    expect([bank.bankDeduction, bank.balancesBeforeDeduction]).toEqual(["", null]);
  });
});

describe("ticking", () => {
  it("adds and removes a tile without touching the others", () => {
    const base = emptyDraft();
    const ticked = setTile(setTile(base, "cash", true), "gold", true);
    expect(ticked.owned).toEqual({ cash: true, gold: true });
    expect(setTile(ticked, "cash", false).owned).toEqual({ gold: true });
  });

  it("every tile id has a form of its own", () => {
    const steps = new Set(ids(emptyDraft()));
    for (const tile of TILES) expect(steps.has(tile.id as AssetStepId)).toBe(true);
  });
});

describe("unticking keeps the answers aside", () => {
  const ticked = () => exampleDraft({ owned: { cash: true, bank: true, gold: true } });

  it("takes the answers out of the draft, so the calculation leaves them out", () => {
    const before = toEngineInput(ticked());
    const unticked = setTile(ticked(), "gold", false);
    expect(unticked.goldItems).toEqual([]);
    expect(unticked.parked.gold?.goldItems).toEqual(ticked().goldItems);
    // Fewer prices are needed now, so they are confirmed again.
    const after = toEngineInput(confirmPrices(unticked));
    expect(before.ok && before.input.gold.length).toBeGreaterThan(0);
    expect(after.ok && after.input.gold).toEqual([]);
  });

  it("brings them back when the tile is ticked again", () => {
    const again = setTile(setTile(ticked(), "gold", false), "gold", true);
    expect(again.goldItems).toEqual(ticked().goldItems);
    expect(again.parked).toEqual({});
    expect(again.owned).toEqual(ticked().owned);
  });

  it("remembers a form that was skipped", () => {
    const skipped = { ...ticked(), none: { ...ticked().none, silver: true }, owned: { ...ticked().owned, silver: true as const } };
    const again = setTile(setTile(skipped, "silver", false), "silver", true);
    expect(again.none.silver).toBe(true);
  });

  it("keeps nothing aside for a form with no answers", () => {
    const none = { ...ticked().none };
    delete none.plots;
    const draft = setTile({ ...ticked(), none }, "plots", true);
    expect(setTile(draft, "plots", false).parked).toEqual({});
  });
});

describe("the rarer situations", () => {
  const draft = () => exampleDraft({ owned: { cash: true } });

  it("were not asked while More situations was never opened", () => {
    expect(notAsked(draft(), false)).toEqual(RARE_TILES);
  });

  it("were asked once More situations was opened, or Settings shows all options", () => {
    expect(notAsked({ ...draft(), moreShown: true }, false)).toEqual([]);
    expect(notAsked(draft(), true)).toEqual([]);
  });

  it("were asked when one of them is ticked", () => {
    expect(notAsked(exampleDraft({ owned: { cash: true, committee: true } }), false)).toEqual([]);
  });
});
