// "What do you own?", the forms that follow it, skipping, the Zakat so far bar,
// the silver price, and typing the date in either calendar.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useSyncExternalStore, type ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyDraft } from "@/lib/draft/draft";
import type { StepId } from "@/lib/draft/steps";
import { draftStore } from "@/lib/draft/store";
import { confirmPrices, exampleDraft, NO_LATER_ITEMS } from "@/lib/draft/test-helpers";
import { appStorage } from "@/lib/storage/appStorage";
import { OwnedRoute, SetupRoute, WizardRoute } from "./FlowRoutes";
import { ResultScreen } from "./ResultScreen";
import { ReviewScreen } from "./ReviewScreen";

const router = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const state = {
    path: "/owned",
    push(path: string) {
      state.path = path;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  return state;
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: router.push }),
  useSearchParams: () => new URLSearchParams(router.path.split("?")[1]),
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: ComponentProps<"a">) => (
    <a
      {...rest}
      href={href}
      onClick={(event) => {
        event.preventDefault();
        router.push(String(href));
      }}
    >
      {children}
    </a>
  ),
}));

function App() {
  const path = useSyncExternalStore(router.subscribe, () => router.path);
  const route = path.split("?")[0];
  if (route === "/setup") return <SetupRoute />;
  if (route === "/owned") return <OwnedRoute />;
  if (route === "/review") return <ReviewScreen />;
  if (route === "/result") return <ResultScreen />;
  return <WizardRoute stepId={route.replace("/wizard/", "") as StepId} />;
}

const open = (path: string) => {
  router.path = path;
  return render(<App />);
};

beforeEach(() => {
  window.localStorage.clear();
  appStorage.reload();
  draftStore.reset();
});
afterEach(cleanup);

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const title = () => screen.getByRole("heading", { level: 1 }).textContent;
const page = () => document.body.textContent!;
const pressed = (name: string) => button(name).getAttribute("aria-pressed");
const bar = () => screen.getByRole("region", { name: "Zakat so far" });
const done = () =>
  `${document.querySelectorAll("[data-done=true]").length}/${document.querySelectorAll("[data-done]").length}`;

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
  it("are toggle buttons in four groups, two to a row", () => {
    open("/owned");
    expect(title()).toBe("What do you own?");
    const groups = screen.getAllByRole("group").map((g) => within(g).queryAllByRole("button"));
    expect(groups.map((buttons) => buttons.length)).toEqual([4, 4, 2, 2]);
    for (const tile of groups.flat()) expect(tile.getAttribute("aria-pressed")).toBe("false");
    expect(screen.getAllByText(/^(Money|Investments|Owed to you|What you owe)$/)).toHaveLength(4);
  });

  it("show how many are selected, and Clear all", () => {
    open("/owned");
    expect(screen.getByText("0 selected")).toBeDefined();
    expect((button("Clear all") as HTMLButtonElement).disabled).toBe(true);

    click("Cash in hand");
    click("Gold");
    expect(pressed("Cash in hand")).toBe("true");
    expect(screen.getByText("2 selected")).toBeDefined();
    expect(draftStore.get().owned).toEqual({ cash: true, gold: true });

    click("Gold");
    expect(pressed("Gold")).toBe("false");
    expect(screen.getByText("1 selected")).toBeDefined();

    click("Clear all");
    expect(screen.getByText("0 selected")).toBeDefined();
    expect(draftStore.get().owned).toEqual({});
  });

  it("have an info tile that is not selectable, and links to the rule", () => {
    open("/owned");
    expect(screen.getByText("Things you use yourself")).toBeDefined();
    expect(
      screen.getByText(
        "Things you use yourself, such as your house, car, clothes and phone, are not counted.",
      ),
    ).toBeDefined();
    // Not one of the twelve toggles.
    expect(screen.queryByRole("button", { name: /Things you use yourself/ })).toBeNull();
    const link = screen.getByRole("link", { name: "Section 4" });
    expect(link.getAttribute("href")).toBe("/rules#4-what-is-not-counted");
  });

  it("do not claim that cars bought to resell are goods to sell, which the rules do not say", () => {
    open("/owned");
    expect(page()).not.toMatch(/cars? bought/i);
    expect(page()).not.toContain("cars");
  });

  it("need at least one tick to go on", () => {
    open("/owned");
    click("Next: cash");
    expect(router.path).toBe("/owned");
    expect(page()).toContain("Choose at least one");
    expect(document.activeElement).toBe(button("Cash in hand"));
  });

  it("go back to the date", () => {
    open("/owned");
    fireEvent.click(screen.getByRole("link", { name: "Back" }));
    expect(router.path).toBe("/setup");
  });
});

describe("only the ticked forms appear", () => {
  it("goes through the ticked forms and prices in order, and numbers only those", () => {
    draftStore.update(() => dated());
    open("/owned");
    click("Gold");
    click("Cash in hand");
    expect(button("Next: cash")).toBeDefined();
    click("Next: cash");

    expect(router.path).toBe("/wizard/cash");
    expect(screen.getByText("Step 1 of 2: Cash")).toBeDefined();
    expect(done()).toBe("1/2");
    expect(button("Next: gold")).toBeDefined();
    type("Cash at home (Rs)", "5,00,000");
    click("Next: gold");

    expect(screen.getByText("Step 2 of 2: Gold")).toBeDefined();
    expect(done()).toBe("2/2");
    expect(button("Next: prices")).toBeDefined();
  });

  it("gives a single ticked form a one-step bar", () => {
    draftStore.update(() => ({ ...dated(), owned: { silver: true } }));
    open("/wizard/silver");
    expect(screen.getByText("Step 1 of 1: Silver")).toBeDefined();
    expect(done()).toBe("1/1");
  });

  it("goes back through the same forms, and from the first one to the tiles", () => {
    draftStore.update(() => ({ ...dated(), owned: { cash: true, debts: true } }));
    open("/wizard/debts");
    fireEvent.click(screen.getByRole("link", { name: "Back" }));
    expect(router.path).toBe("/wizard/cash");
    fireEvent.click(screen.getByRole("link", { name: "Back" }));
    expect(router.path).toBe("/owned");
  });

  it("goes back from prices to the last ticked form", () => {
    draftStore.update(() => ({ ...dated(), owned: { cash: true, plots: true } }));
    open("/wizard/prices");
    fireEvent.click(screen.getByRole("link", { name: "Back" }));
    expect(router.path).toBe("/wizard/plots");
  });

  it("leaves the forms that were not ticked out of the review", () => {
    draftStore.update(() =>
      exampleDraft({ none: { silver: true, "business-stock": true }, owned: { cash: true, bank: true, gold: true } }),
    );
    open("/review");
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toContain("What you own");
    expect(headings).toContain("Cash");
    expect(headings).not.toContain("Plots");
    expect(headings).not.toContain("Committee (BC)");
    expect((button("Calculate") as HTMLButtonElement).disabled).toBe(false);
  });
});

describe("skipping", () => {
  it("skips a form with no amount, and counts it as nothing", () => {
    draftStore.update(() => ({ ...dated(), owned: { cash: true, gold: true } }));
    open("/wizard/cash");
    click("I have no cash");
    expect(router.path).toBe("/wizard/gold");
    expect(draftStore.get().none.cash).toBe(true);
    expect(draftStore.get().cash).toBe("");
  });

  it("asks before skipping a form that holds entries, then removes them", () => {
    draftStore.update(() => ({ ...dated(), cash: "9,000", owned: { cash: true, gold: true } }));
    open("/wizard/cash");
    expect(screen.queryByRole("button", { name: "I have no cash" })).toBeNull();

    click("Skip this form");
    expect(router.path).toBe("/wizard/cash");
    click("Cancel");
    expect(draftStore.get().cash).toBe("9,000");

    click("Skip this form");
    click("Skip and remove my entries");
    expect(router.path).toBe("/wizard/gold");
    expect(draftStore.get().cash).toBe("");
    expect(draftStore.get().none.cash).toBe(true);
  });

  it("has a skip on every form", () => {
    const steps = [
      ["cash", "I have no cash"],
      ["bank", "I have no bank balance"],
      ["gold", "I have no gold"],
      ["silver", "I have no silver"],
      ["business-stock", "I have no business stock"],
      ["money-owed", "I have no money owed to me"],
      ["shares", "I have no shares or prize bonds"],
      ["plots", "I have no plots or property"],
      ["committee", "I have no committee (BC)"],
      ["provident-fund", "I have no provident fund"],
      ["debts", "I have no debts"],
      ["bank-deduction", "I have no bank deduction"],
    ] as const;
    for (const [step, label] of steps) {
      draftStore.update(() => ({ ...dated(), owned: { [step]: true } }));
      open(`/wizard/${step}`);
      expect(button(label)).toBeDefined();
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

  it("just unticks a tile that has nothing in it", () => {
    withCash();
    open("/owned");
    click("Silver");
    expect(pressed("Silver")).toBe("false");
    expect(draftStore.get().owned).toEqual({ cash: true });
  });

  it("asks before dropping what was entered, and keeps it on Cancel", () => {
    withCash();
    open("/owned");
    click("Cash in hand");
    expect(page()).toContain("Remove what you entered for cash in hand?");
    expect(pressed("Cash in hand")).toBe("true");
    click("Cancel");
    expect(draftStore.get().cash).toBe("9,000");
    expect(draftStore.get().owned).toEqual({ cash: true, silver: true });
  });

  it("drops it when the person agrees", () => {
    withCash();
    open("/owned");
    click("Cash in hand");
    click("Untick and remove it");
    expect(draftStore.get().cash).toBe("");
    expect(draftStore.get().owned).toEqual({ silver: true });
  });

  it("asks once for Clear all, and names what would go", () => {
    withCash();
    open("/owned");
    click("Clear all");
    expect(page()).toContain("This removes the entries you made for: cash in hand.");
    expect(draftStore.get().cash).toBe("9,000");
    click("Clear all and remove it");
    expect(draftStore.get().cash).toBe("");
    expect(draftStore.get().owned).toEqual({});
  });
});

describe("the Zakat so far bar", () => {
  it("is at the bottom of every form and of the prices step, and not on the tiles", () => {
    for (const step of [
      "cash",
      "bank",
      "gold",
      "silver",
      "business-stock",
      "money-owed",
      "shares",
      "plots",
      "committee",
      "provident-fund",
      "debts",
      "bank-deduction",
      "prices",
    ]) {
      draftStore.update(() => exampleDraft());
      open(`/wizard/${step}`);
      expect(bar(), step).toBeDefined();
      cleanup();
    }
    open("/owned");
    expect(screen.queryByRole("region", { name: "Zakat so far" })).toBeNull();
  });

  it("shows the amount rounded up to the next whole rupee, and updates as the person types", () => {
    draftStore.update(() => exampleDraft({ cash: "", owned: { cash: true, gold: true } }));
    open("/wizard/cash");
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
    open("/wizard/cash");
    expect(bar().textContent).toContain("Not enough information yet");
    expect(bar().textContent).toContain("Add the 22K gold price on the Prices step.");
    expect(bar().textContent).not.toMatch(/no zakat due/i);
  });

  it("says Not enough information yet, and not no zakat due, when the year restarts", () => {
    draftStore.update(() => exampleDraft({ wealthFellToZero: true }));
    open("/wizard/cash");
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
          confirmed: null,
        },
        nextId: 4,
      }),
    );
    open("/wizard/gold");
    expect(bar().textContent).toContain("Not enough information yet");
    expect(bar().textContent).not.toMatch(/no zakat due|Rs 0/i);
  });

  it("matches the amount on the result screen", () => {
    draftStore.update(() => exampleDraft());
    open("/wizard/prices");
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
    open("/wizard/prices");
    expect(screen.getByText("Silver: not needed")).toBeDefined();
    expect(screen.queryByLabelText(/Silver price/)).toBeNull();

    click("Add a price anyway");
    expect(screen.getByLabelText("Silver price per tola (Rs)")).toBeDefined();
    expect(page()).toContain("Not needed for your wealth");
  });

  it("lets gold alone go on to the review without a silver price", () => {
    draftStore.update(() => {
      const draft = gold();
      draft.prices.silver = "";
      return draft;
    });
    open("/wizard/prices");
    fireEvent.click(screen.getByRole("checkbox", { name: /I have checked both prices/ }));
    click("Next: review");
    expect(router.path).toBe("/review");
    expect((button("Calculate") as HTMLButtonElement).disabled).toBe(false);
  });

  it("is asked for with a plain reason when you own more than gold, and is never guessed", () => {
    draftStore.update(() => {
      const draft = exampleDraft();
      draft.prices.silver = "";
      return draft;
    });
    open("/wizard/prices");
    const field = screen.getByLabelText("Silver price per tola (Rs)");
    expect(page()).toContain("Needed because you own more than gold alone");
    expect(page()).toContain("52.5 tola of silver");
    expect(screen.queryByText("Silver: not needed")).toBeNull();
    click("Next: review");
    expect(router.path).toBe("/wizard/prices");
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

describe("the date step", () => {
  const fillCommon = () => {
    fireEvent.click(
      within(
        screen.getByRole("group", {
          name: "Since this zakat year started, did your net wealth ever fall to zero?",
        }),
      ).getByRole("button", { name: "No" }),
    );
  };

  it("shows both dates for a Hijri date", () => {
    open("/setup");
    type("Day", "20");
    type("Month", "6");
    type("Year (AH)", "1448");
    expect(screen.getByText("Hijri date: 20 Jumada II 1448 AH")).toBeDefined();
    expect(screen.getByText(/Gregorian date: 30 November 2026/)).toBeDefined();
  });

  it("lets the person type the date in Gregorian and shows both dates", () => {
    open("/setup");
    expect(screen.queryByLabelText("Year (AH)")).not.toBeNull();
    click("Gregorian");
    expect(screen.queryByLabelText("Year (AH)")).toBeNull();
    type("Day", "30");
    type("Month", "11");
    type("Year", "2026");
    expect(screen.getByText("Hijri date: 20 Jumada II 1448 AH")).toBeDefined();
    expect(screen.getByText(/Gregorian date: 30 November 2026/)).toBeDefined();
    expect(draftStore.get().zakatDate).toEqual({ day: "20", month: "6", year: "1448", adjustment: 0 });
    fillCommon();
    click("Next: what you own");
    expect(router.path).toBe("/owned");
  });

  it("gives the same zakat date typed either way", () => {
    open("/setup");
    type("Day", "20");
    type("Month", "6");
    type("Year (AH)", "1448");
    const hijri = draftStore.get().zakatDate;
    cleanup();
    draftStore.reset();

    open("/setup");
    click("Gregorian");
    type("Day", "30");
    type("Month", "11");
    type("Year", "2026");
    expect(draftStore.get().zakatDate).toEqual(hijri);
  });

  it("checks the Gregorian date and points at the field", () => {
    open("/setup");
    click("Gregorian");
    type("Day", "31");
    type("Month", "6");
    type("Year", "2026");
    fillCommon();
    click("Next: what you own");
    expect(router.path).toBe("/setup");
    expect(page()).toContain("This month does not have that day");
    expect(document.activeElement).toBe(screen.getByLabelText("Day"));
  });

  it("keeps the date when changing calendar", () => {
    open("/setup");
    type("Day", "20");
    type("Month", "6");
    type("Year (AH)", "1448");
    click("Gregorian");
    expect((screen.getByLabelText("Day") as HTMLInputElement).value).toBe("30");
    expect((screen.getByLabelText("Year") as HTMLInputElement).value).toBe("2026");
    click("Hijri");
    expect((screen.getByLabelText("Day") as HTMLInputElement).value).toBe("20");
  });

  it("has no moon-sighting chips on the main screen, only a small link that opens three choices", () => {
    open("/setup");
    expect(page()).not.toMatch(/moon/i);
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
    open("/setup");
    type("Day", "20");
    type("Month", "6");
    type("Year (AH)", "1448");
    fireEvent.click(button("Not matching your local date? Adjust by one day"));
    fireEvent.click(button("One day later"));
    expect(draftStore.get().zakatDate.adjustment).toBe(1);
    expect(screen.getByText(/Gregorian date: 1 December 2026/)).toBeDefined();
    expect(button("One day later").getAttribute("aria-pressed")).toBe("true");
  });

  it("still asks whether wealth fell to zero this year", () => {
    open("/setup");
    expect(
      screen.getByRole("group", {
        name: "Since this zakat year started, did your net wealth ever fall to zero?",
      }),
    ).toBeDefined();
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
  it("still shows every form until the person chooses", () => {
    draftStore.update(() => emptyDraft());
    open("/wizard/cash");
    expect(screen.getByText("Step 1 of 12: Cash")).toBeDefined();
  });
});
