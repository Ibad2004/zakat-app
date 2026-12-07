// The forms after business stock on the Calculate page, and the result.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MESSAGES } from "@/lib/zakat/schema";
import { emptyDraft, type AssetStepId, type Draft } from "@/lib/draft/draft";
import { TILES } from "@/lib/draft/flow";
import { NUMBERED_STEPS } from "@/lib/draft/steps";
import { draftStore } from "@/lib/draft/store";
import { confirmPrices, exampleDraft, NO_LATER_ITEMS } from "@/lib/draft/test-helpers";
import { appStorage } from "@/lib/storage/appStorage";
import { ResultScreen } from "./ResultScreen";
import { router, TestApp } from "./test-app";
import { openPart } from "./test-folds";

vi.mock("next/navigation", async () => (await import("./test-router")).navigationMock);
vi.mock("next/link", async () => (await import("./test-router")).linkMock);

/** Every tile ticked. */
const ALL: Draft["owned"] = Object.fromEntries(TILES.map((tile) => [tile.id, true]));

/** Opens the Calculate page with the draft as it is. */
const show = () => {
  router.start("/calculate");
  return render(<TestApp />);
};

/**
 * Opens the Calculate page with a draft that is ready to calculate, except that
 * only this form is ticked and nothing has been entered in it yet.
 */
const open = (step: AssetStepId) => {
  const draft = confirmPrices(exampleDraft({ owned: { [step]: true } }));
  const none = { ...draft.none };
  delete none[step];
  draftStore.update(() => ({ ...draft, none }));
  return show();
};

beforeEach(() => {
  window.localStorage.clear();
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
const calculate = () => click("Calculate");
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const group = (name: string | RegExp) => screen.getByRole("group", { name });
const choose = (groupName: string | RegExp, option: string) =>
  fireEvent.click(within(group(groupName)).getByRole("button", { name: option }));
const pressed = (groupName: string | RegExp, option: string) =>
  within(group(groupName)).getByRole("button", { name: option }).getAttribute("aria-pressed");
const described = (element: HTMLElement) =>
  (element.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ");
const page = () => document.body.textContent!;
/** The part of the page that holds a form, opened as a person would. */
const form = (step: AssetStepId) => {
  openPart(step);
  return document.getElementById(`form-${step}`)!;
};
/** Back from the result, as the browser's Back button does. */
const back = () => act(() => router.back());

/** Cash only, with every step after business stock answered "I have none". */
function cashOnly(changes: Partial<Draft> = {}, skipped: (keyof typeof NO_LATER_ITEMS)[] = []) {
  const none: Draft["none"] = {
    gold: true,
    bank: true,
    silver: true,
    "business-stock": true,
    ...NO_LATER_ITEMS,
  };
  for (const step of skipped) delete none[step];
  return exampleDraft({ cash: "10,00,000", bankAccounts: [], goldItems: [], none, ...changes });
}

describe("the forms", () => {
  it("are the 12 forms, the later ones in order", () => {
    expect(NUMBERED_STEPS.map((step) => step.topic)).toEqual([
      "Cash", "Bank balances", "Gold", "Silver", "Business stock", "Money owed to you",
      "Shares and prize bonds", "Plots", "Committee (BC)", "Provident fund", "Debts",
      "Bank deduction",
    ]);
  });

  it("show the later forms on the one page, in order, when every tile is ticked", () => {
    draftStore.update(() => ({ ...cashOnly(), owned: ALL }));
    show();
    // Each form's question, in every part of the page, open or folded.
    const titles = [...document.querySelectorAll("[data-fold] h3")].map((h) => h.textContent);
    const later = [
      "Does anyone owe you money?",
      "Do you have any shares or prize bonds?",
      "Do you have any plots or property?",
      "Are you in a committee (BC)?",
      "Do you have a provident fund?",
      "Do you owe any money?",
      "Did your bank deduct zakat on 1st Ramadan?",
    ];
    // In the order of the tiles: the common ones, then the rarer situations.
    expect(titles.filter((title) => later.includes(title!))).toEqual([
      "Do you have any shares or prize bonds?",
      "Do you have any plots or property?",
      "Does anyone owe you money?",
      "Do you owe any money?",
      "Are you in a committee (BC)?",
      "Do you have a provident fund?",
      "Did your bank deduct zakat on 1st Ramadan?",
    ]);
  });
});

describe.each([
  ["money-owed", "Add money owed to you"],
  ["shares", "Add shares"],
  ["plots", "Add plot or property"],
  ["committee", "Add committee"],
  ["provident-fund", "Add provident fund"],
  ["debts", "Add debt due now"],
] as const)("%s", (step, add) => {
  it("needs an entry or Skip, and says so at the add button", () => {
    open(step);
    calculate();
    expect(router.path).toBe("/calculate");
    expect(document.activeElement).toBe(button(add));
    expect(described(button(add))).toContain("Add at least one, or press Skip");
  });

  it("skips with I have none, which is kept on coming back", () => {
    open(step);
    click(/^Skip/);
    expect(draftStore.get().none[step]).toBe(true);
    expect(form(step).textContent).toContain("You skipped this form");
    expect(screen.queryByRole("button", { name: add })).toBeNull();

    cleanup();
    show();
    expect(form(step).textContent).toContain("You skipped this form");
    calculate();
    expect(router.path).toBe("/result");
  });

  it("forgets the skip once something is added, and then asks before skipping", () => {
    open(step);
    click(/^Skip/);
    click(/after all$/);
    click(add);
    click(/^Skip/);
    expect(page()).toContain("Your entries here will be removed.");
    expect(draftStore.get().none[step]).toBeFalsy();
  });

  it("has a Why? disclosure with a source", () => {
    open(step);
    const why = within(form(step)).getByText("Why?").closest("details")!;
    expect(within(why).getAllByRole("link").length).toBeGreaterThan(0);
  });
});

describe("money owed to you", () => {
  it("asks who, how much and whether it is expected back, in the engine's terms", () => {
    open("money-owed");
    click("Add money owed to you");
    expect(document.activeElement).toBe(screen.getByLabelText("Who owes you (optional)"));

    calculate();
    const amount = screen.getByLabelText("Amount owed (Rs)");
    expect(described(amount)).toContain("Enter a number, like 2 or 2.5");
    expect(document.activeElement).toBe(amount);
    const answer = group("Do you expect it back?");
    expect(described(answer)).toContain("Choose strong or doubtful");
    expect(described(answer)).toContain("Strong means you expect it to come back");
    expect(within(answer).getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Strong: expected back",
      "Doubtful: not expected back",
    ]);
  });

  it("shows a running total, and says money not expected back is not counted", () => {
    open("money-owed");
    click("Add money owed to you");
    type("Who owes you (optional)", "Brother");
    type("Amount owed (Rs)", "2,00,000");
    choose("Do you expect it back?", "Strong: expected back");
    expect(page()).toContain("Money owed to you so far: Rs 2,00,000. Expected back: Rs 2,00,000");

    choose("Do you expect it back?", "Doubtful: not expected back");
    expect(page()).toContain("Expected back: Rs 0");
    expect(page()).toContain("Listed as not counted. Nothing is owed on it unless it is repaid.");
    calculate();
    expect(router.path).toBe("/result");
  });

  it("shows the scholar note about paying for past years", () => {
    open("money-owed");
    const note = screen.getByRole("complementary", { name: /Ask your scholar/ });
    expect(note.textContent).toContain("Pay every year by default");
    expect(note.textContent).toContain("paying for all past years when it is returned");
  });
});

describe("shares and prize bonds", () => {
  it("asks for a name, a value and why the shares are held", () => {
    open("shares");
    click("Add shares");
    calculate();
    expect(described(screen.getByLabelText("Market value (Rs)"))).toContain("Enter a number");
    expect(described(group("Why do you hold them?"))).toContain("Choose why you hold");
  });

  it("asks for the zakatable part only for long-term shares, and says what happens if it is empty", () => {
    open("shares");
    click("Add shares");
    expect(screen.queryByLabelText(/Zakatable part/)).toBeNull();

    choose("Why do you hold them?", "Bought to trade");
    expect(screen.queryByLabelText(/Zakatable part/)).toBeNull();
    choose("Why do you hold them?", "Held long term for dividends");
    expect(pressed("Why do you hold them?", "Held long term for dividends")).toBe("true");
    const part = screen.getByLabelText("Zakatable part (Rs, optional)");
    expect(described(part)).toContain("The full market value is then counted");
  });

  it("refuses a zakatable part above the market value, using the engine's words", () => {
    open("shares");
    click("Add shares");
    type("Market value (Rs)", "4,00,000");
    choose("Why do you hold them?", "Held long term for dividends");
    type("Zakatable part (Rs, optional)", "5,00,000");
    calculate();
    expect(described(screen.getByLabelText("Zakatable part (Rs, optional)"))).toContain(
      MESSAGES.zakatablePart,
    );
    expect(router.path).toBe("/calculate");

    type("Zakatable part (Rs, optional)", "1,00,000");
    calculate();
    expect(router.path).toBe("/result");
  });

  it("has a separate list for prize bonds, each with its total", () => {
    open("shares");
    click("Add prize bonds");
    type("Face value (Rs)", "1,00,000");
    expect(page()).toContain("Prize bonds so far: Rs 1,00,000");
    calculate();
    expect(router.path).toBe("/result");
    expect(draftStore.get().prizeBonds).toHaveLength(1);
  });

  it("shows the scholar notes for long-term shares and prize bonds", () => {
    open("shares");
    const notes = screen.getAllByRole("complementary").map((note) => note.textContent);
    expect(notes.some((text) => text?.includes("zakatable share"))).toBe(true);
    expect(notes.some((text) => text?.includes("Counted at face value"))).toBe(true);
  });
});

describe("plots", () => {
  it("asks for the current market value, not the price paid", () => {
    open("plots");
    click("Add plot or property");
    expect(described(screen.getByLabelText("Current market value (Rs)"))).toContain(
      "not what you paid for it",
    );
    expect(page()).toContain("counted only if it was bought with a firm intention to resell");
  });

  it("asks for the intention, and says a plot with no firm resale intention is not counted", () => {
    open("plots");
    click("Add plot or property");
    type("Current market value (Rs)", "5,00,000");
    calculate();
    expect(described(group("What do you mean to do with it?"))).toContain(
      "Choose what you intend now",
    );

    choose("What do you mean to do with it?", "Resell it (firm intention)");
    expect(page()).not.toContain("Not counted: there is no firm intention");
    expect(page()).toContain("Held to resell: Rs 5,00,000");

    choose("What do you mean to do with it?", "Live in it");
    expect(page()).toContain("Not counted: there is no firm intention to resell it.");
    expect(page()).toContain("Held to resell: Rs 0");

    choose("What do you mean to do with it?", "Not clear yet");
    expect(page()).toContain("Not counted until it is sold; then the cash is counted");
    calculate();
    expect(router.path).toBe("/result");
  });

  it("keeps the answer going back and forth", () => {
    open("plots");
    click("Add plot or property");
    type("Current market value (Rs)", "5,00,000");
    choose("What do you mean to do with it?", "Rent it out");
    calculate();
    back();
    // Every part is finished, so the page opens with them all folded.
    openPart("plots");
    expect((screen.getByLabelText("Current market value (Rs)") as HTMLInputElement).value).toBe(
      "5,00,000",
    );
    expect(pressed("What do you mean to do with it?", "Rent it out")).toBe("true");
  });
});

describe("committee (BC)", () => {
  const committee = (paidIn: string, received: string) => {
    open("committee");
    click("Add committee");
    type("Paid in so far (Rs)", paidIn);
    type("Amount received (Rs)", received);
  };

  it("asks for what was paid in and what was received", () => {
    open("committee");
    click("Add committee");
    calculate();
    expect(described(screen.getByLabelText("Paid in so far (Rs)"))).toContain("Enter a number");
    expect(described(screen.getByLabelText("Amount received (Rs)"))).toContain(
      "Enter 0 if you have not received it yet",
    );
  });

  it("does not ask about repayment when nothing, or no more than was paid, was received", () => {
    committee("60,000", "0");
    expect(screen.queryByRole("group", { name: /paid back/ })).toBeNull();
    expect(page()).toContain("Paid in so far: Rs 60,000. Received: Rs 0");
    calculate();
    expect(router.path).toBe("/result");
  });

  it("asks whether the extra will be repaid within the year when more was received", () => {
    committee("40,000", "1,20,000");
    const question = group(/Will the extra Rs 80,000 be paid back within the coming Islamic year\?/);
    calculate();
    expect(described(question)).toContain(MESSAGES.committeeRepayment);
    expect(router.path).toBe("/calculate");

    choose(/Will the extra/, "Yes");
    calculate();
    expect(router.path).toBe("/result");
    expect(draftStore.get().committees[0].repaidWithinYear).toBe(true);
  });

  it("explains a committee received for less than was paid in, in plain words", () => {
    committee("40,000", "10,000");
    calculate();

    const received = screen.getByLabelText("Amount received (Rs)");
    expect(router.path).toBe("/calculate");
    expect(document.activeElement).toBe(received);
    const message = described(received);
    expect(message).toContain("The rules do not cover a committee where some money was received");
    expect(message).toContain("Ask a scholar");
    expect(message).not.toMatch(/undefined|\[object|committees\.|path/);

    type("Amount received (Rs)", "0");
    calculate();
    expect(router.path).toBe("/result");
  });

  it("shows the scholar note about the committee rules", () => {
    open("committee");
    expect(screen.getByRole("complementary", { name: /Ask your scholar/ }).textContent).toContain(
      "UK source",
    );
  });
});

describe("provident fund", () => {
  it("asks how it is deducted, whether it was received, and the amount still held", () => {
    open("provident-fund");
    click("Add provident fund");
    calculate();
    expect(described(group("How is it deducted?"))).toContain("Choose compulsory or voluntary");
    expect(described(group("Have you received it?"))).toContain("Choose yes or no");
    expect(described(screen.getByLabelText("Amount still held (Rs)"))).toContain("Enter a number");
  });

  it("explains the amount differently once it has been received", () => {
    open("provident-fund");
    click("Add provident fund");
    expect(described(screen.getByLabelText("Amount still held (Rs)"))).toContain(
      "The amount in the fund",
    );
    choose("Have you received it?", "Yes");
    expect(described(screen.getByLabelText("Amount still held (Rs)"))).toContain(
      "Only what you still hold and have not entered anywhere else",
    );
    expect(pressed("Have you received it?", "Yes")).toBe("true");
  });

  it("goes on once everything is answered", () => {
    open("provident-fund");
    click("Add provident fund");
    choose("How is it deducted?", "Compulsory");
    choose("Have you received it?", "No");
    type("Amount still held (Rs)", "3,00,000");
    expect(page()).toContain("Provident fund amounts so far: Rs 3,00,000");
    calculate();
    expect(router.path).toBe("/result");
  });
});

describe("debts", () => {
  it("lists debts due now with a running total", () => {
    open("debts");
    click("Add debt due now");
    type("Amount due (Rs)", "1,00,000");
    expect(page()).toContain("Debts due now so far: Rs 1,00,000");
  });

  it("shows what an instalment debt subtracts, never more than is owed", () => {
    open("debts");
    click("Add instalment debt");
    type("Amount still owed (Rs)", "50,00,000");
    type("One instalment (Rs)", "1,00,000");
    type("Instalments due in the coming Islamic year", "12");
    expect(page()).toContain("To be subtracted: Rs 12,00,000");
    expect(page()).not.toContain("all you still owe");

    type("Amount still owed (Rs)", "5,00,000");
    expect(page()).toContain("To be subtracted: Rs 5,00,000. This is all you still owe, and never more.");
    expect(page()).toContain("To be subtracted for instalment debts so far: Rs 5,00,000");
  });

  it("checks the count of instalments", () => {
    open("debts");
    click("Add instalment debt");
    type("Amount still owed (Rs)", "5,00,000");
    type("One instalment (Rs)", "1,00,000");
    choose("How often is an instalment paid?", "Monthly");
    calculate();
    const count = screen.getByLabelText("Instalments due in the coming Islamic year");
    expect(described(count)).toContain("Enter a number");
    expect(described(count)).toContain("this can be 12 at most");
    type("Instalments due in the coming Islamic year", "1.5");
    expect(described(count)).toContain("Enter a whole number");
    type("Instalments due in the coming Islamic year", "2");
    calculate();
    expect(router.path).toBe("/result");
  });

  it("takes deferred mahr as an optional amount and refers it to a scholar", () => {
    open("debts");
    const mahr = screen.getByLabelText("Deferred mahr you owe (Rs, optional)");
    expect(described(mahr)).toContain("not subtracted");
    type("Deferred mahr you owe (Rs, optional)", "abc");
    calculate();
    expect(described(mahr)).toContain("Enter a number");

    type("Deferred mahr you owe (Rs, optional)", "1,00,000");
    calculate();
    expect(router.path).toBe("/result");
    expect(page()).toBeDefined();
  });

  it("shows the scholar notes for long-term debts and mahr, and has no setting", () => {
    open("debts");
    const notes = screen.getAllByRole("complementary").map((note) => note.textContent!);
    expect(notes.some((text) => text.includes("One year of instalments, only the next"))).toBe(true);
    expect(notes.some((text) => text.includes("deferred mahr"))).toBe(true);
    expect(within(form("debts")).queryByRole("combobox")).toBeNull();
  });
});

describe("bank deduction", () => {
  it("asks for the amount, and explains that scholars differ", () => {
    open("bank-deduction");
    expect(page()).toContain("banks deduct 2.5% on 1st Ramadan");
    const note = screen.getByRole("complementary", { name: /Ask your scholar/ });
    expect(note.textContent).toContain("Does zakat deducted by the bank on 1st Ramadan count");
    expect(note.textContent).toContain("Not decided. Both results are shown.");

    calculate();
    const field = screen.getByLabelText("Amount the bank deducted on 1st Ramadan (Rs)");
    expect(document.activeElement).toBe(field);
    expect(described(field)).toContain("Enter a number, like 2 or 2.5");

    type("Amount the bank deducted on 1st Ramadan (Rs)", "10,000");
    calculate();
    expect(router.path).toBe("/result");
  });

  it("can be skipped, and then nothing was deducted", () => {
    open("bank-deduction");
    click(/^Skip/);
    expect(draftStore.get().none["bank-deduction"]).toBe(true);
    expect(form("bank-deduction").textContent).toContain("You skipped this form");
    calculate();
    expect(router.path).toBe("/result");
  });
});


describe("every form filled in, where the review used to list it", () => {
  const filled = () =>
    exampleDraft({
      owned: ALL,
      moneyOwed: [{ id: 10, name: "Brother", amount: "2,00,000", expectation: "strong" }],
      shares: [
        { id: 11, name: "Bank shares", value: "4,00,000", purpose: "long-term", zakatablePart: "1,00,000" },
      ],
      prizeBonds: [{ id: 12, name: "", value: "50,000" }],
      plots: [{ id: 13, name: "DHA plot", value: "5,00,000", intention: "resell" }],
      committees: [
        { id: 14, name: "Office", paidIn: "40,000", received: "1,20,000", repaidWithinYear: true },
      ],
      providentFunds: [
        { id: 15, name: "GP fund", contribution: "compulsory", received: false, amount: "3,00,000" },
      ],
      dueDebts: [{ id: 16, name: "Rent", amount: "20,000" }],
      loans: [
        {
          id: 17, name: "House", outstanding: "50,00,000", instalment: "1,00,000",
          frequency: "monthly", count: "12",
        },
      ],
      deferredMahr: "1,00,000",
      bankDeduction: "10,000",
      none: { silver: true, "business-stock": true },
      nextId: 20,
    });
  const values = (step: AssetStepId) =>
    within(form(step))
      .queryAllByRole("textbox")
      .map((input) => (input as HTMLInputElement).value);
  const chosen = (step: AssetStepId) =>
    within(form(step))
      .queryAllByRole("button", { pressed: true })
      .map((choice) => choice.textContent);

  it("shows every later form, each under its title", () => {
    draftStore.update(filled);
    show();
    for (const [step, title] of [
      ["money-owed", "Does anyone owe you money?"],
      ["shares", "Do you have any shares or prize bonds?"],
      ["plots", "Do you have any plots or property?"],
      ["committee", "Are you in a committee (BC)?"],
      ["provident-fund", "Do you have a provident fund?"],
      ["debts", "Do you owe any money?"],
      ["bank-deduction", "Did your bank deduct zakat on 1st Ramadan?"],
    ] as const) {
      expect(within(form(step)).getByRole("heading", { level: 3, name: title })).toBeDefined();
    }
  });

  it("shows every value entered, in its field", () => {
    draftStore.update(filled);
    show();
    expect(values("money-owed")).toEqual(["Brother", "2,00,000"]);
    expect(chosen("money-owed")).toEqual(["Strong: expected back"]);
    expect(values("shares")).toEqual(["Bank shares", "4,00,000", "1,00,000", "", "50,000"]);
    expect(chosen("shares")).toEqual(["Held long term for dividends"]);
    expect(values("plots")).toEqual(["DHA plot", "5,00,000"]);
    expect(chosen("plots")).toEqual(["Resell it (firm intention)"]);
    expect(values("committee")).toEqual(["Office", "40,000", "1,20,000"]);
    expect(chosen("committee")).toEqual(["Yes"]);
    expect(values("provident-fund")).toEqual(["GP fund", "3,00,000"]);
    expect(chosen("provident-fund")).toEqual(["Compulsory", "No"]);
    expect(values("debts")).toEqual(["Rent", "20,000", "House", "50,00,000", "1,00,000", "12", "1,00,000"]);
    expect(chosen("debts")).toEqual(["Monthly"]);
    expect(values("bank-deduction")).toEqual(["10,000"]);
    expect(page()).toContain("To be subtracted: Rs 12,00,000");

    calculate();
    expect(router.path).toBe("/result");
  });

  it("shows skipped forms and asks about unanswered ones", () => {
    draftStore.update(() => ({ ...cashOnly(), owned: ALL }));
    show();
    expect(form("plots").textContent).toContain("You skipped this form: I have no plots or property.");
    cleanup();
    draftStore.update(() => ({ ...cashOnly(), owned: ALL, none: {} }));
    show();
    calculate();
    expect(
      screen.getByRole("link", {
        name: "Committee (BC): Add at least one, or press Skip if you have none",
      }),
    ).toBeDefined();
  });

  it("changes an answer in place, and keeps it after the result", () => {
    draftStore.update(filled);
    show();
    fireEvent.click(within(form("plots")).getByRole("button", { name: "Keep it" }));
    calculate();
    expect(router.path).toBe("/result");
    back();
    expect(chosen("plots")).toEqual(["Keep it"]);
    expect(draftStore.get().plots[0].intention).toBe("keep");
  });

  it("no longer has the not covered notice", () => {
    draftStore.update(filled);
    show();
    expect(page()).not.toContain("Not covered yet");
    expect(screen.queryByRole("complementary", { name: "Not covered yet" })).toBeNull();
  });
});


describe("the result", () => {
  const result = (changes: Partial<Draft>) => {
    const free: (keyof typeof NO_LATER_ITEMS)[] = ["bank-deduction"];
    const draft = cashOnly(changes, free);
    // A step with entries is answered by them, whatever "I have none" says.
    draftStore.update(() => draft);
    return render(<ResultScreen />);
  };
  const section = (name: string) => screen.getByRole("heading", { name }).closest("section")!;

  it("shows the bank deduction both ways, with the amount entered and the scholar note", () => {
    result({ bankDeduction: "10,000" });
    expect(
      screen.getByRole("heading", { name: "Your bank cut Rs 10,000 on 1st Ramadan" }),
    ).toBeDefined();
    expect(page()).toContain("Scholars differ on this. Ask your scholar which applies to you.");

    const both = (name: string) => screen.getByRole("heading", { name }).parentElement!.textContent;
    expect(both("If the bank deduction counts")).toContain("Counted as paidRs 10,000");
    expect(both("If the bank deduction counts")).toContain("Rs 15,000");
    expect(both("If it does not")).toContain("Counted as paidRs 0");
    expect(both("If it does not")).toContain("Rs 25,000");
    // The zakat amount itself is the same.
    expect(page()).toContain("Exact amount: Rs 25,000");
  });

  it("has no bank block when nothing was deducted", () => {
    draftStore.update(() => cashOnly());
    render(<ResultScreen />);
    expect(page()).not.toContain("Your bank cut");
    expect(page()).toContain("Rs 25,000");
  });

  it("shows the new lines of the report", () => {
    result({
      bankDeduction: "0",
      plots: [{ id: 10, name: "DHA plot", value: "5,00,000", intention: "resell" }],
      shares: [
        { id: 11, name: "Bank shares", value: "4,00,000", purpose: "long-term", zakatablePart: "" },
      ],
      committees: [
        { id: 12, name: "Office", paidIn: "40,000", received: "1,20,000", repaidWithinYear: true },
      ],
      loans: [
        {
          id: 13, name: "House", outstanding: "5,00,000", instalment: "1,00,000",
          frequency: "monthly", count: "12",
        },
      ],
      deferredMahr: "1,00,000",
      nextId: 20,
    });
    const owned = section("What you own").textContent!;
    expect(owned).toContain("DHA plot");
    expect(owned).toContain("Long-term shares at full market value, because no zakatable part was entered");

    const debts = section("Debts subtracted").textContent!;
    expect(debts).toContain("Office");
    expect(debts).toContain("Owed: Rs 80,000");
    expect(debts).toContain("House");
    expect(debts).toContain("Deferred mahr");
    expect(debts).toContain("The app does not subtract deferred mahr. Ask a scholar.");
    expect(debts).not.toContain("does not ask about debts yet");
  });

  it("lists a plot kept as not counted", () => {
    result({
      bankDeduction: "0",
      plots: [{ id: 10, name: "DHA plot", value: "5,00,000", intention: "keep" }],
      nextId: 20,
    });
    expect(section("Not counted").textContent).toContain("DHA plot");
    expect(section("Not counted").textContent).toContain("No firm intention to resell");
    expect(page()).not.toContain("Not covered yet");
  });

  it("asks for what is missing when a new step is unanswered", () => {
    draftStore.update(() => ({ ...emptyDraft(), cash: "5" }));
    render(<ResultScreen />);
    expect(page()).toContain("The result cannot be calculated yet");
    expect(page()).not.toContain("Not covered yet");
  });
});

describe("how often an instalment is paid", () => {
  const countLabel = "Instalments due in the coming Islamic year";
  const addLoan = () => {
    open("debts");
    click("Add instalment debt");
    type("Amount still owed (Rs)", "50,00,000");
    type("One instalment (Rs)", "1,00,000");
  };

  it("asks how often, with the four choices", () => {
    addLoan();
    expect(
      within(group("How often is an instalment paid?")).getAllByRole("button").map((b) => b.textContent),
    ).toEqual(["Monthly", "Quarterly", "Half-yearly", "Yearly"]);
  });

  it("says the most that can be entered, for each choice", () => {
    addLoan();
    expect(described(screen.getByLabelText(countLabel))).toContain(
      "Choose how often an instalment is paid first",
    );
    for (const [choice, cap] of [["Monthly", 12], ["Quarterly", 4], ["Half-yearly", 2], ["Yearly", 1]] as const) {
      choose("How often is an instalment paid?", choice);
      expect(described(screen.getByLabelText(countLabel))).toContain(
        `this can be ${cap} at most`,
      );
    }
  });

  it("shows a clear error above the cap and keeps the number as typed", () => {
    addLoan();
    choose("How often is an instalment paid?", "Quarterly");
    type(countLabel, "6");
    calculate();

    const count = screen.getByLabelText(countLabel) as HTMLInputElement;
    expect(router.path).toBe("/calculate");
    expect(document.activeElement).toBe(count);
    expect(count.value).toBe("6");
    expect(described(count)).toContain(
      "Paid quarterly, at most 4 instalments fall in one year. Enter 4 or fewer",
    );
    expect(page()).not.toContain("To be subtracted: Rs 6");

    type(countLabel, "4");
    expect(count.getAttribute("aria-invalid")).toBeNull();
    expect(page()).toContain("To be subtracted: Rs 4,00,000");
    calculate();
    expect(router.path).toBe("/result");
  });

  it("asks for the frequency before going on", () => {
    addLoan();
    type(countLabel, "12");
    calculate();
    expect(described(group("How often is an instalment paid?"))).toContain(
      "Choose how often the instalments are paid",
    );
    expect(router.path).toBe("/calculate");
  });

  it("keeps the choice going back and forth", () => {
    addLoan();
    choose("How often is an instalment paid?", "Yearly");
    type(countLabel, "1");
    calculate();
    expect(router.path).toBe("/result");
    back();
    openPart("debts");
    expect(pressed("How often is an instalment paid?", "Yearly")).toBe("true");
  });

  it("stops Calculate for a debt saved without one, and says where", () => {
    const old = cashOnly(
      {
        owned: ALL,
        loans: [
          {
            id: 5, name: "House", outstanding: "50,00,000", instalment: "1,00,000",
            frequency: null, count: "12",
          },
        ],
        nextId: 6,
      },
      ["debts"],
    );
    draftStore.update(() => old);
    show();

    calculate();
    expect(router.path).toBe("/calculate");
    const link = screen.getByRole("link", {
      name: "Debts: Choose how often the instalments are paid",
    });
    fireEvent.click(link);
    expect(router.path).toBe("/calculate");
    expect(group("How often is an instalment paid?").contains(document.activeElement)).toBe(true);

    choose("How often is an instalment paid?", "Monthly");
    calculate();
    expect(router.path).toBe("/result");
    expect(draftStore.get().loans[0].frequency).toBe("monthly");
  });
});

describe("the bank balances question", () => {
  const hint =
    "Say whether the bank balances you entered were taken before or after this deduction";
  const question = "Were the bank balances you entered taken before this deduction?";

  it("is asked once an amount is entered, with the one-line hint, and saved", () => {
    open("bank-deduction");
    expect(screen.queryByRole("group", { name: question })).toBeNull();

    type("Amount the bank deducted on 1st Ramadan (Rs)", "10,000");
    const answer = group(question);
    expect(described(answer)).toContain(hint);
    expect(pressed(question, "Yes")).toBe("false");

    choose(question, "Yes");
    expect(draftStore.get().balancesBeforeDeduction).toBe(true);
    choose(question, "No");
    expect(draftStore.get().balancesBeforeDeduction).toBe(false);
    expect(pressed(question, "No")).toBe("true");
  });

  it("does not stop the person going on without an answer", () => {
    open("bank-deduction");
    type("Amount the bank deducted on 1st Ramadan (Rs)", "10,000");
    calculate();
    expect(router.path).toBe("/result");
  });

  const withDeduction = (before: boolean | null) =>
    cashOnly({ bankDeduction: "10,000", balancesBeforeDeduction: before }, ["bank-deduction"]);

  it.each([
    [true, "Yes"],
    [false, "No"],
    [null, "Not answered"],
  ] as const)("shows %s on the Calculate page, where the review showed it", (before, shown) => {
    draftStore.update(() => ({ ...withDeduction(before), owned: ALL }));
    show();
    openPart("bank-deduction");
    const answer = within(group(question))
      .queryAllByRole("button", { pressed: true })
      .map((choice) => choice.textContent);
    expect(answer).toEqual(shown === "Not answered" ? [] : [shown]);
  });

  it.each([
    [true, "You said the bank balances you entered were taken before this deduction. Scholars to confirm."],
    [false, "You said the bank balances you entered were taken after this deduction. Scholars to confirm."],
    [null, "You did not say whether the bank balances you entered were taken before or after this deduction. Scholars to confirm."],
  ] as const)("shows a flagged note on the result for %s, and calculates the same", (before, note) => {
    draftStore.update(() => withDeduction(before));
    render(<ResultScreen />);
    expect(page()).toContain(note);
    expect(page()).toContain("Exact amount: Rs 25,000");
    expect(page()).toContain("Rs 15,000");
  });

  it("shows no note when nothing was deducted", () => {
    draftStore.update(() => cashOnly());
    render(<ResultScreen />);
    expect(page()).not.toContain("Scholars to confirm");
  });
});
