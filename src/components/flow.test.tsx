// Goes from Home through the Calculate page to the result with a stand-in router.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Draft } from "@/lib/draft/draft";
import { draftStore } from "@/lib/draft/store";
import { confirmPrices, exampleDraft } from "@/lib/draft/test-helpers";
import { appStorage } from "@/lib/storage/appStorage";
import { router, TestApp } from "./test-app";

vi.mock("next/navigation", async () => (await import("./test-router")).navigationMock);
vi.mock("next/link", async () => (await import("./test-router")).linkMock);

const scrolled = vi.fn();

const open = (path: string) => {
  router.start(path);
  return render(<TestApp />);
};

beforeEach(() => {
  window.localStorage.clear();
  appStorage.reload();
  draftStore.reset();
  scrolled.mockClear();
  // jsdom has no scrolling.
  Element.prototype.scrollIntoView = scrolled;
});
afterEach(() => {
  cleanup();
  delete (Element.prototype as Partial<Element>).scrollIntoView;
});

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const title = () => {
  const headings = screen.getAllByRole("heading", { level: 1 });
  expect(headings).toHaveLength(1);
  return headings[0].textContent;
};
const described = (element: HTMLElement) =>
  (element.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ");
const region = (name: string) => screen.getByRole("region", { name });
const group = (name: string, inside: HTMLElement = document.body) =>
  within(inside).getByRole("group", { name });
const choose = (groupName: string, option: string, inside?: HTMLElement) =>
  fireEvent.click(within(group(groupName, inside)).getByRole("button", { name: option }));
/** Types a Gregorian YYYY-MM-DD date into the Day, Month and Year of a date group. */
const typeDate = (groupName: string, iso: string) => {
  const [year, month, day] = iso.split("-");
  const parts = within(group(groupName));
  fireEvent.change(parts.getByLabelText("Day"), { target: { value: String(Number(day)) } });
  fireEvent.change(parts.getByLabelText("Month"), { target: { value: String(Number(month)) } });
  fireEvent.change(parts.getByLabelText("Year"), { target: { value: year } });
};
const value = (label: string, inside: HTMLElement = document.body) =>
  (within(inside).getByLabelText(label) as HTMLInputElement).value;
const pressed = (groupName: string, option: string, inside?: HTMLElement) =>
  within(group(groupName, inside)).getByRole("button", { name: option }).getAttribute("aria-pressed");
/** The titles of the forms under "Your details", in order. */
const formTitles = () =>
  within(region("Your details"))
    .queryAllByRole("heading", { level: 4 })
    .map((heading) => heading.textContent);

const ALL_TILES = [
  "Cash in hand",
  "Bank accounts",
  "Gold",
  "Silver",
  "Goods to sell",
  "Shares and prize bonds",
  "Plots to resell",
  "Committee (BC)",
  "Money others owe me",
  "Provident fund",
  "Debts and instalments",
  "Bank took zakat",
];

function fillDate() {
  const date = group("Zakat date (Hijri)");
  fireEvent.change(within(date).getByLabelText("Day"), { target: { value: "20" } });
  fireEvent.change(within(date).getByLabelText("Month"), { target: { value: "6" } });
  fireEvent.change(within(date).getByLabelText("Year (AH)"), { target: { value: "1448" } });
}

/** The example person with the given tiles ticked, everything else answered and the prices confirmed. */
const ready = (
  owned: Draft["owned"] = { cash: true, bank: true, gold: true },
  changes: Partial<Draft> = {},
) => confirmPrices(exampleDraft({ owned, ...changes }));

describe("the whole flow", () => {
  it("goes from Home to the Calculate page and on to the result, keeping answers when going back", () => {
    open("/");
    fireEvent.click(screen.getByRole("link", { name: "Calculate my zakat" }));
    expect(router.path).toBe("/calculate");
    expect(title()).toBe("Calculate your zakat");

    // The date, the tiles and the forms are on the one page.
    type("Name (optional)", "Ayesha");
    fillDate();
    expect(screen.getByText(/Gregorian date: 30 November 2026/)).toBeDefined();
    expect(formTitles()).toEqual([]);
    for (const tile of ALL_TILES) click(tile);
    expect(screen.getByText("12 selected")).toBeDefined();
    // In groups, each in the order of the steps.
    expect(formTitles()).toEqual([
      "How much cash do you have?",
      "What are your bank balances?",
      "Do you have any gold?",
      "Do you have any silver?",
      "Do you have any business stock?",
      "Do you have any shares or prize bonds?",
      "Do you have any plots or property?",
      "Are you in a committee (BC)?",
      "Does anyone owe you money?",
      "Do you have a provident fund?",
      "Do you owe any money?",
      "Did your bank deduct zakat on 1st Ramadan?",
    ]);

    type("Cash at home (Rs)", "50,000");
    click("Add bank account");
    expect(document.activeElement).toBe(screen.getByLabelText("Account name (optional)"));
    type("Account name (optional)", "Savings");
    type("Balance (Rs)", "۱,۵۰,۰۰۰.۵۰");
    expect(value("Balance (Rs)")).toBe("1,50,000.50");
    expect(screen.getByText("Bank balances so far: Rs 1,50,000.50")).toBeDefined();

    expect(screen.getByText(/Include jewellery you wear every day. Enter the gold weight/)).toBeDefined();
    click("Add gold item");
    const gold = group("Gold item 1");
    choose("Karat", "22K", gold);
    fireEvent.change(within(gold).getByLabelText("Tola"), { target: { value: "10" } });
    expect(screen.getByText("Gold so far: 116.640 g")).toBeDefined();

    // Back goes to Home, and Continue brings everything back.
    fireEvent.click(screen.getByRole("link", { name: "Back" }));
    expect(router.path).toBe("/");
    fireEvent.click(screen.getByRole("link", { name: "Continue" }));
    expect(router.path.startsWith("/calculate")).toBe(true);
    expect(value("Name (optional)")).toBe("Ayesha");
    expect(value("Cash at home (Rs)")).toBe("50,000");
    expect(value("Balance (Rs)")).toBe("1,50,000.50");
    expect(value("Tola", group("Gold item 1"))).toBe("10");
    expect(screen.getByText("12 selected")).toBeDefined();

    for (const topic of [
      "silver",
      "business stock",
      "money owed to you",
      "shares and prize bonds",
      "plots",
      "committee (BC)",
      "provident fund",
      "debts",
      "bank deduction",
    ]) {
      click(`Skip ${topic}`);
    }

    const prices = region("Gold and silver prices");
    choose("How are your prices quoted?", "Per tola", prices);
    typeDate("Date of these prices", "2026-11-30");
    expect(within(prices).queryByLabelText(/24K gold price/)).toBeNull();
    type("22K gold price per tola (Rs)", "4,00,000");
    type("Silver price per tola (Rs)", "4,500");

    const table = screen.getByRole("table", { name: "Check both prices" });
    expect(within(table).getByRole("row", { name: /22K gold/ }).textContent).toBe(
      "22K goldRs 4,00,000Rs 34,293.55",
    );
    expect(within(table).getByRole("row", { name: /Silver/ }).textContent).toBe(
      "SilverRs 4,500Rs 385.80",
    );
    fireEvent.click(screen.getByRole("checkbox", { name: /I have checked both prices/ }));

    click("Calculate");
    expect(router.path).toBe("/result");
  }, 20_000); // The longest test: the whole page, rendered many times.

  it("keeps everything when the browser's Back button is used, and it goes to Home", () => {
    draftStore.update(() => ready());
    open("/");
    fireEvent.click(screen.getByRole("link", { name: "Continue" }));
    type("Cash at home (Rs)", "60,000");
    act(() => router.back());
    expect(router.path).toBe("/");
    expect(screen.getByRole("link", { name: "Continue" })).toBeDefined();
    expect(draftStore.get().cash).toBe("60,000");
    act(() => router.push("/calculate"));
    expect(value("Cash at home (Rs)")).toBe("60,000");
  });
});

describe("checks on Calculate", () => {
  it("shows errors tied to the field, scrolls smoothly to it and moves focus there", () => {
    draftStore.update(() => ready({ cash: true }, { cash: "" }));
    open("/calculate");
    click("Calculate");
    const field = screen.getByLabelText("Cash at home (Rs)");

    expect(router.path).toBe("/calculate");
    expect(document.activeElement).toBe(field);
    expect(scrolled).toHaveBeenCalledWith({ behavior: "smooth", block: "center" });
    expect(scrolled.mock.contexts[0]).toBe(field);
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(described(field)).toContain("Enter a number, like 2 or 2.5");
    expect(described(field)).toContain("Enter the amount you hold");

    type("Cash at home (Rs)", "-4");
    expect(described(field)).toContain("This can't be less than zero");
    type("Cash at home (Rs)", "4");
    expect(field.getAttribute("aria-invalid")).toBeNull();
  });

  it.each([
    ["bank accounts", { cash: true, bank: true }, { bankAccounts: [] }, "Add bank account"],
    ["gold", { cash: true, gold: true }, { goldItems: [] }, "Add gold item"],
    ["business stock", { cash: true, "business-stock": true }, { none: {} }, "Add business stock"],
  ] as const)("needs an item or Skip on %s", (_name, owned, changes, add) => {
    draftStore.update(() => ready(owned, changes as Partial<Draft>));
    open("/calculate");
    click("Calculate");
    expect(router.path).toBe("/calculate");
    expect(document.activeElement).toBe(button(add));
    expect(described(button(add))).toContain("Add at least one, or press Skip if you have none");
  });

  it("asks for the karat and a weight on a gold item", () => {
    draftStore.update(() => ready({ gold: true }, { goldItems: [] }));
    open("/calculate");
    click("Add gold item");
    click("Calculate");
    expect(described(group("Karat"))).toContain("Choose the karat");
    expect(screen.getAllByText("Enter a number, like 2 or 2.5").length).toBeGreaterThan(0);
  });

  it("always offers Skip, and asks first once the form has entries", () => {
    draftStore.update(() => ready({ gold: true }, { goldItems: [] }));
    open("/calculate");
    expect(button("Skip gold")).toBeDefined();
    click("Add gold item");
    click("Skip gold");
    expect(document.body.textContent).toContain("Skip this form?");
    expect(document.body.textContent).toContain("Your entries here will be removed.");
    click("Cancel");
    expect(draftStore.get().goldItems).toHaveLength(1);
  });

  it("forgets the skip once the person fills the form in after all", () => {
    draftStore.update(() => ready({ cash: true }, { cash: "" }));
    open("/calculate");
    click("Skip cash");
    expect(screen.getByText("You skipped this form: I have no cash.")).toBeDefined();
    expect(screen.queryByLabelText("Cash at home (Rs)")).toBeNull();
    click("Fill in cash after all");
    type("Cash at home (Rs)", "5");
    type("Cash at home (Rs)", "");
    click("Calculate");
    expect(router.path).toBe("/calculate");
    expect(document.activeElement).toBe(screen.getByLabelText("Cash at home (Rs)"));
  });

  it("asks for the new start date only when wealth fell to zero", () => {
    draftStore.update(() => ready());
    open("/calculate");
    expect(screen.queryByRole("group", { name: "New start date (Hijri)" })).toBeNull();
    click("My wealth fell to zero this year");
    expect(group("New start date (Hijri)")).toBeDefined();
    click("Calculate");
    expect(router.path).toBe("/calculate");
    expect(document.activeElement).toBe(
      within(group("New start date (Hijri)")).getByLabelText("Day"),
    );
    click("My wealth did not fall to zero this year");
    expect(screen.queryByRole("group", { name: "New start date (Hijri)" })).toBeNull();
    click("Calculate");
    expect(router.path).toBe("/result");
  });

  it("says Price needed for 22K when it is missing", () => {
    draftStore.update(() => {
      const draft = ready();
      draft.prices.gold[22] = "";
      return draft;
    });
    open("/calculate");
    click("Calculate");
    const field = screen.getByLabelText("22K gold price per tola (Rs)");
    expect(described(field)).toContain("Price needed for 22K");
    expect(document.activeElement).toBe(field);
  });

  it("explains a price outside the limits and keeps confirmation off", () => {
    draftStore.update(() => ready());
    open("/calculate");
    type("22K gold price per tola (Rs)", "400");
    expect(described(screen.getByLabelText("22K gold price per tola (Rs)"))).toContain("too low");
    const box = screen.getByRole("checkbox") as HTMLInputElement;
    fireEvent.click(box);
    expect(box.checked).toBe(false);
  });

  it("warns when the price date is not the zakat date, quoting the rule", () => {
    draftStore.update(() => ready());
    open("/calculate");
    const prices = region("Gold and silver prices");
    expect(within(prices).queryByText(/before your zakat date/)).toBeNull();
    typeDate("Date of these prices", "2026-11-27");
    const warning = within(prices).getByText(/3 days before your zakat date/);
    expect(warning.textContent).toContain("never an average");
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(false);
  });
});

describe("the list of problems at the top", () => {
  const summary = () =>
    screen
      .getByRole("heading", { name: "Still needed before calculating" })
      .closest("div[id=problems]") as HTMLElement;

  it("appears only after Calculate, and lists every problem with a link to its field", () => {
    open("/calculate");
    expect(screen.queryByText("Still needed before calculating")).toBeNull();
    click("Calculate");
    const links = within(summary()).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(
      expect.arrayContaining([
        "Zakat date: Enter a day from 1 to 30",
        "Zakat date: Choose a month",
        "What you own: Choose at least one",
        "Prices: Choose per gram or per tola",
      ]),
    );
    for (const link of links) {
      expect(document.getElementById(link.getAttribute("href")!.slice(1))).not.toBeNull();
    }
    // It comes before the form, at the top of the page.
    expect(
      summary().compareDocumentPosition(screen.getByRole("form")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("moves to the field when a link is followed, without leaving the page", () => {
    open("/calculate");
    click("Calculate");
    scrolled.mockClear();
    fireEvent.click(within(summary()).getByRole("link", { name: "Zakat date: Choose a month" }));
    expect(router.history).toEqual(["/calculate"]);
    expect(document.activeElement).toBe(within(group("Zakat date (Hijri)")).getByLabelText("Month"));
    expect(scrolled).toHaveBeenCalledWith({ behavior: "smooth", block: "center" });
  });

  it("scrolls without motion when the person asks for less motion", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce") }));
    try {
      open("/calculate");
      click("Calculate");
      expect(scrolled).toHaveBeenCalledWith({ behavior: "auto", block: "center" });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("updates as problems are fixed", () => {
    draftStore.update(() => ready({ cash: true }, { cash: "" }));
    open("/calculate");
    click("Calculate");
    expect(
      within(summary()).getByRole("link", { name: "Cash: Enter a number, like 2 or 2.5" }),
    ).toBeDefined();
    type("Cash at home (Rs)", "5");
    expect(screen.queryByText("Still needed before calculating")).toBeNull();
  });

  it("names a karat added with no price", () => {
    draftStore.update(() => ready());
    open("/calculate");
    click("Add gold item");
    const second = group("Gold item 2");
    fireEvent.click(within(second).getByRole("button", { name: "21K" }));
    fireEvent.change(within(second).getByLabelText("Gram"), { target: { value: "5" } });
    click("Calculate");
    expect(router.path).toBe("/calculate");
    expect(
      within(summary()).getByRole("link", { name: "Prices: Price needed for 21K" }),
    ).toBeDefined();
  });
});

describe("what Review used to list, now on the page itself", () => {
  it("shows every value entered, where it can be changed", () => {
    draftStore.update(() =>
      ready(
        {
          cash: true,
          bank: true,
          gold: true,
          silver: true,
          "business-stock": true,
          debts: true,
          "bank-deduction": true,
        },
        { person: { forWhom: "family", name: "Bilal" } },
      ),
    );
    open("/calculate");
    const page = document.body.textContent!;

    expect(pressed("Who is this for?", "A family member")).toBe("true");
    expect(value("Name (optional)")).toBe("Bilal");
    expect(value("Cash at home (Rs)")).toBe("50,000");
    expect(value("Account name (optional)")).toBe("Savings");
    expect(value("Balance (Rs)")).toBe("1,50,000.50");
    const gold = group("Gold item 1");
    expect(value("Item name (optional)", gold)).toBe("Bangles");
    expect(pressed("Karat", "22K", gold)).toBe("true");
    expect(pressed("Worn or stored", "Worn", gold)).toBe("true");
    expect(value("Tola", gold)).toBe("10");
    for (const text of [
      "20 Jumada II 1448 AH",
      "30 November 2026",
      "Gold so far: 116.640 g",
      "You skipped this form: I have no silver.",
      "You skipped this form: I have no business stock.",
      "You skipped this form: I have no debts.",
      "You skipped this form: I have no bank deduction.",
      "Rs 4,00,000",
      "Rs 34,293.55",
      "Rs 385.80",
    ]) {
      expect(page).toContain(text);
    }
    expect(
      (screen.getByRole("checkbox", { name: /I have checked both prices/ }) as HTMLInputElement)
        .checked,
    ).toBe(true);
  });
});
