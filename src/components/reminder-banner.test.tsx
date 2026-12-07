// The reminder banner at the top of Home, Calculate and Result. The example
// zakat date is 30 November 2026.
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyDraft } from "@/lib/draft/draft";
import { draftStore } from "@/lib/draft/store";
import { confirmPrices, exampleDraft } from "@/lib/draft/test-helpers";
import { getPrefs, PREFS_KEY, reloadPrefs } from "@/lib/prefs/prefs";
import { appStorage } from "@/lib/storage/appStorage";
import { ResultScreen } from "./ResultScreen";
import { router, TestApp } from "./test-app";

vi.mock("next/navigation", async () => (await import("./test-router")).navigationMock);
vi.mock("next/link", async () => (await import("./test-router")).linkMock);

/** Today is the given number of days before 30 November 2026, at 10 in the morning. */
const daysBefore = (days: number) => {
  vi.setSystemTime(new Date(2026, 10, 30 - days, 10, 0));
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  window.localStorage.clear();
  appStorage.reload();
  reloadPrefs();
  draftStore.reset();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  delete (Element.prototype as Partial<Element>).scrollIntoView;
});

const open = (path: string) => {
  router.start(path);
  return render(<TestApp result={<ResultScreen />} />);
};
const banner = () => screen.queryByRole("status", { name: "Reminder" });
const draft = () => confirmPrices(exampleDraft({ owned: { cash: true, bank: true, gold: true } }));

describe("the reminder banner", () => {
  it.each([
    [30, "Your zakat date is in 30 days (30 November 2026)."],
    [7, "Your zakat date is in 7 days (30 November 2026)."],
    [1, "Your zakat date is in 1 day (30 November 2026)."],
    [0, "Your zakat date is today (30 November 2026)."],
  ])("shows %i days before, with the date", (days, text) => {
    daysBefore(days);
    draftStore.update(draft);
    open("/");
    expect(banner()!.textContent).toContain(text);
  });

  it.each([31, 29, 8, 6, 2])("does not show %i days before", (days) => {
    daysBefore(days);
    draftStore.update(draft);
    open("/");
    expect(banner()).toBeNull();
  });

  it.each(["/", "/calculate", "/result"])("is at the top of %s", (path) => {
    daysBefore(7);
    draftStore.update(draft);
    open(path);
    const shown = banner()!;
    const heading = screen.getAllByRole("heading", { level: 1 })[0];
    expect(shown.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("does not show without a zakat date", () => {
    daysBefore(0);
    draftStore.update(() => emptyDraft());
    open("/");
    expect(banner()).toBeNull();
    cleanup();
    open("/calculate");
    expect(banner()).toBeNull();
  });

  it("hides for today with its button, keeps that on the device, and shows again the next day", () => {
    daysBefore(1);
    draftStore.update(draft);
    open("/");
    fireEvent.click(screen.getByRole("button", { name: "Hide for today" }));
    expect(banner()).toBeNull();
    expect(JSON.parse(window.localStorage.getItem(PREFS_KEY)!)).toMatchObject({
      reminderHiddenOn: "2026-11-29",
    });
    // Still hidden on another page the same day, and after the app is opened again.
    cleanup();
    reloadPrefs();
    open("/calculate");
    expect(banner()).toBeNull();

    // The next day is the zakat date itself, and the banner is back.
    cleanup();
    daysBefore(0);
    reloadPrefs();
    open("/");
    expect(getPrefs().reminderHiddenOn).toBe("2026-11-29");
    expect(banner()!.textContent).toContain("Your zakat date is today");
  });

  it("has a Hide for today button at least 44 px tall, in calm colours", () => {
    const css = readFileSync("src/components/reminder.module.css", "utf8");
    expect(css).toMatch(/\.hide \{[^}]*min-block-size: var\(--touch-target\)/);
    expect(css).not.toMatch(/--error/);
  });
});
