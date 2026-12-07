// The first date question: the two choices, the summary of what the app
// understood, the not-yet-due case, the "fell to zero" link, and Home, the
// Calculate page and the result with a first-owned day. Today is fixed at 4 December 2026,
// which is 24 Jumada II 1448 in the Umm al-Qura calendar.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { syncDates } from "@/lib/draft/calendar";
import type { Draft } from "@/lib/draft/draft";
import { draftStore } from "@/lib/draft/store";
import { confirmPrices, exampleDraft } from "@/lib/draft/test-helpers";
import { DRAFT_MESSAGES } from "@/lib/draft/validate";
import { appStorage } from "@/lib/storage/appStorage";
import { mockSystemTheme } from "@/lib/theme/test-helpers";
import { RULE_QUOTES } from "./flow-copy";
import { ResultScreen } from "./ResultScreen";
import { DATE_CHOICES } from "./DateSection";
import { router, TestApp } from "./test-app";
import { isOpen, openPart, partHeader } from "./test-folds";

vi.mock("next/navigation", async () => (await import("./test-router")).navigationMock);
vi.mock("next/link", async () => (await import("./test-router")).linkMock);

const open = (path: string) => {
  router.start(path);
  return render(<TestApp result={<ResultScreen />} />);
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 4, 10, 0));
  mockSystemTheme(false);
  window.localStorage.clear();
  appStorage.reload();
  draftStore.reset();
  // jsdom has no scrolling.
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  delete (Element.prototype as Partial<Element>).scrollIntoView;
});

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const group = (name: string) => screen.getByRole("group", { name });
const page = () => document.body.textContent!;
// The date is the first part of the Calculate page, titled "Your date".
const dateSection = () => screen.getByRole("region", { name: "Your date" });
/** Presses Calculate, and gives the date fields it marked as wrong. */
const calculateDateErrors = () => {
  click("Calculate");
  return dateSection().querySelectorAll("[aria-invalid=true]").length;
};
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
    open("/calculate");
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
    open("/calculate");
    typeDate("Zakat date (Hijri)", "20", "6", "1448");
    expect(row("Zakat date used")).toBe("20 Jumada II 1448 AH (30 November 2026)");
    expect(row("Next zakat date")).toBe("20 Jumada II 1449 AH (19 November 2027), in 350 days");
    expect(within(summary()).getByText(/Rule 2.1/).textContent).toBe(`Rule 2.1: ${RULE_QUOTES.sameDate}.`);
    expect(calculateDateErrors()).toBe(0);
    expect(draftStore.get().dateChoice).toBe("know");
  });

  it("asks for the day the nisab was first owned with the second choice", () => {
    open("/calculate");
    click(DATE_CHOICES["first-owned"]);
    expect(screen.queryByRole("group", { name: "Zakat date (Hijri)" })).toBeNull();
    typeDate("The day you first owned the nisab (Hijri)", "10", "3", "1446");

    const draft = draftStore.get();
    expect(draft.dateChoice).toBe("first-owned");
    expect(draft.firstOwnedDate).toEqual({ day: "10", month: "3", year: "1446" });
    expect(draft.zakatDate).toMatchObject({ day: "10", month: "3", year: "1448" });
    expect(row("You first owned the nisab")).toBe("10 Rabiʻ I 1446 AH (13 September 2024)");
    expect(row("Zakat date used")).toMatch(/^10 Rabiʻ I 1448 AH/);

    expect(calculateDateErrors()).toBe(0);
  });

  it("takes the first-owned day in Gregorian too", () => {
    open("/calculate");
    click(DATE_CHOICES["first-owned"]);
    click("Gregorian");
    typeDate("The day you first owned the nisab (Gregorian)", "13", "9", "2024");
    expect(draftStore.get().firstOwnedDate).toEqual({ day: "10", month: "3", year: "1446" });
  });

  it("refuses a first-owned day after today", () => {
    open("/calculate");
    click(DATE_CHOICES["first-owned"]);
    typeDate("The day you first owned the nisab (Hijri)", "1", "9", "1448");
    expect(calculateDateErrors()).toBe(1);
    expect(router.path).toBe("/calculate");
    expect(dateSection().textContent).toContain(DRAFT_MESSAGES.afterToday);
  });

  it("keeps the typed zakat date when going back to the first choice", () => {
    open("/calculate");
    typeDate("Zakat date (Hijri)", "20", "6", "1448");
    click(DATE_CHOICES["first-owned"]);
    click(DATE_CHOICES.know);
    const day = within(group("Zakat date (Hijri)")).getByLabelText("Day") as HTMLInputElement;
    expect(day.value).toBe("20");
  });

  it("keeps the adjust link with both choices", () => {
    open("/calculate");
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
    open("/calculate");
    click(DATE_CHOICES["first-owned"]);
    click("My wealth fell to zero this year");
    expect(page()).toContain("The day your wealth first reached the nisab.");
    expect(page()).toContain("The day your wealth again reached the nisab.");
    expect(page()).not.toMatch(/rough date/i);
  });
});

describe("when a full Hijri year has not passed", () => {
  it("says zakat is not due yet, gives the first due date, and never says no zakat is due", () => {
    open("/calculate");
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
    open("/calculate");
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
    open("/calculate");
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
    open("/calculate");
    typeDate("Zakat date (Hijri)", "20", "6", "1448");
    click("My wealth fell to zero this year");
    click("Calculate");
    expect(router.path).toBe("/calculate");
    const day = within(group("New start date (Hijri)")).getByLabelText("Day");
    expect(day.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(day);
  });
});

describe("Home, the Calculate page and the result with a first-owned day", () => {
  it("Home shows the unfinished calculation", () => {
    draftStore.update(() => ({ ...firstOwned("10", "3", "1446"), cash: "", owned: { cash: true } }));
    open("/");
    expect(page()).toContain("You have an unfinished calculation.");
  });

  it("the Calculate page shows the choice, the first-owned day and the zakat date used, where Review listed them", () => {
    draftStore.update(() => firstOwned("10", "3", "1446"));
    open("/calculate");
    // Everything is filled in, so the date part starts folded, with the zakat date used on its line.
    expect(isOpen("setup")).toBe(false);
    expect(partHeader("setup")!.textContent).toContain("Zakat date 10 Rabiʻ I 1448 AH");
    // The panel beside the form gives the next due date.
    const side = screen.getByRole("complementary", { name: "Summary" });
    expect(side.textContent).toMatch(/Due on \d{1,2} \w+ 2027/);

    openPart("setup");
    const choice = within(group("Do you know your zakat date?")).getByRole("button", {
      name: DATE_CHOICES["first-owned"],
    });
    expect(choice.getAttribute("aria-pressed")).toBe("true");
    expect(row("You first owned the nisab")).toMatch(/^10 Rabiʻ I 1446 AH/);
    expect(row("Zakat date used")).toMatch(/^10 Rabiʻ I 1448 AH/);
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
