import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { emptyDraft } from "@/lib/draft/draft";
import { draftStore } from "@/lib/draft/store";
import { confirmPrices, exampleDraft } from "@/lib/draft/test-helpers";
import { toEngineInput } from "@/lib/draft/toEngineInput";
import { appStorage, DATA_KEY } from "@/lib/storage/appStorage";
import { buildBackup } from "@/lib/storage/backup";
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
  ["Calculate my zakat", "Continue"].filter((name) => link(name) !== null);

describe("Home with nothing saved", () => {
  it("shows the spec's copy and one way to start", () => {
    render(<Home />);
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Zakat",
    ]);
    for (const text of [
      "Calculate your zakat, the right way",
      "No signup. Your data stays on this phone.",
      "How zakat is calculated",
      "Follows the Hanafi fiqh. Every rule shows its source.",
    ]) {
      expect(screen.getByText(text)).toBeDefined();
    }
    expect(mainActions()).toEqual(["Calculate my zakat"]);
    expect(link("Calculate my zakat")?.getAttribute("href")).toBe("/setup");
  });

  it("shows no price date, result or zakat date", () => {
    render(<Home />);
    expect(page()).not.toContain("Prices saved for");
    expect(page()).not.toContain("Last result");
    expect(page()).not.toContain("Your zakat date");
    expect(link("Update prices")).toBeNull();
  });

  it("has no language control yet", () => {
    render(<Home />);
    expect(screen.queryByText("اردو")).toBeNull();
  });
});

describe("Home with a draft", () => {
  it("offers Continue, to the first screen that needs something", () => {
    draftStore.update(() => ({ ...emptyDraft(), cash: "5" }));
    render(<Home />);
    expect(mainActions()).toEqual(["Continue"]);
    expect(link("Continue")?.getAttribute("href")).toBe("/setup");
    expect(screen.getByRole("button", { name: "Start again" })).toBeDefined();
  });

  it("continues to the review when everything is filled in", () => {
    draftStore.update(() => exampleDraft());
    render(<Home />);
    expect(link("Continue")?.getAttribute("href")).toBe("/review");
    expect(page()).toContain("Your zakat date: 20 Jumada II 1448 AH");
  });

  it("asks before starting again, and cancelling keeps everything", () => {
    draftStore.update(() => exampleDraft());
    render(<Home />);
    click("Start again");
    expect(document.activeElement).toBe(screen.getByRole("group", { name: "Start again?" }));
    click("Cancel");
    expect(draftStore.get()).toEqual(exampleDraft());
  });

  it("starts again when confirmed, keeping prices to be confirmed again", () => {
    draftStore.update(() => exampleDraft());
    render(<Home />);
    click("Start again");
    click("Clear my entries");

    expect(draftStore.get()).toMatchObject({ cash: "", bankAccounts: [], goldItems: [] });
    expect(draftStore.get().prices).toEqual({ ...exampleDraft().prices, confirmed: null });
    expect(mainActions()).toEqual(["Calculate my zakat"]);
    expect(page()).toContain("Prices saved for 30 November 2026");
  });

  it("shows the saved price date with a link to update", () => {
    draftStore.update(() => exampleDraft());
    render(<Home />);
    const date = screen.getByText("Prices saved for 30 November 2026");
    expect(date.parentElement?.className).toBe("");
    expect(link("Update prices")?.getAttribute("href")).toBe("/wizard/prices");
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
    expect(mainActions()).toEqual(["Calculate my zakat"]);
  });
});

describe("backup, import and delete on Home", () => {
  const choose = async (contents: string) => {
    const file = new File([contents], "backup.json", { type: "application/json" });
    await act(async () => {
      fireEvent.change(screen.getByLabelText("Import a backup file"), {
        target: { files: [file] },
      });
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  };
  const backupText = () =>
    buildBackup({ draft: exampleDraft(), lastResult: summary() }, new Date("2026-11-30T09:00:00Z"));

  it("downloads one JSON file with what is saved", async () => {
    draftStore.update(() => exampleDraft());
    const blobs: Blob[] = [];
    const names: string[] = [];
    URL.createObjectURL = (blob) => {
      blobs.push(blob as Blob);
      return "blob:test";
    };
    URL.revokeObjectURL = () => {};
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });

    render(<Home />);
    click("Save a backup file");

    expect(names).toEqual([expect.stringMatching(/^zakat-backup-\d{4}-\d{2}-\d{2}\.json$/)]);
    const contents = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(blobs[0]);
    });
    expect(JSON.parse(contents).draft).toEqual(exampleDraft());
  });

  it("cannot back up when there is nothing", () => {
    render(<Home />);
    expect(
      (screen.getByRole("button", { name: "Save a backup file" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("shows what will be replaced and replaces only after confirming", async () => {
    draftStore.update(() => exampleDraft({ cash: "1", bankAccounts: [] }));
    render(<Home />);
    await choose(backupText());

    const panel = screen.getByRole("group", { name: /Replace what is saved/ });
    expect(panel.textContent).toContain("This will be replaced:");
    expect(panel.textContent).toContain("Bank accounts: 0");
    expect(panel.textContent).toContain("With the backup made on 30 November 2026:");
    expect(panel.textContent).toContain("Bank accounts: 1");
    expect(draftStore.get().cash).toBe("1");

    click("Replace");
    expect(appStorage.get()).toEqual({ draft: exampleDraft(), lastResult: summary() });
    expect(page()).toContain("The backup was imported.");
  });

  it("changes nothing when the import is cancelled", async () => {
    draftStore.update(() => exampleDraft({ cash: "1" }));
    render(<Home />);
    await choose(backupText());
    click("Cancel");
    expect(draftStore.get().cash).toBe("1");
  });

  it("explains a damaged file and leaves the data as it was", async () => {
    draftStore.update(() => exampleDraft());
    const before = window.localStorage.getItem(DATA_KEY);
    render(<Home />);
    await choose("{damaged");
    expect(page()).toContain("damaged or is not a backup file. Nothing was changed.");
    expect(screen.queryByRole("button", { name: "Replace" })).toBeNull();
    expect(window.localStorage.getItem(DATA_KEY)).toBe(before);
  });

  it("deletes everything only after confirming", () => {
    appStorage.update({ draft: exampleDraft(), lastResult: summary() });
    render(<Home />);
    click("Delete all data on this device");
    click("Cancel");
    expect(appStorage.get().draft).not.toBeNull();

    click("Delete all data on this device");
    click("Delete everything");
    expect(window.localStorage.length).toBe(0);
    expect(page()).toContain("All data on this device was deleted.");
    expect(page()).not.toContain("Last result");
    expect(mainActions()).toEqual(["Calculate my zakat"]);
  });
});

describe("the storage message", () => {
  it("says nothing when saving works", () => {
    render(<StorageNotice />);
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("says when storage is full", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    render(<StorageNotice />);
    act(() => draftStore.update((draft) => ({ ...draft, cash: "1" })));
    expect(screen.getByRole("status").textContent).toBe(STORAGE_MESSAGES.full);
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
    expect(screen.getByRole("status").textContent).toBe("");
  });
});
