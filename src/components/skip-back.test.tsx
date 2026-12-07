// Skip on every form, and Back, on the Calculate page.
import { readFileSync } from "node:fs";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyDraft, type AssetStepId } from "@/lib/draft/draft";
import { draftStore } from "@/lib/draft/store";
import { exampleDraft, NO_LATER_ITEMS } from "@/lib/draft/test-helpers";
import { appStorage } from "@/lib/storage/appStorage";
import { router, TestApp } from "./test-app";
import { openPart } from "./test-folds";

vi.mock("next/navigation", async () => (await import("./test-router")).navigationMock);
vi.mock("next/link", async () => (await import("./test-router")).linkMock);

const open = (path = "/calculate") => {
  router.start(path);
  return render(<TestApp />);
};

beforeEach(() => {
  window.localStorage.clear();
  appStorage.reload();
  draftStore.reset();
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
const backLink = () => screen.getByRole("link", { name: "Back" });
/** A form's part of the page, opened as a person would. */
const form = (step: AssetStepId) => {
  openPart(step);
  return document.getElementById(`form-${step}`)!;
};
const skipOn = (step: AssetStepId) =>
  within(form(step)).getByRole("button", { name: /^Skip/ });

const STEPS: AssetStepId[] = [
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
];
const ALL = Object.fromEntries(STEPS.map((step) => [step, true]));

/** Every form ticked and nothing entered. */
const everything = () =>
  draftStore.update(() =>
    exampleDraft({ cash: "", bankAccounts: [], goldItems: [], none: {}, owned: ALL }),
  );

describe("Skip", () => {
  it.each(STEPS)("is one button starting with the word Skip on %s, and hides the form", (step) => {
    everything();
    open();
    expect(within(form(step)).getAllByRole("button", { name: /^Skip/ })).toHaveLength(1);
    expect(skipOn(step).textContent).toMatch(/^Skip /);
    fireEvent.click(skipOn(step));
    expect(router.path).toBe("/calculate");
    expect(draftStore.get().none[step]).toBe(true);
    expect(form(step).textContent).toContain("You skipped this form");
  });

  it("asks first when the form has entries, then removes them", () => {
    draftStore.update(() => exampleDraft({ owned: ALL }));
    open();
    fireEvent.click(skipOn("cash"));
    expect(page()).toContain("Skip this form?");
    expect(page()).toContain("Your entries here will be removed.");
    expect(draftStore.get().cash).toBe("50,000");

    click("Cancel");
    expect(draftStore.get().cash).toBe("50,000");

    fireEvent.click(skipOn("cash"));
    click("Skip and remove my entries");
    expect(router.path).toBe("/calculate");
    expect(draftStore.get().cash).toBe("");
    expect(draftStore.get().none.cash).toBe(true);
  });

  it.each([
    ["bank", "bankAccounts"],
    ["gold", "goldItems"],
  ] as const)("asks first on %s when it has items", (step, key) => {
    draftStore.update(() => exampleDraft({ owned: ALL }));
    open();
    fireEvent.click(skipOn(step));
    expect(page()).toContain("Your entries here will be removed.");
    click("Skip and remove my entries");
    expect(draftStore.get()[key]).toEqual([]);
  });

  it("counts a skipped form as nothing entered", () => {
    draftStore.update(() => exampleDraft({ cash: "", owned: { cash: true } }));
    open();
    fireEvent.click(skipOn("cash"));
    expect(draftStore.get().cash).toBe("");
  });

  it("can be undone with Fill in after all", () => {
    everything();
    open();
    fireEvent.click(skipOn("silver"));
    click("Fill in silver after all");
    expect(draftStore.get().none.silver).toBeFalsy();
    expect(within(form("silver")).getByLabelText("Tola")).toBeDefined();
  });
});

describe("the silver form and the silver price", () => {
  it("has Skip on the silver form", () => {
    everything();
    open();
    expect(skipOn("silver")).toBeDefined();
  });

  it("has no Skip in the prices, and explains in one sentence why silver is needed", () => {
    draftStore.update(() => {
      const draft = exampleDraft();
      draft.prices.silver = "";
      return draft;
    });
    open();
    const prices = screen.getByRole("region", { name: "Gold and silver prices" });
    expect(within(prices).queryByRole("button", { name: /^Skip/ })).toBeNull();
    expect(
      within(prices).getByText(
        "The silver price is needed because you own more than gold alone, so your wealth is compared with the value of 52.5 tola of silver (Rule 1.1).",
      ),
    ).toBeDefined();
    expect(screen.queryByText("Silver price: not needed")).toBeNull();
  });

  it("says Silver price: not needed for gold alone", () => {
    draftStore.update(() =>
      exampleDraft({
        cash: "",
        bankAccounts: [],
        none: { cash: true, bank: true, silver: true, "business-stock": true, ...NO_LATER_ITEMS },
        owned: { gold: true },
        prices: { ...exampleDraft().prices, silver: "" },
      }),
    );
    open();
    expect(screen.getByText("Silver price: not needed")).toBeDefined();
    const prices = screen.getByRole("region", { name: "Gold and silver prices" });
    expect(within(prices).queryByRole("button", { name: /^Skip/ })).toBeNull();
  });
});

describe("Back", () => {
  it("is one link on the Calculate page, and goes to Home", () => {
    everything();
    open();
    expect(screen.getAllByRole("link", { name: "Back" })).toHaveLength(1);
    expect(backLink().getAttribute("href")).toBe("/");
    fireEvent.click(backLink());
    expect(router.path).toBe("/");
  });

  it("is shown with an arrow and the word Back, and is at least 44 px tall", () => {
    open();
    expect(backLink().textContent).toBe("Back");
    expect(backLink().querySelector("svg")).not.toBeNull();
    const css = readFileSync("src/components/form.module.css", "utf8");
    expect(css).toMatch(/\.back\s*{[^}]*min-block-size:\s*var\(--touch-target\)/);
  });

  it("keeps what was typed, going Back with the control", () => {
    draftStore.update(() => exampleDraft({ cash: "", none: {}, owned: { cash: true, silver: true } }));
    open();
    type("Cash at home (Rs)", "12,345");
    type("Tola", "3");
    fireEvent.click(backLink());
    expect(router.path).toBe("/");
    fireEvent.click(screen.getByRole("link", { name: /^Continue/ }));
    expect(router.path).toMatch(/^\/calculate/);
    expect((screen.getByLabelText("Cash at home (Rs)") as HTMLInputElement).value).toBe("12,345");
    expect((screen.getByLabelText("Tola") as HTMLInputElement).value).toBe("3");
  });

  it("keeps what was typed, going back with the browser button", () => {
    draftStore.update(() => exampleDraft({ cash: "", none: {}, owned: { cash: true, silver: true } }));
    router.start("/");
    render(<TestApp />);
    act(() => router.push("/calculate"));
    type("Cash at home (Rs)", "12,345");
    type("Tola", "3");
    act(() => router.back());
    expect(router.path).toBe("/");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Work out your zakat. See the rule behind every number.");
    act(() => router.push("/calculate"));
    expect((screen.getByLabelText("Cash at home (Rs)") as HTMLInputElement).value).toBe("12,345");
    expect((screen.getByLabelText("Tola") as HTMLInputElement).value).toBe("3");
  });
});

describe("what I own, on the same page", () => {
  it("has the tiles above the forms, so there is no separate page to change them", () => {
    everything();
    open();
    expect(screen.queryByRole("link", { name: "Change what I own" })).toBeNull();
    const tiles = screen.getByRole("region", { name: "What you have" });
    const firstForm = screen.getByRole("region", { name: "Cash" });
    expect(tiles.compareDocumentPosition(firstForm) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("keeps the ticks and the entries while the forms are filled in", () => {
    draftStore.update(() => exampleDraft({ owned: { cash: true, bank: true, gold: true } }));
    open();
    type("Cash at home (Rs)", "60,000");
    expect(draftStore.get().owned).toEqual({ cash: true, bank: true, gold: true });
    expect(draftStore.get().cash).toBe("60,000");
    expect(emptyDraft().owned).toBeNull();
  });
});
