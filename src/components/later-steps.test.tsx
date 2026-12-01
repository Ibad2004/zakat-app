// The screens for the steps after business stock, from the wizard to the result.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useSyncExternalStore, type ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MESSAGES } from "@/lib/zakat/schema";
import { emptyDraft, type Draft } from "@/lib/draft/draft";
import { NUMBERED_STEPS, type StepId } from "@/lib/draft/steps";
import { draftStore } from "@/lib/draft/store";
import { exampleDraft, NO_LATER_ITEMS } from "@/lib/draft/test-helpers";
import { appStorage } from "@/lib/storage/appStorage";
import { WizardRoute } from "./FlowRoutes";
import { ResultScreen } from "./ResultScreen";
import { ReviewScreen } from "./ReviewScreen";

const router = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const state = {
    path: "/wizard/money-owed",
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
const title = () => screen.getByRole("heading", { level: 1 }).textContent;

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

describe("progress", () => {
  it("shows 12 numbered steps, and the later ones in order", () => {
    expect(NUMBERED_STEPS.map((step) => step.topic)).toEqual([
      "Cash", "Bank balances", "Gold", "Silver", "Business stock", "Money owed to you",
      "Shares and prize bonds", "Plots", "Committee (BC)", "Provident fund", "Debts",
      "Bank deduction",
    ]);
  });

  it.each([
    ["money-owed", "Step 6 of 12: Money owed to you", "Next: shares and prize bonds"],
    ["shares", "Step 7 of 12: Shares and prize bonds", "Next: plots"],
    ["plots", "Step 8 of 12: Plots", "Next: committee (BC)"],
    ["committee", "Step 9 of 12: Committee (BC)", "Next: provident fund"],
    ["provident-fund", "Step 10 of 12: Provident fund", "Next: debts"],
    ["debts", "Step 11 of 12: Debts", "Next: bank deduction"],
    ["bank-deduction", "Step 12 of 12: Bank deduction", "Next: prices"],
  ])("%s says where it is and what comes next", (step, header, next) => {
    draftStore.update(() => cashOnly());
    open(`/wizard/${step}`);
    expect(screen.getByText(header)).toBeDefined();
    expect(button(next)).toBeDefined();
  });

  it("fills the bar to the step reached, and shows prices without a number", () => {
    open("/wizard/committee");
    const done = () =>
      document.querySelectorAll("[data-done=true]").length + "/" +
      document.querySelectorAll("[data-done]").length;
    expect(done()).toBe("9/12");
    cleanup();
    open("/wizard/prices");
    expect(page()).not.toMatch(/Step \d+ of/);
    expect(done()).toBe("12/12");
  });

  it("goes back one step at a time, in order", () => {
    open("/wizard/prices");
    for (const expected of [
      "Did your bank deduct zakat on 1st Ramadan?",
      "Do you owe any money?",
      "Do you have a provident fund?",
      "Are you in a committee (BC)?",
      "Do you have any plots or property?",
      "Do you have any shares or prize bonds?",
      "Does anyone owe you money?",
      "Do you have any business stock?",
    ]) {
      fireEvent.click(screen.getByRole("link", { name: "Back" }));
      expect(title()).toBe(expected);
    }
  });
});

describe.each([
  ["money-owed", "Add money owed to you", "I have no money owed to me", "Next: shares and prize bonds"],
  ["shares", "Add shares", "I have no shares or prize bonds", "Next: plots"],
  ["plots", "Add plot or property", "I have no plots or property", "Next: committee (BC)"],
  ["committee", "Add committee", "I have no committee (BC)", "Next: provident fund"],
  ["provident-fund", "Add provident fund", "I have no provident fund", "Next: debts"],
  ["debts", "Add debt due now", "I have no debts", "Next: bank deduction"],
] as const)("%s", (step, add, skip, next) => {
  it("needs an entry or I have none, and says so at the add button", () => {
    open(`/wizard/${step}`);
    click(next);
    expect(router.path).toBe(`/wizard/${step}`);
    expect(document.activeElement).toBe(button(add));
    expect(described(button(add))).toContain("Add at least one");
  });

  it("skips with I have none, which is kept on coming back", () => {
    open(`/wizard/${step}`);
    click(skip);
    expect(draftStore.get().none[step]).toBe(true);
    expect(router.path).not.toBe(`/wizard/${step}`);

    act(() => router.push(`/wizard/${step}`));
    expect(page()).toContain(`You chose: ${skip}`);
    click(next);
    expect(router.path).not.toBe(`/wizard/${step}`);
  });

  it("offers I have none only while empty, and forgets it once something is added", () => {
    open(`/wizard/${step}`);
    click(skip);
    act(() => router.push(`/wizard/${step}`));
    click(add);
    expect(screen.queryByRole("button", { name: skip })).toBeNull();
    expect(draftStore.get().none[step]).toBe(false);
  });

  it("has a Why? disclosure with a source", () => {
    open(`/wizard/${step}`);
    const why = screen.getByText("Why?").closest("details")!;
    expect(within(why).getAllByRole("link").length).toBeGreaterThan(0);
  });
});

describe("money owed to you", () => {
  it("asks who, how much and whether it is expected back, in the engine's terms", () => {
    open("/wizard/money-owed");
    click("Add money owed to you");
    expect(document.activeElement).toBe(screen.getByLabelText("Who owes you (optional)"));

    click("Next: shares and prize bonds");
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
    open("/wizard/money-owed");
    click("Add money owed to you");
    type("Who owes you (optional)", "Brother");
    type("Amount owed (Rs)", "2,00,000");
    choose("Do you expect it back?", "Strong: expected back");
    expect(page()).toContain("Money owed to you so far: Rs 2,00,000. Expected back: Rs 2,00,000");

    choose("Do you expect it back?", "Doubtful: not expected back");
    expect(page()).toContain("Expected back: Rs 0");
    expect(page()).toContain("Listed as not counted. Nothing is owed on it unless it is repaid.");
    click("Next: shares and prize bonds");
    expect(router.path).toBe("/wizard/shares");
  });

  it("shows the scholar note about paying for past years", () => {
    open("/wizard/money-owed");
    const note = screen.getByRole("complementary", { name: /Ask your scholar/ });
    expect(note.textContent).toContain("Pay every year by default");
    expect(note.textContent).toContain("paying for all past years when it is returned");
  });
});

describe("shares and prize bonds", () => {
  it("asks for a name, a value and why the shares are held", () => {
    open("/wizard/shares");
    click("Add shares");
    click("Next: plots");
    expect(described(screen.getByLabelText("Market value (Rs)"))).toContain("Enter a number");
    expect(described(group("Why do you hold them?"))).toContain("Choose why you hold");
  });

  it("asks for the zakatable part only for long-term shares, and says what happens if it is empty", () => {
    open("/wizard/shares");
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
    open("/wizard/shares");
    click("Add shares");
    type("Market value (Rs)", "4,00,000");
    choose("Why do you hold them?", "Held long term for dividends");
    type("Zakatable part (Rs, optional)", "5,00,000");
    click("Next: plots");
    expect(described(screen.getByLabelText("Zakatable part (Rs, optional)"))).toContain(
      MESSAGES.zakatablePart,
    );
    expect(router.path).toBe("/wizard/shares");

    type("Zakatable part (Rs, optional)", "1,00,000");
    click("Next: plots");
    expect(router.path).toBe("/wizard/plots");
  });

  it("has a separate list for prize bonds, each with its total", () => {
    open("/wizard/shares");
    click("Add prize bonds");
    type("Face value (Rs)", "1,00,000");
    expect(page()).toContain("Prize bonds so far: Rs 1,00,000");
    click("Next: plots");
    expect(router.path).toBe("/wizard/plots");
    expect(draftStore.get().prizeBonds).toHaveLength(1);
  });

  it("shows the scholar notes for long-term shares and prize bonds", () => {
    open("/wizard/shares");
    const notes = screen.getAllByRole("complementary").map((note) => note.textContent);
    expect(notes.some((text) => text?.includes("zakatable share"))).toBe(true);
    expect(notes.some((text) => text?.includes("Counted at face value"))).toBe(true);
  });
});

describe("plots", () => {
  it("asks for the current market value, not the price paid", () => {
    open("/wizard/plots");
    click("Add plot or property");
    expect(described(screen.getByLabelText("Current market value (Rs)"))).toContain(
      "not what you paid for it",
    );
    expect(page()).toContain("counted only if it was bought with a firm intention to resell");
  });

  it("asks for the intention, and says a plot with no firm resale intention is not counted", () => {
    open("/wizard/plots");
    click("Add plot or property");
    type("Current market value (Rs)", "5,00,000");
    click("Next: committee (BC)");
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
    click("Next: committee (BC)");
    expect(router.path).toBe("/wizard/committee");
  });

  it("keeps the answer going back and forth", () => {
    open("/wizard/plots");
    click("Add plot or property");
    type("Current market value (Rs)", "5,00,000");
    choose("What do you mean to do with it?", "Rent it out");
    click("Next: committee (BC)");
    fireEvent.click(screen.getByRole("link", { name: "Back" }));
    expect((screen.getByLabelText("Current market value (Rs)") as HTMLInputElement).value).toBe(
      "5,00,000",
    );
    expect(pressed("What do you mean to do with it?", "Rent it out")).toBe("true");
  });
});

describe("committee (BC)", () => {
  const committee = (paidIn: string, received: string) => {
    open("/wizard/committee");
    click("Add committee");
    type("Paid in so far (Rs)", paidIn);
    type("Amount received (Rs)", received);
  };

  it("asks for what was paid in and what was received", () => {
    open("/wizard/committee");
    click("Add committee");
    click("Next: provident fund");
    expect(described(screen.getByLabelText("Paid in so far (Rs)"))).toContain("Enter a number");
    expect(described(screen.getByLabelText("Amount received (Rs)"))).toContain(
      "Enter 0 if you have not received it yet",
    );
  });

  it("does not ask about repayment when nothing, or no more than was paid, was received", () => {
    committee("60,000", "0");
    expect(screen.queryByRole("group", { name: /paid back/ })).toBeNull();
    expect(page()).toContain("Paid in so far: Rs 60,000. Received: Rs 0");
    click("Next: provident fund");
    expect(router.path).toBe("/wizard/provident-fund");
  });

  it("asks whether the extra will be repaid within the year when more was received", () => {
    committee("40,000", "1,20,000");
    const question = group(/Will the extra Rs 80,000 be paid back within the coming Islamic year\?/);
    click("Next: provident fund");
    expect(described(question)).toContain(MESSAGES.committeeRepayment);
    expect(router.path).toBe("/wizard/committee");

    choose(/Will the extra/, "Yes");
    click("Next: provident fund");
    expect(router.path).toBe("/wizard/provident-fund");
    expect(draftStore.get().committees[0].repaidWithinYear).toBe(true);
  });

  it("explains a committee received for less than was paid in, in plain words", () => {
    committee("40,000", "10,000");
    click("Next: provident fund");

    const received = screen.getByLabelText("Amount received (Rs)");
    expect(router.path).toBe("/wizard/committee");
    expect(document.activeElement).toBe(received);
    const message = described(received);
    expect(message).toContain("The rules do not cover a committee where some money was received");
    expect(message).toContain("Ask a scholar");
    expect(message).not.toMatch(/undefined|\[object|committees\.|path/);

    type("Amount received (Rs)", "0");
    click("Next: provident fund");
    expect(router.path).toBe("/wizard/provident-fund");
  });

  it("shows the scholar note about the committee rules", () => {
    open("/wizard/committee");
    expect(screen.getByRole("complementary", { name: /Ask your scholar/ }).textContent).toContain(
      "UK source",
    );
  });
});

describe("provident fund", () => {
  it("asks how it is deducted, whether it was received, and the amount still held", () => {
    open("/wizard/provident-fund");
    click("Add provident fund");
    click("Next: debts");
    expect(described(group("How is it deducted?"))).toContain("Choose compulsory or voluntary");
    expect(described(group("Have you received it?"))).toContain("Choose yes or no");
    expect(described(screen.getByLabelText("Amount still held (Rs)"))).toContain("Enter a number");
  });

  it("explains the amount differently once it has been received", () => {
    open("/wizard/provident-fund");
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
    open("/wizard/provident-fund");
    click("Add provident fund");
    choose("How is it deducted?", "Compulsory");
    choose("Have you received it?", "No");
    type("Amount still held (Rs)", "3,00,000");
    expect(page()).toContain("Provident fund amounts so far: Rs 3,00,000");
    click("Next: debts");
    expect(router.path).toBe("/wizard/debts");
  });
});

describe("debts", () => {
  it("lists debts due now with a running total", () => {
    open("/wizard/debts");
    click("Add debt due now");
    type("Amount due (Rs)", "1,00,000");
    expect(page()).toContain("Debts due now so far: Rs 1,00,000");
  });

  it("shows what an instalment debt subtracts, never more than is owed", () => {
    open("/wizard/debts");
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
    open("/wizard/debts");
    click("Add instalment debt");
    type("Amount still owed (Rs)", "5,00,000");
    type("One instalment (Rs)", "1,00,000");
    choose("How often is an instalment paid?", "Monthly");
    click("Next: bank deduction");
    const count = screen.getByLabelText("Instalments due in the coming Islamic year");
    expect(described(count)).toContain("Enter a number");
    expect(described(count)).toContain("this can be 12 at most");
    type("Instalments due in the coming Islamic year", "1.5");
    expect(described(count)).toContain("Enter a whole number");
    type("Instalments due in the coming Islamic year", "2");
    click("Next: bank deduction");
    expect(router.path).toBe("/wizard/bank-deduction");
  });

  it("takes deferred mahr as an optional amount and refers it to a scholar", () => {
    open("/wizard/debts");
    const mahr = screen.getByLabelText("Deferred mahr you owe (Rs, optional)");
    expect(described(mahr)).toContain("not subtracted");
    type("Deferred mahr you owe (Rs, optional)", "abc");
    click("Next: bank deduction");
    expect(described(mahr)).toContain("Enter a number");

    type("Deferred mahr you owe (Rs, optional)", "1,00,000");
    click("Next: bank deduction");
    expect(router.path).toBe("/wizard/bank-deduction");
    expect(page()).toBeDefined();
  });

  it("shows the scholar notes for long-term debts and mahr, and has no setting", () => {
    open("/wizard/debts");
    const notes = screen.getAllByRole("complementary").map((note) => note.textContent!);
    expect(notes.some((text) => text.includes("One year of instalments, only the next"))).toBe(true);
    expect(notes.some((text) => text.includes("deferred mahr"))).toBe(true);
    expect(screen.queryByRole("combobox")).toBeNull();
  });
});

describe("bank deduction", () => {
  it("asks for the amount, and explains that scholars differ", () => {
    open("/wizard/bank-deduction");
    expect(page()).toContain("banks deduct 2.5% on 1st Ramadan");
    const note = screen.getByRole("complementary", { name: /Ask your scholar/ });
    expect(note.textContent).toContain("Does zakat deducted by the bank on 1st Ramadan count");
    expect(note.textContent).toContain("Not decided. Both results are shown.");

    click("Next: prices");
    const field = screen.getByLabelText("Amount the bank deducted on 1st Ramadan (Rs)");
    expect(document.activeElement).toBe(field);
    expect(described(field)).toContain("Enter a number, like 2 or 2.5");

    type("Amount the bank deducted on 1st Ramadan (Rs)", "10,000");
    click("Next: prices");
    expect(router.path).toBe("/wizard/prices");
  });

  it("can be skipped, and then nothing was deducted", () => {
    open("/wizard/bank-deduction");
    click("I have no bank deduction");
    expect(draftStore.get().none["bank-deduction"]).toBe(true);
    expect(router.path).toBe("/wizard/prices");
  });
});

describe("review", () => {
  const filled = () =>
    exampleDraft({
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

  it("shows every new group, each with an Edit link back to the review", () => {
    draftStore.update(filled);
    open("/review");
    const sections = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    for (const topic of [
      "Money owed to you", "Shares and prize bonds", "Plots", "Committee (BC)",
      "Provident fund", "Debts", "Bank deduction",
    ]) {
      expect(sections).toContain(topic);
    }
    const edits = screen.getAllByRole("link", { name: /^Edit/ }).map((l) => l.getAttribute("href"));
    for (const step of [
      "money-owed", "shares", "plots", "committee", "provident-fund", "debts", "bank-deduction",
    ]) {
      expect(edits).toContain(`/wizard/${step}?from=review`);
    }
    expect(screen.getByRole("link", { name: "Edit committee (BC)" })).toBeDefined();
  });

  it("lists every value entered", () => {
    draftStore.update(filled);
    open("/review");
    for (const text of [
      "Brother", "strong: expected back", "Rs 2,00,000",
      "Bank shares", "held long term", "zakatable part Rs 1,00,000", "Rs 4,00,000", "Rs 50,000",
      "DHA plot", "Resell it (firm intention)", "Rs 5,00,000",
      "Office", "paid in Rs 40,000", "received Rs 1,20,000", "extra repaid within the year: yes",
      "GP fund", "compulsory, not received", "Rs 3,00,000",
      "Rent", "due now", "House", "owed Rs 50,00,000", "instalment Rs 1,00,000", "12 in the coming year", "Rs 12,00,000",
      "Deferred mahr", "listed, not subtracted", "Deducted on 1st Ramadan", "Rs 10,000",
    ]) {
      expect(page()).toContain(text);
    }
    expect((button("Calculate") as HTMLButtonElement).disabled).toBe(false);
  });

  it("shows skipped groups and unanswered ones", () => {
    draftStore.update(() => cashOnly());
    open("/review");
    expect(page()).toContain("Skipped: I have no plots or property");
    cleanup();
    draftStore.update(() => ({ ...cashOnly(), none: {} }));
    open("/review");
    expect(
      screen.getByRole("link", { name: "Committee (BC): This step has not been answered" }),
    ).toBeDefined();
  });

  it("returns to the review after editing a group", () => {
    draftStore.update(filled);
    open("/review");
    fireEvent.click(screen.getByRole("link", { name: "Edit plots" }));
    expect(title()).toBe("Do you have any plots or property?");
    choose("What do you mean to do with it?", "Keep it");
    click("Back to review");
    expect(router.path).toBe("/review");
    expect(page()).toContain("Keep it");
  });

  it("no longer has the not covered notice", () => {
    draftStore.update(filled);
    open("/review");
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
    open("/wizard/debts");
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
    click("Next: bank deduction");

    const count = screen.getByLabelText(countLabel) as HTMLInputElement;
    expect(router.path).toBe("/wizard/debts");
    expect(document.activeElement).toBe(count);
    expect(count.value).toBe("6");
    expect(described(count)).toContain(
      "Paid quarterly, at most 4 instalments fall in one year. Enter 4 or fewer",
    );
    expect(page()).not.toContain("To be subtracted: Rs 6");

    type(countLabel, "4");
    expect(count.getAttribute("aria-invalid")).toBeNull();
    expect(page()).toContain("To be subtracted: Rs 4,00,000");
    click("Next: bank deduction");
    expect(router.path).toBe("/wizard/bank-deduction");
  });

  it("asks for the frequency before going on", () => {
    addLoan();
    type(countLabel, "12");
    click("Next: bank deduction");
    expect(described(group("How often is an instalment paid?"))).toContain(
      "Choose how often the instalments are paid",
    );
    expect(router.path).toBe("/wizard/debts");
  });

  it("keeps the choice going back and forth", () => {
    addLoan();
    choose("How often is an instalment paid?", "Yearly");
    type(countLabel, "1");
    click("Next: bank deduction");
    fireEvent.click(screen.getByRole("link", { name: "Back" }));
    expect(pressed("How often is an instalment paid?", "Yearly")).toBe("true");
  });

  it("blocks Calculate on the review for a debt saved without one, and says where", () => {
    const old = cashOnly(
      {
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
    open("/review");

    expect((button("Calculate") as HTMLButtonElement).disabled).toBe(true);
    expect(page()).toContain("how often paid: not chosen");
    const link = screen.getByRole("link", {
      name: "Debts: Choose how often the instalments are paid",
    });
    expect(link.getAttribute("href")).toBe("/wizard/debts?from=review");

    fireEvent.click(link);
    choose("How often is an instalment paid?", "Monthly");
    click("Back to review");
    expect(router.path).toBe("/review");
    expect((button("Calculate") as HTMLButtonElement).disabled).toBe(false);
    expect(page()).toContain("monthly");
  });
});

describe("the bank balances question", () => {
  const hint =
    "Say whether the bank balances you entered were taken before or after this deduction";
  const question = "Were the bank balances you entered taken before this deduction?";

  it("is asked once an amount is entered, with the one-line hint, and saved", () => {
    open("/wizard/bank-deduction");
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
    open("/wizard/bank-deduction");
    type("Amount the bank deducted on 1st Ramadan (Rs)", "10,000");
    click("Next: prices");
    expect(router.path).toBe("/wizard/prices");
  });

  const withDeduction = (before: boolean | null) =>
    cashOnly({ bankDeduction: "10,000", balancesBeforeDeduction: before }, ["bank-deduction"]);

  it.each([
    [true, "Yes"],
    [false, "No"],
    [null, "Not answered"],
  ] as const)("shows %s on the review, flagged for scholars", (before, shown) => {
    draftStore.update(() => withDeduction(before));
    open("/review");
    const row = screen.getByText("Bank balances taken before the deduction").closest("div")!;
    expect(row.textContent).toContain("scholars to confirm");
    expect(row.textContent).toContain(shown);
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
