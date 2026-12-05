// The first date question: the two choices, the summary of what the app
// understood, the not-yet-due case, the "fell to zero" link, and Home, Review
// and the result with a first-owned day. Today is fixed at 4 December 2026,
// which is 24 Jumada II 1448 in the Umm al-Qura calendar.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useSyncExternalStore, type ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { syncDates } from "@/lib/draft/calendar";
import type { Draft } from "@/lib/draft/draft";
import { draftStore } from "@/lib/draft/store";
import { confirmPrices, exampleDraft } from "@/lib/draft/test-helpers";
import { DRAFT_MESSAGES } from "@/lib/draft/validate";
import { appStorage } from "@/lib/storage/appStorage";
import { mockSystemTheme } from "@/lib/theme/test-helpers";
import { RULE_QUOTES } from "./flow-copy";
import { ResultScreen } from "./ResultScreen";
import { ReviewScreen } from "./ReviewScreen";
import { DATE_CHOICES } from "./SetupScreen";
import { OwnedRoute, SetupRoute } from "./FlowRoutes";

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
  if (route === "/result") return <ResultScreen />;
  return <Home />;
}

const open = (path: string) => {
  router.path = path;
  return render(<App />);
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 4, 10, 0));
  mockSystemTheme(false);
  window.localStorage.clear();
  appStorage.reload();
  draftStore.reset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const group = (name: string) => screen.getByRole("group", { name });
const page = () => document.body.textContent!;
const summary = () => screen.getByRole("region", { name: "What the app understood" });
const typeDate = (groupName: string, day: string, month: string, year: string) => {
  const parts = within(group(groupName));
  fireEvent.change(parts.getByLabelText("Day"), { target: { value: day } });
  fireEvent.change(parts.getByLabelText("Month"), { target: { value: month } });
  fireEvent.change(parts.getByLabelText(/^Year/), { target: { value: year } });
};
const row = (term: string) =>
  within(summary())
    .getByText(term, { selector: "dt" })
    .parentElement!.querySelector("dd")!.textContent;

/** A first-owned day, with the zakat date worked out from it as the date step does. */
const firstOwned = (day: string, month: string, year: string, changes: Partial<Draft> = {}) =>
  confirmPrices(
    syncDates(
      exampleDraft({ dateChoice: "first-owned", firstOwnedDate: { day, month, year }, ...changes }),
      "2026-12-04",
    ),
  );

describe("the two choices on the date step", () => {
  it("are two large options, with knowing the date chosen at first", () => {
    open("/setup");
    const choices = group("Do you know your zakat date?");
    const options = within(choices).getAllByRole("button");
    expect(options.map((option) => option.textContent)).toEqual([
      "I know the date I pay zakat each year.",
      "I don't. I will tell you when I first owned the nisab.",
    ]);
    expect(options[0].getAttribute("aria-pressed")).toBe("true");
    expect(choices.className).toMatch(/large/);
    expect(group("Zakat date (Hijri)")).toBeDefined();
  });

  it("asks for this year's zakat date with the first choice, and sums it up in both calendars", () => {
    open("/setup");
    typeDate("Zakat date (Hijri)", "20", "6", "1448");
    expect(row("Zakat date used")).toBe("20 Jumada II 1448 AH (30 November 2026)");
    expect(row("Next zakat date")).toBe("20 Jumada II 1449 AH (19 November 2027), in 350 days");
    expect(within(summary()).getByText(/Rule 2.1/).textContent).toBe(`Rule 2.1: ${RULE_QUOTES.sameDate}.`);
    click("Next: what you own");
    expect(router.path).toBe("/owned");
    expect(draftStore.get().dateChoice).toBe("know");
  });

  it("asks for the day the nisab was first owned with the second choice", () => {
    open("/setup");
    click(DATE_CHOICES["first-owned"]);
    expect(screen.queryByRole("group", { name: "Zakat date (Hijri)" })).toBeNull();
    typeDate("The day you first owned the nisab (Hijri)", "10", "3", "1446");

    const draft = draftStore.get();
    expect(draft.dateChoice).toBe("first-owned");
    expect(draft.firstOwnedDate).toEqual({ day: "10", month: "3", year: "1446" });
    expect(draft.zakatDate).toMatchObject({ day: "10", month: "3", year: "1448" });
    expect(row("You first owned the nisab")).toBe("10 Rabiʻ I 1446 AH (13 September 2024)");
    expect(row("Zakat date used")).toMatch(/^10 Rabiʻ I 1448 AH/);

    click("Next: what you own");
    expect(router.path).toBe("/owned");
  });

  it("takes the first-owned day in Gregorian too", () => {
    open("/setup");
    click(DATE_CHOICES["first-owned"]);
    click("Gregorian");
    typeDate("The day you first owned the nisab (Gregorian)", "13", "9", "2024");
    expect(draftStore.get().firstOwnedDate).toEqual({ day: "10", month: "3", year: "1446" });
  });

  it("refuses a first-owned day after today", () => {
    open("/setup");
    click(DATE_CHOICES["first-owned"]);
    typeDate("The day you first owned the nisab (Hijri)", "1", "9", "1448");
    click("Next: what you own");
    expect(router.path).toBe("/setup");
    expect(page()).toContain(DRAFT_MESSAGES.afterToday);
  });

  it("keeps the typed zakat date when going back to the first choice", () => {
    open("/setup");
    typeDate("Zakat date (Hijri)", "20", "6", "1448");
    click(DATE_CHOICES["first-owned"]);
    click(DATE_CHOICES.know);
    const day = within(group("Zakat date (Hijri)")).getByLabelText("Day") as HTMLInputElement;
    expect(day.value).toBe("20");
  });

  it("keeps the adjust link with both choices", () => {
    open("/setup");
    expect(button("Not matching your local date? Adjust by one day")).toBeDefined();
    click(DATE_CHOICES["first-owned"]);
    click("Not matching your local date? Adjust by one day");
    expect(within(group("Adjust the date")).getByRole("button", { name: "Matches" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
  });
});

describe("the date hints", () => {
  it("no longer say that a rough date is enough, on the first-owned day or the new start", () => {
    open("/setup");
    click(DATE_CHOICES["first-owned"]);
    click("My wealth fell to zero this year");
    expect(page()).toContain("The day your wealth first reached the nisab.");
    expect(page()).toContain("The day your wealth again reached the nisab.");
    expect(page()).not.toMatch(/rough date/i);
  });
});

describe("when a full Hijri year has not passed", () => {
  it("says zakat is not due yet, gives the first due date, and never says no zakat is due", () => {
    open("/setup");
    click(DATE_CHOICES["first-owned"]);
    typeDate("The day you first owned the nisab (Hijri)", "1", "12", "1447");

    const text = summary().textContent!;
    expect(text).toContain("Zakat is not due yet.");
    expect(text).toContain("Your first zakat falls due on 1 Dhu");
    expect(text).toContain("(7 May 2027)");
    expect(text).toContain(`Section 1: “${RULE_QUOTES.fullYear}”`);
    expect(row("Next zakat date")).toMatch(/\(7 May 2027\), in 154 days$/);
    expect(page()).not.toMatch(/no zakat (is )?due/i);
  });

  it("says the same on the result, with the Hijri zakat date", () => {
    draftStore.update(() => firstOwned("1", "12", "1447"));
    open("/result");
    const section = screen.getByRole("heading", { name: "Zakat date" }).closest("section")!;
    expect(section.textContent).toContain("Zakat is not due yet.");
    expect(section.textContent).toMatch(/Hijri: 1 Dhu.+1448 AH/);
    expect(page()).not.toMatch(/no zakat (is )?due/i);
  });
});

describe("when more than a year has passed since the nisab was first owned", () => {
  it("uses the most recent zakat date and quotes Rule 2.7", () => {
    open("/setup");
    click(DATE_CHOICES["first-owned"]);
    typeDate("The day you first owned the nisab (Hijri)", "10", "3", "1446");
    const text = summary().textContent!;
    expect(text).toContain("More than one Hijri year has passed since you first owned the nisab.");
    expect(text).toContain("This calculation is for your most recent zakat date, 10 Rabiʻ I 1448 AH");
    expect(text).toContain(RULE_QUOTES.missedYears);
    expect(text).toContain(RULE_QUOTES.currentYearOnly);
  });
});

describe("the fell-to-zero link", () => {
  it("is a small link, closed at first, that opens a date for the new start", () => {
    open("/setup");
    typeDate("Zakat date (Hijri)", "20", "6", "1448");
    const link = button("My wealth fell to zero this year");
    expect(link.getAttribute("aria-expanded")).toBe("false");
    expect(link.className).toMatch(/smallLink/);
    expect(screen.queryByRole("group", { name: "New start date (Hijri)" })).toBeNull();

    fireEvent.click(link);
    expect(draftStore.get().wealthFellToZero).toBe(true);
    expect(page()).toContain(`Rule 2.2: “${RULE_QUOTES.restart}”`);
    typeDate("New start date (Hijri)", "1", "3", "1448");
    expect(draftStore.get().newStartDate).toEqual({ day: "1", month: "3", year: "1448" });
    expect(row("New start date")).toMatch(/^1 Rabiʻ I 1448 AH/);
    expect(row("First zakat date after the restart")).toMatch(/^1 Rabiʻ I 1449 AH/);

    click("My wealth did not fall to zero this year");
    expect(draftStore.get().wealthFellToZero).toBe(false);
    expect(screen.queryByRole("group", { name: "New start date (Hijri)" })).toBeNull();
  });

  it("asks for the new start date before going on", () => {
    open("/setup");
    typeDate("Zakat date (Hijri)", "20", "6", "1448");
    click("My wealth fell to zero this year");
    click("Next: what you own");
    expect(router.path).toBe("/setup");
    const day = within(group("New start date (Hijri)")).getByLabelText("Day");
    expect(day.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(day);
  });
});

describe("Home, Review and the result with a first-owned day", () => {
  it("Home shows the unfinished calculation", () => {
    draftStore.update(() => ({ ...firstOwned("10", "3", "1446"), cash: "", owned: { cash: true } }));
    open("/");
    expect(page()).toContain("You have an unfinished calculation.");
  });

  it("Review lists the choice, the first-owned day and the zakat date used", () => {
    draftStore.update(() => firstOwned("10", "3", "1446"));
    open("/review");
    const text = page();
    expect(text).toContain(DATE_CHOICES["first-owned"]);
    expect(text).toContain("10 Rabiʻ I 1446 AH");
    expect(text).toContain("10 Rabiʻ I 1448 AH");
  });

  it("the result calculates for the most recent zakat date and shows it in Hijri", () => {
    draftStore.update(() => firstOwned("10", "3", "1446"));
    open("/result");
    const section = screen.getByRole("heading", { name: "Zakat date" }).closest("section")!;
    expect(section.textContent).toContain("Hijri: 10 Rabiʻ I 1448 AH");
    expect(section.textContent).toContain("More than one Hijri year has passed");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Zakat result");
  });
});
