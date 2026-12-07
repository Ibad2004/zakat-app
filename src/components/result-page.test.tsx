// The Result page: "How we got this", Copy summary, Save as PDF and its print
// style, Add to my calendar, Start again, and the line about situations that
// were not asked.
import { readFileSync } from "node:fs";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { calendarSiteUrl } from "@/app/site";
import { emptyDraft, type Draft } from "@/lib/draft/draft";
import { formatRupees } from "@/lib/draft/format";
import { draftStore } from "@/lib/draft/store";
import { confirmPrices, exampleDraft } from "@/lib/draft/test-helpers";
import { toEngineInput } from "@/lib/draft/toEngineInput";
import { getPrefs, reloadPrefs, setPrefs } from "@/lib/prefs/prefs";
import { appStorage } from "@/lib/storage/appStorage";
import { calculateZakat } from "@/lib/zakat/calculate";
import type { ZakatReport } from "@/lib/zakat/types";
import { COPY_MESSAGES } from "./ResultActions";
import { ResultReport } from "./ResultReport";
import { ResultScreen } from "./ResultScreen";
import { howRows, summaryText } from "./result-summary";
import { router, TestApp } from "./test-app";

vi.mock("next/navigation", async () => (await import("./test-router")).navigationMock);
vi.mock("next/link", async () => (await import("./test-router")).linkMock);

beforeEach(() => {
  window.localStorage.clear();
  appStorage.reload();
  reloadPrefs();
  draftStore.reset();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  delete (Element.prototype as Partial<Element>).scrollIntoView;
});

const ticked = (changes: Partial<Draft> = {}) =>
  confirmPrices(exampleDraft({ owned: { cash: true, bank: true, gold: true }, ...changes }));

function reportOf(draft: Draft): ZakatReport {
  const converted = toEngineInput(draft);
  if (!converted.ok) throw new Error(JSON.stringify(converted.problems));
  const result = calculateZakat(converted.input);
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.report;
}

const show = (draft: Draft, calendarAddress = "") =>
  render(<ResultReport report={reportOf(draft)} draft={draft} calendarAddress={calendarAddress} />);

const how = () => screen.getByRole("heading", { name: "How we got this" }).closest("section")!;
const row = (id: string) => how().querySelector<HTMLElement>(`[data-row="${id}"]`);
const rowLinks = (id: string) =>
  within(row(id)!)
    .getAllByRole("link")
    .map((link) => [link.textContent, link.getAttribute("href")]);
const page = () => document.body.textContent!;

describe("the top card", () => {
  it("says Your zakat, the amount and the zakat date, on deep green with the star pattern", () => {
    show(ticked());
    const card = screen.getByRole("region", { name: "Result" });
    expect(card.textContent).toContain("Your zakat");
    expect(card.querySelector("[class*=figure]")!.textContent).toBe("Rs 1,05,001");
    expect(card.textContent).toContain("Zakat date: 20 Jumada II 1448 AH (30 November 2026)");
    // The star pattern is decoration, hidden from screen readers.
    expect(card.querySelector("svg pattern")).not.toBeNull();
    expect(card.querySelector("[aria-hidden=true] svg")).not.toBeNull();
    const css = readFileSync("src/components/result.module.css", "utf8");
    expect(css).toMatch(/\.panel \{[^}]*background: var\(--panel-bg\)/);
  });
});

describe("How we got this", () => {
  it("has a row for each counted line, the net wealth, the nisab and the zakat, and no debts row without debts", () => {
    show(ticked());
    const ids = [...how().querySelectorAll("[data-row]")].map((item) => item.getAttribute("data-row"));
    expect(ids).toEqual(["counted-0", "counted-1", "counted-2", "net", "nisab", "zakat"]);
    expect(row("debts")).toBeNull();
  });

  it("gives gold its weight in tola and the price per tola, with the rules", () => {
    show(ticked());
    const gold = [...how().querySelectorAll<HTMLElement>("[data-row^=counted]")].find((item) =>
      item.textContent!.startsWith("Gold 22K"),
    )!;
    expect(gold.textContent).toContain("10 tola at Rs 4,00,000 per tola");
    expect(within(gold).getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Section 3",
      "Rule 2.6",
    ]);
  });

  it("shows the net wealth, the nisab with its basis and price, and the zakat at 2.5%, each with its rule", () => {
    show(ticked());
    expect(row("net")!.textContent).toContain("Net wealthRs 42,00,000.17");
    expect(rowLinks("net")).toEqual([["Section 7", "/rules#7-the-calculation-step-by-step"]]);

    expect(row("nisab")!.textContent).toContain("Rs 2,36,248.49");
    expect(row("nisab")!.textContent).toContain("Silver, 52.5 tola (612.360 g) at Rs 4,500 per tola");
    expect(rowLinks("nisab")).toEqual([["Rule 1.1", "/rules#rule-1-1"]]);

    expect(row("zakat")!.textContent).toContain("Zakat at 2.5%Rs 1,05,001");
    expect(row("zakat")!.textContent).toContain("2.5% of Rs 42,00,000.17 is Rs 1,05,000.01");
    expect(rowLinks("zakat")).toEqual([["Rule 1.4", "/rules#rule-1-4"]]);
  });

  it("shows debts as a minus, with section 5", () => {
    show(
      ticked({
        owned: { cash: true, bank: true, gold: true, debts: true },
        dueDebts: [{ id: 50, name: "Shop", amount: "20,000" }],
        nextId: 51,
      }),
    );
    expect(row("debts")!.textContent).toBe("Debtsminus Rs 20,000Section 5");
    expect(rowLinks("debts")).toEqual([["Section 5", "/rules#5-debts-what-may-be-subtracted"]]);
  });

  it("has no zakat row when no zakat is due", () => {
    const draft = ticked({ cash: "100", bankAccounts: [], goldItems: [], none: { gold: true, bank: true } });
    show(draft);
    expect(reportOf(draft).status).toBe("not-due");
    expect(row("zakat")).toBeNull();
    expect(row("net")).not.toBeNull();
  });

  it("uses the gold nisab and its price for gold alone", () => {
    const draft = ticked({ owned: { gold: true }, cash: "", bankAccounts: [] });
    const rows = howRows(reportOf(draft), draft);
    const nisab = rows.find((item) => item.id === "nisab")!;
    expect(nisab.details[0]).toMatch(/^Gold, 7\.5 tola \(87\.480 g\) at Rs 4,00,000 per tola$/);
    expect(nisab.rules).toEqual(["1.2"]);
  });

  it("turns a price per gram into a price per tola", () => {
    const draft = ticked();
    draft.prices = { ...draft.prices, unit: "per-gram", gold: { ...draft.prices.gold, 22: "34,293.55" } };
    const gold = howRows(reportOf(confirmPrices(draft)), draft).find((item) => item.label === "Gold 22K")!;
    // 34,293.55 per gram is Rs 3,99,999.97 per tola, to the paisa.
    expect(gold.details[0]).toBe("10 tola at Rs 3,99,999.97 per tola");
  });
});

describe("Copy summary", () => {
  const copied = vi.fn<(text: string) => Promise<void>>();
  beforeEach(() => {
    copied.mockReset();
    copied.mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText: copied } });
  });

  it("copies the amount, the date and the rows, as plain text", async () => {
    const draft = ticked();
    show(draft);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Copy summary" })));
    const text = copied.mock.calls[0][0];
    expect(text).toBe(summaryText(reportOf(draft), draft));
    expect(text.split("\n").slice(0, 3)).toEqual([
      "Zakat summary",
      "Your zakat: Rs 1,05,001",
      "Zakat date: 20 Jumada II 1448 AH (30 November 2026)",
    ]);
    const gold = reportOf(draft).counted.find((line) => line.label === "Gold 22K")!;
    expect(text).toContain(
      `- Gold 22K: ${formatRupees(gold.amountPaisas)} (10 tola at Rs 4,00,000 per tola) [Section 3, Rule 2.6]`,
    );
    expect(text).toContain("- Net wealth: Rs 42,00,000.17 [Section 7]");
    expect(text).toContain("- Zakat at 2.5%: Rs 1,05,001");
    expect(screen.getByRole("status", { name: "" }).textContent).toBe(COPY_MESSAGES.copied);
  });

  it("holds nothing that is not on the page, and leaves out the person's name", async () => {
    const draft = ticked({ person: { forWhom: "family", name: "Bilal" } });
    show(draft);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Copy summary" })));
    const text = copied.mock.calls[0][0];
    expect(text).not.toContain("Bilal");
    // Every label and figure in a row is on the page too.
    for (const item of howRows(reportOf(draft), draft)) {
      expect(page()).toContain(item.label);
      expect(page()).toContain(item.amount);
      for (const detail of item.details) expect(page()).toContain(detail);
    }
    // No item names, such as the gold item "Bangles", which the rows do not show.
    expect(text).not.toContain("Bangles");
  });

  it("says so calmly when the browser cannot copy", async () => {
    vi.stubGlobal("navigator", { ...navigator, clipboard: undefined });
    show(ticked());
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Copy summary" })));
    expect(page()).toContain(COPY_MESSAGES.failed);
  });
});

describe("Save as PDF and the print style", () => {
  it("opens the browser's print", () => {
    const print = vi.fn();
    window.print = print;
    show(ticked());
    fireEvent.click(screen.getByRole("button", { name: "Save as PDF" }));
    expect(print).toHaveBeenCalled();
  });

  it("prints on white, without the top bar, the buttons or the banner", () => {
    const media = (file: string) => {
      const css = readFileSync(file, "utf8");
      return css.slice(css.indexOf("@media print"));
    };
    const globals = media("src/app/globals.css");
    expect(globals).toMatch(/\.no-print,\s*button\s*\{\s*display: none !important;/);
    // White, written as a pattern: colours are written only in globals.css.
    expect(globals).toMatch(/--ground: #f{6};/);
    expect(globals).toMatch(/--panel-bg: #f{6};/);
    expect(media("src/components/AppShell.module.css")).toMatch(/\.skipLink,\s*\.header\s*\{\s*display: none;/);
    expect(media("src/components/decor.module.css")).toMatch(/\.stars,[^{]*\{\s*display: none;/);
    expect(media("src/components/result.module.css")).toMatch(/\.actions\s*\{\s*display: none;/);

    // The buttons and the banner carry the class that hides them.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 23, 10, 0));
    draftStore.update(() => ticked());
    show(ticked());
    expect(screen.getByRole("status", { name: "Reminder" }).className).toContain("no-print");
    const actions = screen.getByRole("button", { name: "Copy summary" }).closest(".no-print");
    expect(actions).not.toBeNull();
    expect(screen.getByRole("link", { name: "Back to my answers" }).closest(".no-print")).not.toBeNull();
  });
});

describe("Add to my calendar", () => {
  /** Presses the button and gives the file that was saved. */
  async function savedFile(): Promise<{ name: string; text: string; type: string }> {
    let blob: Blob | null = null;
    let name = "";
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: (value: Blob) => {
        blob = value;
        return "blob:calendar";
      },
      revokeObjectURL: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      name = this.download;
    });
    fireEvent.click(screen.getByRole("button", { name: "Add to my calendar" }));
    const file = blob as unknown as Blob;
    return { name, text: await file.text(), type: file.type };
  }

  it("saves a file with an all-day event on the next zakat date, three alerts and no amounts", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 1, 10, 0));
    show(ticked());
    const { name, text, type } = await savedFile();
    expect(name).toBe("zakat-date-2026-11-30.ics");
    expect(type).toContain("text/calendar");
    expect(text).toContain("DTSTART;VALUE=DATE:20261130");
    expect(text).toContain("SUMMARY:Zakat due");
    expect(text.match(/TRIGGER:-P(30|7|1)D/g)).toEqual(["TRIGGER:-P30D", "TRIGGER:-P7D", "TRIGGER:-P1D"]);
    expect(text).not.toMatch(/\bRs\b|1,05,001|42,00,000/);
    expect(text).not.toContain("URL:");
  });

  it("links to the app when SITE_URL is given", async () => {
    show(ticked(), "https://zakat.example");
    expect((await savedFile()).text).toContain("URL:https://zakat.example");
  });

  it("reads SITE_URL only, and gives nothing when it is not set", () => {
    vi.stubEnv("SITE_URL", undefined as unknown as string);
    expect(calendarSiteUrl()).toBe("");
    vi.stubEnv("SITE_URL", " https://zakat.example/ ");
    expect(calendarSiteUrl()).toBe("https://zakat.example");
  });

  it("is next to the zakat date, with the reminder text", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 1, 10, 0));
    show(ticked());
    const date = screen.getByRole("heading", { name: "Zakat date" }).closest("section")!;
    expect(date.textContent).toContain("Reminder: Your zakat date is in 29 days (30 November 2026).");
    expect(within(date).getByRole("button", { name: "Add to my calendar" })).toBeDefined();
  });

  it("is not there, and neither is a banner, when there is no zakat date", () => {
    draftStore.update(() => emptyDraft());
    render(<ResultScreen />);
    expect(screen.queryByRole("button", { name: "Add to my calendar" })).toBeNull();
    expect(screen.queryByRole("status", { name: "Reminder" })).toBeNull();
  });
});

describe("Start again", () => {
  const open = () => {
    router.start("/result");
    return render(<TestApp result={<ResultScreen />} />);
  };

  it("asks first, and Cancel changes nothing", () => {
    draftStore.update(() => ticked());
    open();
    fireEvent.click(screen.getByRole("button", { name: "Start again" }));
    const question = screen.getByRole("group", { name: "Start again?" });
    expect(question.textContent).toContain("Your zakat date and your reminder settings stay.");
    fireEvent.click(within(question).getByRole("button", { name: "Cancel" }));
    expect(draftStore.get().cash).toBe("50,000");
    expect(router.path).toBe("/result");
  });

  it("clears the money answers and the prices, keeps the zakat date and the reminder settings, and opens Calculate", () => {
    const before = ticked({ person: { forWhom: "me", name: "Ayesha" } });
    draftStore.update(() => before);
    setPrefs({ showAll: true, reminderHiddenOn: "2026-11-23" });
    open();
    expect(appStorage.get().lastResult).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Start again" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear my answers and start again" }));

    const after = draftStore.get();
    expect(router.path).toBe("/calculate");
    // The zakat date stays.
    expect(after.zakatDate).toEqual(before.zakatDate);
    expect(after.dateCalendar).toBe(before.dateCalendar);
    expect(after.dateChoice).toBe(before.dateChoice);
    // The answers and the prices are gone.
    const empty = emptyDraft();
    expect(after.cash).toBe("");
    expect(after.bankAccounts).toEqual([]);
    expect(after.goldItems).toEqual([]);
    expect(after.owned).toBeNull();
    expect(after.none).toEqual({});
    expect(after.parked).toEqual({});
    expect(after.prices).toEqual(empty.prices);
    expect(appStorage.get().lastResult).toBeNull();
    // The reminder settings are untouched.
    expect(getPrefs()).toEqual({ showAll: true, reminderHiddenOn: "2026-11-23" });
    // The Calculate page opens on the date already filled in.
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Calculate your zakat");
  });
});

describe("the situations that were not asked", () => {
  it("are named when More situations was never opened", () => {
    show(ticked());
    expect(page()).toContain(
      "We did not ask about Committee (BC), Provident fund and Bank took zakat, because they were under More situations.",
    );
    expect(screen.getByRole("link", { name: "add them on the Calculate page" }).getAttribute("href")).toBe(
      "/calculate#what-you-own",
    );
  });

  it("are not mentioned once they were shown", () => {
    show(ticked({ moreShown: true }));
    expect(page()).not.toContain("We did not ask about");
    cleanup();
    setPrefs({ showAll: true });
    show(ticked());
    expect(page()).not.toContain("We did not ask about");
  });
});
