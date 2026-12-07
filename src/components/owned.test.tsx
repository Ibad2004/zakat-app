// "What do you own?", the forms that follow it on the Calculate page, skipping,
// Zakat so far, the silver price, and typing the date in either calendar.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyDraft, emptyOrigins, type AssetStepId } from "@/lib/draft/draft";
import { draftStore } from "@/lib/draft/store";
import { confirmPrices, exampleDraft, NO_LATER_ITEMS } from "@/lib/draft/test-helpers";
import { appStorage } from "@/lib/storage/appStorage";
import { reloadPrefs, setPrefs } from "@/lib/prefs/prefs";
import { STEP_COPY } from "./flow-copy";
import { ResultScreen } from "./ResultScreen";
import { router, TestApp } from "./test-app";
import { isOpen, openPart } from "./test-folds";

vi.mock("next/navigation", async () => (await import("./test-router")).navigationMock);
vi.mock("next/link", async () => (await import("./test-router")).linkMock);

const open = (path = "/calculate") => {
  router.start(path);
  return render(<TestApp result={<ResultScreen />} />);
};

beforeEach(() => {
  window.localStorage.clear();
  reloadPrefs();
  appStorage.reload();
  draftStore.reset();
  // jsdom has no scrolling.
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  delete (Element.prototype as Partial<Element>).scrollIntoView;
});

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const page = () => document.body.textContent!;
/** A tile, by its name. A part of the page can have the same name. */
const tile = (name: string) => within(tiles()).getByRole("button", { name });
const tick = (name: string) => fireEvent.click(tile(name));
const pressed = (name: string) => tile(name).getAttribute("aria-pressed");
const bar = () => screen.getByRole("region", { name: "Zakat so far" });
const tiles = () => screen.getByRole("region", { name: "What you have" });
const dateSection = () => screen.getByRole("region", { name: "Your date" });
const inDate = (label: string | RegExp) => within(dateSection()).getByLabelText(label);
const typeInDate = (label: string | RegExp, value: string) =>
  fireEvent.change(inDate(label), { target: { value } });
const form = (step: AssetStepId) => document.getElementById(`form-${step}`);
/** The titles of the parts of the Calculate page, in order. */
const partTitles = () =>
  [...document.querySelectorAll("[data-fold] h2 [id$='-title']")].map((title) => title.textContent);
/** The parts of the ticked tiles, between "What you have" and the prices. */
const formTitles = () => partTitles().slice(2, -1);
const skipOn = (step: AssetStepId) => {
  openPart(step);
  return within(form(step)!).getByRole("button", { name: /^Skip/ });
};
/** The Calculate page with "What you have" open. */
const openTiles = () => {
  open();
  openPart("owned");
};

/** A date and the answers that every flow needs, with nothing owned yet. */
const dated = () =>
  exampleDraft({
    cash: "",
    bankAccounts: [],
    goldItems: [],
    none: {},
    owned: null,
  });

describe("the tiles", () => {
  it("are toggle buttons with the common ones first, and the rarer ones under More situations", () => {
    openTiles();
    const common = within(screen.getByRole("group", { name: "What you have" })).getAllByRole("button");
    expect(common.map((tile) => tile.textContent)).toEqual([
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
    for (const tile of common) expect(tile.getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByRole("button", { name: "Committee (BC)" })).toBeNull();

    click("More situations");
    const rare = within(screen.getByRole("group", { name: "More situations" })).getAllByRole("button");
    expect(rare.map((tile) => tile.textContent)).toEqual([
      "Committee (BC)",
      "Provident fund",
      "Bank took zakat",
    ]);
    expect(draftStore.get().moreShown).toBe(true);
  });

  it("show every option at once when Settings asks for it", () => {
    setPrefs({ showAll: true });
    openTiles();
    expect(screen.queryByRole("button", { name: "More situations" })).toBeNull();
    expect(button("Committee (BC)")).toBeDefined();
  });

  it("show how many are selected, and Clear all", () => {
    openTiles();
    expect(screen.getByText("0 selected")).toBeDefined();
    expect((button("Clear all") as HTMLButtonElement).disabled).toBe(true);

    tick("Cash");
    tick("Gold");
    expect(pressed("Cash")).toBe("true");
    expect(screen.getByText("2 selected")).toBeDefined();
    expect(draftStore.get().owned).toEqual({ cash: true, gold: true });

    tick("Gold");
    expect(pressed("Gold")).toBe("false");
    expect(screen.getByText("1 selected")).toBeDefined();

    click("Clear all");
    expect(screen.getByText("0 selected")).toBeDefined();
    expect(draftStore.get().owned).toEqual({});
  });

  it("have an info tile that is not selectable, and links to the rule", () => {
    openTiles();
    expect(within(tiles()).getByText("Things you use yourself")).toBeDefined();
    expect(
      within(tiles()).getByText(
        "Things you use yourself, such as your house, car, clothes and phone, are not counted.",
      ),
    ).toBeDefined();
    // Not one of the toggles.
    expect(screen.queryByRole("button", { name: /Things you use yourself/ })).toBeNull();
    const link = within(tiles()).getByRole("link", { name: "Section 4" });
    expect(link.getAttribute("href")).toBe("/rules#4-what-is-not-counted");
  });

  it("do not claim that cars bought to resell are goods to sell, which the rules do not say", () => {
    openTiles();
    expect(tiles().textContent).not.toMatch(/cars? bought/i);
    expect(tiles().textContent).not.toContain("cars");
  });

  it("need at least one tick to calculate", () => {
    draftStore.update(() => confirmPrices(dated()));
    open();
    click("Calculate");
    expect(router.path).toBe("/calculate");
    expect(tiles().textContent).toContain("Choose at least one");
    expect(isOpen("owned")).toBe(true);
    expect(document.activeElement).toBe(button("Cash"));
  });

  it("sit between the date and the forms, on the same page", () => {
    draftStore.update(() => ({ ...dated(), owned: { cash: true } }));
    open();
    expect(partTitles()).toEqual(["Your date", "What you have", "Cash", "Gold and silver prices"]);
  });
});

describe("only the ticked forms appear", () => {
  it("shows the ticked forms in order, and updates as tiles change", () => {
    draftStore.update(() => dated());
    open();
    openPart("owned");
    expect(formTitles()).toEqual([]);

    tick("Gold");
    tick("Cash");
    expect(formTitles()).toEqual(["Cash", "Gold"]);
    tick("Debts");
    expect(formTitles()).toEqual(["Cash", "Gold", "Debts"]);
    tick("Gold");
    expect(formTitles()).toEqual(["Cash", "Debts"]);
    expect(form("gold")).toBeNull();
  });

  it("never shows a form for a tile that is not ticked", () => {
    draftStore.update(() => ({ ...dated(), owned: { silver: true } }));
    open();
    expect(formTitles()).toEqual(["Silver"]);
    for (const step of ["cash", "bank", "gold", "debts", "committee"] as const) {
      expect(form(step)).toBeNull();
    }
  });

  it("puts the forms in the order of the tiles", () => {
    draftStore.update(() => ({
      ...dated(),
      owned: { debts: true, committee: true, plots: true, "money-owed": true, cash: true },
    }));
    open();
    expect(formTitles()).toEqual(["Cash", "Plots", "Money owed to you", "Debts", "Committee (BC)"]);
  });

  it("shows each form's question inside its part", () => {
    draftStore.update(() => ({ ...dated(), owned: { cash: true } }));
    open();
    openPart("cash");
    expect(within(form("cash")!).getByRole("heading", { name: STEP_COPY.cash.title })).toBeDefined();
  });

  it("calculates with only the ticked forms, the others left out of the checks", () => {
    draftStore.update(() =>
      confirmPrices(
        exampleDraft({ none: { silver: true, "business-stock": true }, owned: { cash: true, bank: true, gold: true } }),
      ),
    );
    open();
    expect(form("plots")).toBeNull();
    expect(form("committee")).toBeNull();
    click("Calculate");
    expect(router.path).toBe("/result");
  });
});

describe("skipping", () => {
  it("skips a form with no amount, and counts it as nothing", () => {
    draftStore.update(() => ({ ...dated(), owned: { cash: true, gold: true } }));
    open();
    fireEvent.click(skipOn("cash"));
    expect(router.path).toBe("/calculate");
    expect(draftStore.get().none.cash).toBe(true);
    expect(draftStore.get().cash).toBe("");
  });

  it("asks before skipping a form that holds entries, then removes them", () => {
    draftStore.update(() => ({ ...dated(), cash: "9,000", owned: { cash: true, gold: true } }));
    open();

    fireEvent.click(skipOn("cash"));
    expect(page()).toContain("Skip this form?");
    click("Cancel");
    expect(draftStore.get().cash).toBe("9,000");

    fireEvent.click(skipOn("cash"));
    click("Skip and remove my entries");
    expect(draftStore.get().cash).toBe("");
    expect(draftStore.get().none.cash).toBe(true);
  });

  it("has a skip on every form", () => {
    const steps: AssetStepId[] = [
      "cash", "bank", "gold", "silver", "business-stock", "money-owed", "shares", "plots",
      "committee", "provident-fund", "debts", "bank-deduction",
    ];
    for (const step of steps) {
      draftStore.update(() => ({ ...dated(), owned: { [step]: true } }));
      open();
      expect(skipOn(step)).toBeDefined();
      cleanup();
    }
  });
});

describe("unticking", () => {
  const withCash = () =>
    draftStore.update(() => ({
      ...dated(),
      cash: "9,000",
      owned: { cash: true, silver: true },
    }));

  it("just unticks a tile that has nothing in it, and its form goes", () => {
    withCash();
    openTiles();
    tick("Silver");
    expect(pressed("Silver")).toBe("false");
    expect(draftStore.get().owned).toEqual({ cash: true });
    expect(form("silver")).toBeNull();
  });

  it("takes the form away at once, keeps what was typed aside, and leaves it out of Zakat so far", () => {
    withCash();
    openTiles();
    expect(form("cash")).not.toBeNull();
    tick("Cash");
    expect(page()).not.toContain("Remove what you entered");
    expect(pressed("Cash")).toBe("false");
    expect(form("cash")).toBeNull();
    expect(draftStore.get().cash).toBe("");
    expect(draftStore.get().parked.cash).toEqual({ cash: "9,000" });
  });

  it("brings back what was typed when the tile is ticked again", () => {
    withCash();
    openTiles();
    tick("Cash");
    tick("Cash");
    expect(form("cash")).not.toBeNull();
    expect(draftStore.get().cash).toBe("9,000");
    openPart("cash");
    expect((screen.getByLabelText("Cash at home (Rs)") as HTMLInputElement).value).toBe("9,000");
  });

  it("keeps everything aside with Clear all, without asking", () => {
    withCash();
    openTiles();
    click("Clear all");
    expect(draftStore.get().owned).toEqual({});
    expect(draftStore.get().cash).toBe("");
    expect(draftStore.get().parked.cash).toEqual({ cash: "9,000" });
    tick("Cash");
    expect(draftStore.get().cash).toBe("9,000");
  });
});

describe("Zakat so far", () => {
  it("is shown once on the Calculate page, in the summary beside the form", () => {
    draftStore.update(() => exampleDraft({ owned: { cash: true, bank: true, gold: true } }));
    open();
    expect(screen.getAllByRole("region", { name: "Zakat so far" })).toHaveLength(1);
    const side = screen.getByRole("complementary", { name: "Summary" });
    expect(side.contains(bar())).toBe(true);
  });

  it("shows the amount rounded up to the next whole rupee, and updates as the person types", () => {
    draftStore.update(() => exampleDraft({ cash: "", owned: { cash: true, gold: true } }));
    open();
    const before = bar().textContent;
    expect(before).toMatch(/Rs [\d,]+/);
    type("Cash at home (Rs)", "5,00,000");
    expect(bar().textContent).not.toBe(before);
    // The example bank balance has paise, so only the rounded amount is a whole rupee.
    expect(within(bar()).getByText(/^Rs [\d,]+$/)).toBeDefined();
    expect(bar().textContent).toContain("Rounded up to the next whole rupee");
    expect(bar().textContent).toContain("The final answer is on the result screen");
  });

  it("says Not enough information yet, with the reason, when a price is missing", () => {
    draftStore.update(() => {
      const draft = exampleDraft();
      draft.prices.gold[22] = "";
      return draft;
    });
    open();
    expect(bar().textContent).toContain("Not enough information yet");
    expect(bar().textContent).toContain("Add the 22K gold price under Gold and silver prices.");
    expect(bar().textContent).not.toMatch(/no zakat due/i);
  });

  it("says Not enough information yet, and not no zakat due, when the year restarts", () => {
    draftStore.update(() => exampleDraft({ wealthFellToZero: true }));
    open();
    expect(bar().textContent).toContain("Not enough information yet");
    expect(bar().textContent).toContain("Your zakat year restarts");
    expect(bar().textContent).not.toMatch(/no zakat due|Rs 0/i);
  });

  it("says Not enough information yet when the engine cannot decide", () => {
    draftStore.update(() =>
      exampleDraft({
        cash: "",
        bankAccounts: [],
        goldItems: [
          { id: 1, name: "", karat: 24, use: "stored", weight: { tola: "", masha: "", grams: "50" } },
          { id: 2, name: "", karat: 18, use: "stored", weight: { tola: "", masha: "", grams: "50" } },
        ],
        dueDebts: [{ id: 3, name: "", amount: "1,00,000" }],
        none: { cash: true, bank: true, silver: true, "business-stock": true, ...NO_LATER_ITEMS, debts: undefined },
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
      }),
    );
    open();
    expect(bar().textContent).toContain("Not enough information yet");
    expect(bar().textContent).not.toMatch(/no zakat due|Rs 0/i);
  });

  it("matches the amount on the result screen", () => {
    draftStore.update(() => exampleDraft());
    open();
    const shown = within(bar()).getByText(/^Rs [\d,]+$/).textContent;
    cleanup();
    open("/result");
    expect(within(screen.getByRole("region", { name: "Result" })).getByText(shown!)).toBeDefined();
  });
});

describe("the silver price", () => {
  const gold = () =>
    exampleDraft({
      cash: "",
      bankAccounts: [],
      none: { cash: true, bank: true, silver: true, "business-stock": true, ...NO_LATER_ITEMS },
      owned: { gold: true },
    });

  it("is not asked for when you own gold alone, with a link to add one anyway", () => {
    draftStore.update(() => {
      const draft = gold();
      draft.prices.silver = "";
      return draft;
    });
    open();
    expect(screen.getByText("Silver price: not needed")).toBeDefined();
    expect(screen.queryByLabelText(/Silver price/)).toBeNull();

    click("Add a price anyway");
    expect(screen.getByLabelText("Silver price per tola (Rs)")).toBeDefined();
    expect(page()).toContain("Not needed for your wealth");
  });

  it("lets gold alone calculate without a silver price", () => {
    draftStore.update(() => {
      const draft = gold();
      draft.prices.silver = "";
      return draft;
    });
    open();
    fireEvent.click(screen.getByRole("checkbox", { name: /I have checked both prices/ }));
    click("Calculate");
    expect(router.path).toBe("/result");
  });

  it("is asked for with a plain reason when you own more than gold, and is never guessed", () => {
    draftStore.update(() => {
      const draft = exampleDraft({ owned: { cash: true, bank: true, gold: true } });
      draft.prices.silver = "";
      return draft;
    });
    open();
    const field = screen.getByLabelText("Silver price per tola (Rs)");
    expect(page()).toContain("The silver price is needed because you own more than gold alone");
    expect(page()).toContain("52.5 tola of silver");
    expect(screen.queryByText("Silver: not needed")).toBeNull();
    click("Calculate");
    expect(router.path).toBe("/calculate");
    expect(document.activeElement).toBe(field);
  });

  it("shows Not needed on the result for gold alone", () => {
    draftStore.update(() => {
      const draft = gold();
      draft.prices.silver = "";
      return confirmPrices(draft);
    });
    open("/result");
    const prices = screen.getByRole("table", { name: "The calculation uses whole paisas per gram" });
    expect(within(prices).getByRole("row", { name: /Silver/ }).textContent).toBe(
      "SilverNot neededNot used",
    );
  });
});

describe("the date section", () => {
  it("shows both dates for a Hijri date", () => {
    open();
    typeInDate("Day", "20");
    typeInDate("Month", "6");
    typeInDate("Year (AH)", "1448");
    expect(screen.getByText("Hijri date: 20 Jumada II 1448 AH")).toBeDefined();
    expect(screen.getByText(/Gregorian date: 30 November 2026/)).toBeDefined();
  });

  it("lets the person type the date in Gregorian and shows both dates", () => {
    open();
    expect(within(dateSection()).queryByLabelText("Year (AH)")).not.toBeNull();
    click("Gregorian");
    expect(within(dateSection()).queryByLabelText("Year (AH)")).toBeNull();
    typeInDate("Day", "30");
    typeInDate("Month", "11");
    typeInDate("Year", "2026");
    expect(screen.getByText("Hijri date: 20 Jumada II 1448 AH")).toBeDefined();
    expect(screen.getByText(/Gregorian date: 30 November 2026/)).toBeDefined();
    expect(draftStore.get().zakatDate).toEqual({ day: "20", month: "6", year: "1448", adjustment: 0 });
    click("Calculate");
    expect(dateSection().querySelectorAll("[aria-invalid=true]")).toHaveLength(0);
  });

  it("gives the same zakat date typed either way", () => {
    open();
    typeInDate("Day", "20");
    typeInDate("Month", "6");
    typeInDate("Year (AH)", "1448");
    const hijri = draftStore.get().zakatDate;
    cleanup();
    draftStore.reset();

    open();
    click("Gregorian");
    typeInDate("Day", "30");
    typeInDate("Month", "11");
    typeInDate("Year", "2026");
    expect(draftStore.get().zakatDate).toEqual(hijri);
  });

  it("checks the Gregorian date and points at the field", () => {
    open();
    click("Gregorian");
    typeInDate("Day", "31");
    typeInDate("Month", "6");
    typeInDate("Year", "2026");
    click("Calculate");
    expect(router.path).toBe("/calculate");
    expect(dateSection().textContent).toContain("This month does not have that day");
    expect(document.activeElement).toBe(inDate("Day"));
  });

  it("keeps the date when changing calendar", () => {
    open();
    typeInDate("Day", "20");
    typeInDate("Month", "6");
    typeInDate("Year (AH)", "1448");
    click("Gregorian");
    expect((inDate("Day") as HTMLInputElement).value).toBe("30");
    expect((inDate("Year") as HTMLInputElement).value).toBe("2026");
    click("Hijri");
    expect((inDate("Day") as HTMLInputElement).value).toBe("20");
  });

  it("has no moon-sighting chips on the main screen, only a small link that opens three choices", () => {
    open();
    expect(dateSection().textContent).not.toMatch(/moon/i);
    expect(screen.queryByRole("button", { name: "One day earlier" })).toBeNull();

    const link = button("Not matching your local date? Adjust by one day");
    expect(link.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(link);
    expect(link.getAttribute("aria-expanded")).toBe("true");

    const choices = within(screen.getByRole("group", { name: "Adjust the date" }));
    expect(choices.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Matches",
      "One day earlier",
      "One day later",
    ]);
    // The default.
    expect(choices.getByRole("button", { name: "Matches" }).getAttribute("aria-pressed")).toBe("true");
    expect(draftStore.get().zakatDate.adjustment).toBe(0);
  });

  it("moves the date by a day when asked, and keeps the choice open", () => {
    open();
    typeInDate("Day", "20");
    typeInDate("Month", "6");
    typeInDate("Year (AH)", "1448");
    fireEvent.click(button("Not matching your local date? Adjust by one day"));
    fireEvent.click(button("One day later"));
    expect(draftStore.get().zakatDate.adjustment).toBe(1);
    expect(screen.getByText(/Gregorian date: 1 December 2026/)).toBeDefined();
    expect(button("One day later").getAttribute("aria-pressed")).toBe("true");
  });

  it("still asks whether wealth fell to zero this year, as a small link", () => {
    open();
    const link = button("My wealth fell to zero this year");
    expect(link.getAttribute("aria-expanded")).toBe("false");
    expect(link.getAttribute("aria-controls")).toBe("new-start");
  });
});

describe("the result", () => {
  it("has a Not counted section with the things you use yourself at Rs 0", () => {
    draftStore.update(() => exampleDraft());
    open("/result");
    const section = screen.getByRole("heading", { name: "Not counted" }).closest("section")!;
    const text = section.textContent!;
    expect(text).toContain("Things you use yourself");
    expect(text).toContain("The house you live in, your car, clothes, furniture, utensils, household appliances");
    expect(text).toContain("Not counted: personal-use items");
    expect(text).toContain("Phone, laptop, TV and similar personal equipment");
    expect(text).toContain("Not counted, however expensive");
    expect(text.match(/Rs 0/g)).toHaveLength(2);
    expect(within(section).getAllByRole("link", { name: "Section 4" })).toHaveLength(2);
  });
});

describe("a draft from before the tiles", () => {
  it("shows no form until the person chooses, and asks for a tick", () => {
    draftStore.update(() => emptyDraft());
    open();
    expect(formTitles()).toEqual([]);
    openPart("owned");
    expect(page()).toContain("You will only be asked about what you tick.");
  });
});
