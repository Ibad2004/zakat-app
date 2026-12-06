import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { emptyDraft } from "@/lib/draft/draft";
import { draftStore } from "@/lib/draft/store";
import { confirmPrices, exampleDraft } from "@/lib/draft/test-helpers";
import { toEngineInput } from "@/lib/draft/toEngineInput";
import { appStorage, DATA_KEY } from "@/lib/storage/appStorage";
import { inputFingerprint } from "@/lib/storage/result";
import type { ResultSummary } from "@/lib/storage/schema";
import { mockSystemTheme } from "@/lib/theme/test-helpers";
import { STORAGE_MESSAGES, StorageNotice } from "./StorageNotice";

const fingerprint = () => {
  const converted = toEngineInput(exampleDraft());
  if (!converted.ok) throw new Error("The example must convert");
  return inputFingerprint(converted.input);
};

const summary = (changes: Partial<ResultSummary> = {}): ResultSummary => ({
  calculatedOn: "2026-11-30",
  status: "due",
  zakatPaisas: 10_500_001,
  priceDate: "2026-11-30",
  zakatDate: { year: 1448, month: 6, day: 20 },
  inputFingerprint: fingerprint(),
  ...changes,
});

beforeEach(() => {
  mockSystemTheme(false);
  window.localStorage.clear();
  appStorage.reload();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const link = (name: string) => screen.queryByRole("link", { name });
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const page = () => document.body.textContent!;
/** Home's one main action, whichever it is. */
const mainActions = () =>
  ["Start", "Continue"].filter((name) => link(name) !== null);

describe("Home with nothing saved", () => {
  it("shows the hero copy, the three points and one way to start", () => {
    render(<Home />);
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Work out your zakat. See the rule behind every number.",
    ]);
    for (const text of [
      "Hanafi rules for Pakistan. Gold and silver prices fill in for you, and what you type stays on this device.",
      "Every rule links to its source",
      "No sign-up, no account",
      "Your zakat date and reminders in one place",
      "How zakat is calculated",
      "The rules in this app are being reviewed by a scholar. Until then, check anything unusual with one.",
    ]) {
      expect(screen.getByText(text)).toBeDefined();
    }
    expect(mainActions()).toEqual(["Start"]);
    expect(link("Start")?.getAttribute("href")).toBe("/calculate");
    expect(link("Read the rules")?.getAttribute("href")).toBe("/rules");
    expect(page()).not.toContain("Welcome back");
  });

  it("explains how it works in three numbered cards", () => {
    render(<Home />);
    const how = screen.getByRole("heading", { name: "How it works" }).parentElement!;
    expect(within(how).getAllByRole("listitem").slice(0, 3).map((item) => item.textContent)).toEqual([
      "1Enter your date",
      "2Tick what you own",
      "3Read your result",
    ]);
  });

  it("shows a fixed example marked as sample figures, never the person's own entries", () => {
    draftStore.update(() => ({ ...exampleDraft(), cash: "99" }));
    render(<Home />);
    const card = screen.getByRole("figure", { name: "An example with sample figures" });
    expect(card.textContent).toContain("Sample figures");
    expect(card.textContent).toContain("Rs 1,27,232");
    expect(card.textContent).toContain("CashRs 20,00,000");
    expect(card.textContent).toContain("Gold 10 tolaRs 42,89,250");
    expect(card.textContent).toContain("Debtsminus Rs 12,00,000");
    expect(card.textContent).not.toContain("99");
  });

  it("shows no price date, result or zakat date", () => {
    render(<Home />);
    expect(page()).not.toContain("Prices saved for");
    expect(page()).not.toContain("Last result");
    expect(page()).not.toContain("Your zakat date:");
    expect(link("Update prices")).toBeNull();
  });

  it("has no language control yet", () => {
    render(<Home />);
    expect(screen.queryByText("اردو")).toBeNull();
  });
});

describe("Home with a draft", () => {
  it("welcomes the person back and offers Continue, to the first part of the Calculate page that needs something", () => {
    draftStore.update(() => ({ ...emptyDraft(), cash: "5" }));
    render(<Home />);
    expect(page()).toContain("Welcome back");
    expect(mainActions()).toEqual(["Continue"]);
    expect(link("Continue")?.getAttribute("href")).toBe("/calculate#your-zakat-date");
    expect(screen.getByRole("button", { name: "Start again" })).toBeDefined();
  });

  it("continues to the Calculate page when everything is filled in", () => {
    draftStore.update(() => exampleDraft({ owned: { cash: true, bank: true, gold: true } }));
    render(<Home />);
    expect(link("Continue")?.getAttribute("href")).toBe("/calculate");
    expect(page()).toContain("Your zakat date: 20 Jumada II 1448 AH");
  });

  it("asks before starting again, and cancelling keeps everything", () => {
    draftStore.update(() => exampleDraft());
    render(<Home />);
    click("Start again");
    expect(document.activeElement).toBe(screen.getByRole("group", { name: "Start again?" }));
    click("Cancel");
    expect(draftStore.get()).toEqual({ ...exampleDraft(), lastChanged: expect.any(String) });
  });

  it("starts again when confirmed, keeping prices to be confirmed again", () => {
    draftStore.update(() => exampleDraft());
    render(<Home />);
    click("Start again");
    click("Clear my entries");

    expect(draftStore.get()).toMatchObject({ cash: "", bankAccounts: [], goldItems: [] });
    expect(draftStore.get().prices).toEqual({ ...exampleDraft().prices, confirmed: null });
    expect(mainActions()).toEqual(["Start"]);
    expect(page()).toContain("Prices saved for 30 November 2026");
  });

  it("shows the saved price date with a link to update", () => {
    draftStore.update(() => exampleDraft());
    render(<Home />);
    const date = screen.getByText("Prices saved for 30 November 2026");
    expect(date.parentElement?.className).toBe("");
    expect(link("Update prices")?.getAttribute("href")).toBe("/calculate#prices");
  });

  it("uses the warning style when the price date is not the zakat date", () => {
    const draft = exampleDraft();
    draft.prices.date = "2026-11-01";
    draftStore.update(() => confirmPrices(draft));
    render(<Home />);
    const box = screen.getByText("Prices saved for 1 November 2026").parentElement!;
    expect(box.className).toMatch(/note/);
    expect(box.textContent).toContain("29 days before your zakat date");
  });

  it("shows no price date when no price was typed", () => {
    const draft = exampleDraft();
    draft.prices.gold[22] = "";
    draft.prices.silver = "";
    draftStore.update(() => draft);
    render(<Home />);
    expect(page()).not.toContain("Prices saved for");
  });
});

describe("Home with a last result", () => {
  const show = (result: ResultSummary) => {
    appStorage.update({ draft: exampleDraft(), lastResult: result });
    render(<Home />);
    return screen.getByRole("heading", { name: "Last result" }).parentElement!;
  };

  it("shows the date, status, rounded and exact amount, and opens it", () => {
    const card = show(summary());
    expect(card.textContent).toContain("Calculated on 30 November 2026");
    expect(card.textContent).toContain("Zakat due: Rs 1,05,001");
    expect(card.textContent).toContain("Exact amount: Rs 1,05,000.01");
    expect(within(card).getByRole("link", { name: "Open this result" }).getAttribute("href")).toBe(
      "/result",
    );
  });

  it.each([
    ["not-due", 0, "No zakat due. Your net wealth is below the nisab."],
    ["undetermined", null, "Not decided. Ask a scholar. No amount was given."],
    ["year-restarted", null, "Your zakat year restarts. No amount was given."],
  ] as const)("shows %s", (status, zakatPaisas, text) => {
    const card = show(summary({ status, zakatPaisas }));
    expect(card.textContent).toContain(text);
    expect(card.textContent).not.toContain("Rs ");
    if (status !== "not-due") expect(card.textContent).not.toMatch(/no zakat due/i);
  });

  it("does not offer to open a result made from other entries", () => {
    const card = show(summary({ inputFingerprint: "00000000" }));
    expect(link("Open this result")).toBeNull();
    expect(card.textContent).toContain("not the ones used for this result");
  });

  it("still shows the result and its zakat date after starting again", () => {
    appStorage.update({ draft: null, lastResult: summary() });
    render(<Home />);
    expect(page()).toContain("Zakat due: Rs 1,05,001");
    expect(page()).toContain("Your zakat date: 20 Jumada II 1448 AH");
    expect(mainActions()).toEqual(["Start"]);
  });
});

describe("Home has no settings controls of its own", () => {
  it("links to the settings and the rules, and holds no backup, import, delete or theme controls", () => {
    render(<Home />);
    expect(link("Read the rules")?.getAttribute("href")).toBe("/rules");
    for (const name of [
      "Save a backup file",
      "Delete all data on this device",
      "Automatic",
      "Light",
      "Dark",
    ]) {
      expect(screen.queryByRole("button", { name })).toBeNull();
    }
    expect(screen.queryByLabelText("Import a backup file")).toBeNull();
  });

  it("points the how zakat is calculated rule link at the rules page", () => {
    render(<Home />);
    expect(link("Section 7")?.getAttribute("href")).toBe("/rules#7-the-calculation-step-by-step");
  });
});

describe("the storage message", () => {
  it("says nothing when saving works", () => {
    render(<StorageNotice />);
    expect(screen.getByRole("alert").textContent).toBe("");
  });

  it("says when storage is full", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    render(<StorageNotice />);
    act(() => draftStore.update((draft) => ({ ...draft, cash: "1" })));
    expect(screen.getByRole("alert").textContent).toBe(STORAGE_MESSAGES.full);
  });

  it("explains unreadable data and deletes it only after confirming", () => {
    window.localStorage.setItem(DATA_KEY, "broken");
    appStorage.reload();
    render(<StorageNotice />);
    expect(page()).toContain(STORAGE_MESSAGES.unreadable);

    click("Delete the unreadable data");
    expect(window.localStorage.getItem(DATA_KEY)).toBe("broken");
    click("Delete it");
    expect(window.localStorage.getItem(DATA_KEY)).toBeNull();
    expect(screen.getByRole("alert").textContent).toBe("");
  });
});
