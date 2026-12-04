// Moves through setup, the wizard and review with a stand-in router.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useSyncExternalStore, type ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StepId } from "@/lib/draft/steps";
import { draftStore } from "@/lib/draft/store";
import { exampleDraft } from "@/lib/draft/test-helpers";
import { OwnedRoute, SetupRoute, WizardRoute } from "./FlowRoutes";
import { ReviewScreen } from "./ReviewScreen";

const router = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const state = {
    path: "/setup",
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
  if (route === "/result") return <h1>Result</h1>;
  return <WizardRoute stepId={route.replace("/wizard/", "") as StepId} />;
}

const open = (path: string) => {
  router.path = path;
  return render(<App />);
};

beforeEach(() => {
  draftStore.reset();
});
afterEach(cleanup);

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const heading = () => screen.getAllByRole("heading", { level: 1 });
const title = () => {
  expect(heading()).toHaveLength(1);
  return heading()[0].textContent;
};
const described = (element: HTMLElement) =>
  (element.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ");
const back = () => fireEvent.click(screen.getByRole("link", { name: "Back" }));
const group = (name: string) => screen.getByRole("group", { name });
const choose = (groupName: string, option: string) =>
  fireEvent.click(within(group(groupName)).getByRole("button", { name: option }));
/** Types a Gregorian YYYY-MM-DD date into the Day, Month and Year of a date group. */
const typeDate = (groupName: string, iso: string) => {
  const [year, month, day] = iso.split("-");
  const parts = within(group(groupName));
  fireEvent.change(parts.getByLabelText("Day"), { target: { value: String(Number(day)) } });
  fireEvent.change(parts.getByLabelText("Month"), { target: { value: String(Number(month)) } });
  fireEvent.change(parts.getByLabelText("Year"), { target: { value: year } });
};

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

function fillSetup() {
  type("Day", "20");
  type("Month", "6");
  type("Year (AH)", "1448");
}

describe("the whole flow", () => {
  it("goes from setup to the result and keeps answers going back and forth", () => {
    open("/setup");
    type("Name (optional)", "Ayesha");
    fillSetup();
    expect(screen.getByText(/Gregorian date: 30 November 2026/)).toBeDefined();
    click("Next: what you own");

    // Every tile is ticked here, so every form follows, in order.
    expect(title()).toBe("What do you own?");
    for (const tile of ALL_TILES) click(tile);
    expect(screen.getByText("12 selected")).toBeDefined();
    click("Next: cash");

    expect(title()).toBe("How much cash do you have?");
    expect(screen.getByText("Step 1 of 12: Cash")).toBeDefined();
    type("Cash at home (Rs)", "50,000");
    click("Next: bank balances");

    click("Add bank account");
    expect(document.activeElement).toBe(screen.getByLabelText("Account name (optional)"));
    type("Account name (optional)", "Savings");
    type("Balance (Rs)", "۱,۵۰,۰۰۰.۵۰");
    expect((screen.getByLabelText("Balance (Rs)") as HTMLInputElement).value).toBe("1,50,000.50");
    expect(screen.getByText("Bank balances so far: Rs 1,50,000.50")).toBeDefined();
    click("Next: gold");

    expect(title()).toBe("Do you have any gold?");
    expect(screen.getByText(/Include jewellery you wear every day/)).toBeDefined();
    click("Add gold item");
    choose("Karat", "22K");
    type("Tola", "10");
    expect(screen.getByText("Gold so far: 116.640 g")).toBeDefined();
    click("Next: silver");

    // Back keeps what was entered, one step at a time.
    back();
    expect((screen.getByLabelText("Tola") as HTMLInputElement).value).toBe("10");
    expect(within(group("Karat")).getByRole("button", { name: "22K" }).getAttribute("aria-pressed")).toBe("true");
    back();
    expect((screen.getByLabelText("Balance (Rs)") as HTMLInputElement).value).toBe("1,50,000.50");
    back();
    expect((screen.getByLabelText("Cash at home (Rs)") as HTMLInputElement).value).toBe("50,000");
    back();
    expect(title()).toBe("What do you own?");
    expect(screen.getByText("12 selected")).toBeDefined();
    back();
    expect((screen.getByLabelText("Name (optional)") as HTMLInputElement).value).toBe("Ayesha");
    for (const next of [
      "Next: what you own",
      "Next: cash",
      "Next: bank balances",
      "Next: gold",
      "Next: silver",
    ]) {
      click(next);
    }

    click("Skip");
    click("Skip");
    for (const skip of [
      "Skip",
      "Skip",
      "Skip",
      "Skip",
      "Skip",
      "Skip",
      "Skip",
    ]) {
      click(skip);
    }

    expect(title()).toBe("Gold and silver prices");
    choose("How are your prices quoted?", "Per tola");
    typeDate("Date of these prices", "2026-11-30");
    expect(screen.queryByLabelText(/24K gold price/)).toBeNull();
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
    click("Next: review");

    expect(title()).toBe("Review");
    expect((button("Calculate") as HTMLButtonElement).disabled).toBe(false);
    click("Calculate");
    expect(router.path).toBe("/result");
  });
});

describe("wizard checks", () => {
  it("shows errors tied to the field and moves focus there", () => {
    open("/wizard/cash");
    click("Next: bank balances");
    const field = screen.getByLabelText("Cash at home (Rs)");

    expect(router.path).toBe("/wizard/cash");
    expect(document.activeElement).toBe(field);
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(described(field)).toContain("Enter a number, like 2 or 2.5");
    expect(described(field)).toContain("Enter the amount you hold");

    type("Cash at home (Rs)", "-4");
    expect(described(field)).toContain("This can't be less than zero");
    type("Cash at home (Rs)", "4");
    expect(field.getAttribute("aria-invalid")).toBeNull();
  });

  it.each([
    ["/wizard/bank", "Next: gold", "Add bank account"],
    ["/wizard/gold", "Next: silver", "Add gold item"],
    ["/wizard/business-stock", "Next: money owed to you", "Add business stock"],
  ])("on %s needs an item or I have none", (path, next, add) => {
    open(path);
    click(next);
    expect(router.path).toBe(path);
    expect(document.activeElement).toBe(button(add));
    expect(described(button(add))).toContain("Add at least one");
  });

  it("asks for the karat and a weight on a gold item", () => {
    open("/wizard/gold");
    click("Add gold item");
    click("Next: silver");
    expect(described(group("Karat"))).toContain("Choose the karat");
    expect(screen.getAllByText("Enter a number, like 2 or 2.5").length).toBeGreaterThan(0);
  });

  it("always offers Skip, and asks first once the step has entries", () => {
    open("/wizard/gold");
    expect(button("Skip")).toBeDefined();
    click("Add gold item");
    click("Skip");
    expect(document.body.textContent).toContain("Skip this form?");
    expect(document.body.textContent).toContain("Your entries here will be removed.");
    expect(router.path).toBe("/wizard/gold");
  });

  it("forgets I have none once something is entered", () => {
    open("/wizard/cash");
    click("Skip");
    act(() => router.push("/wizard/cash"));
    type("Cash at home (Rs)", "5");
    type("Cash at home (Rs)", "");
    click("Next: bank balances");
    expect(router.path).toBe("/wizard/cash");
  });

  it("asks for the new start date only when wealth fell to zero", () => {
    open("/setup");
    fillSetup();
    expect(screen.queryByRole("group", { name: "New start date (Hijri)" })).toBeNull();
    click("My wealth fell to zero this year");
    expect(group("New start date (Hijri)")).toBeDefined();
    click("Next: what you own");
    expect(router.path).toBe("/setup");
    click("My wealth did not fall to zero this year");
    expect(screen.queryByRole("group", { name: "New start date (Hijri)" })).toBeNull();
    click("Next: what you own");
    expect(router.path).toBe("/owned");
  });

  it("says Price needed for 22K when it is missing", () => {
    draftStore.update(() => {
      const draft = exampleDraft();
      draft.prices.gold[22] = "";
      return draft;
    });
    open("/wizard/prices");
    click("Next: review");
    const field = screen.getByLabelText("22K gold price per tola (Rs)");
    expect(described(field)).toContain("Price needed for 22K");
    expect(document.activeElement).toBe(field);
  });

  it("explains a price outside the limits and keeps confirmation off", () => {
    draftStore.update(() => exampleDraft());
    open("/wizard/prices");
    type("22K gold price per tola (Rs)", "400");
    expect(described(screen.getByLabelText("22K gold price per tola (Rs)"))).toContain("too low");
    const box = screen.getByRole("checkbox") as HTMLInputElement;
    fireEvent.click(box);
    expect(box.checked).toBe(false);
  });

  it("warns when the price date is not the zakat date, quoting the rule", () => {
    draftStore.update(() => exampleDraft());
    open("/wizard/prices");
    expect(screen.queryByText(/before your zakat date/)).toBeNull();
    typeDate("Date of these prices", "2026-11-27");
    const warning = screen.getByText(/3 days before your zakat date/);
    expect(warning.textContent).toContain("never an average");
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(false);
  });
});

describe("review", () => {
  it("lists every value entered", () => {
    draftStore.update(() => exampleDraft({ person: { forWhom: "family", name: "Bilal" } }));
    open("/review");
    const page = document.body.textContent!;

    for (const text of [
      "A family member", "Bilal", "20 Jumada II 1448 AH", "30 November 2026", "Savings",
      "Rs 50,000", "Rs 1,50,000.50", "Bangles", "22K, worn, 10 tola", "116.640 g",
      "Skipped: I have no silver", "Skipped: I have no business stock",
      "Skipped: I have no money owed to me", "Skipped: I have no debts",
      "Skipped: I have no bank deduction",
      "Market", "Per tola", "Rs 4,00,000", "Rs 34,293.55", "Rs 385.80",
    ]) {
      expect(page).toContain(text);
    }
  });

  it("has an Edit link for every group that returns to the review", () => {
    draftStore.update(() => exampleDraft());
    open("/review");
    expect(screen.getAllByRole("link", { name: /^Edit/ }).map((l) => l.getAttribute("href"))).toEqual(
      ["/setup", "/wizard/cash", "/wizard/bank", "/wizard/gold", "/wizard/silver",
        "/wizard/business-stock", "/wizard/money-owed", "/wizard/shares", "/wizard/plots",
        "/wizard/committee", "/wizard/provident-fund", "/wizard/debts",
        "/wizard/bank-deduction", "/wizard/prices"].map((path) => `${path}?from=review`),
    );

    fireEvent.click(screen.getByRole("link", { name: "Edit cash" }));
    type("Cash at home (Rs)", "60,000");
    click("Back to review");
    expect(router.path).toBe("/review");
    expect(screen.getByText("Rs 60,000")).toBeDefined();
  });

  it("returns from setup to the review", () => {
    draftStore.update(() => exampleDraft());
    open("/setup?from=review");
    click("Back to review");
    expect(router.path).toBe("/review");
  });

  it("blocks Calculate and links to what is missing", () => {
    open("/review");
    expect((button("Calculate") as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Still needed before calculating")).toBeDefined();
    expect(
      screen.getByRole("link", { name: "Cash: This step has not been answered" }).getAttribute("href"),
    ).toBe("/wizard/cash?from=review");
    expect(screen.getByRole("link", { name: "Zakat date: Choose a month" })).toBeDefined();
  });

  it("blocks Calculate after an edit adds a karat with no price", () => {
    draftStore.update(() => exampleDraft());
    open("/wizard/gold?from=review");
    click("Add gold item");
    const second = group("Gold item 2");
    fireEvent.click(within(second).getByRole("button", { name: "21K" }));
    fireEvent.change(within(second).getByLabelText("Gram"), { target: { value: "5" } });
    click("Back to review");

    expect((button("Calculate") as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("link", { name: "Prices: Price needed for 21K" })).toBeDefined();
  });
});
