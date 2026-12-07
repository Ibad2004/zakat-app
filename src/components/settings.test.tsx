// The settings page: theme, saved prices, the data on this device, rules and About.
import { readFileSync } from "node:fs";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { draftStore } from "@/lib/draft/store";
import { getPrefs, PREFS_KEY, reloadPrefs } from "@/lib/prefs/prefs";
import { confirmPrices, exampleDraft } from "@/lib/draft/test-helpers";
import { appStorage, DATA_KEY } from "@/lib/storage/appStorage";
import { buildBackup } from "@/lib/storage/backup";
import type { ResultSummary } from "@/lib/storage/schema";
import { THEME_STORAGE_KEY } from "@/lib/theme/theme";
import { mockSystemTheme } from "@/lib/theme/test-helpers";
import { REVIEW_NOTE } from "./review-note";
import { SettingsScreen } from "./SettingsScreen";

const summary = (): ResultSummary => ({
  calculatedOn: "2026-11-30",
  status: "due",
  zakatPaisas: 10_500_001,
  priceDate: "2026-11-30",
  zakatDate: { year: 1448, month: 6, day: 20 },
  inputFingerprint: "abcd1234",
});

beforeEach(() => {
  mockSystemTheme(false);
  window.localStorage.clear();
  appStorage.reload();
  reloadPrefs();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const link = (name: string) => screen.queryByRole("link", { name });
const page = () => document.body.textContent!;

describe("the settings page", () => {
  it("has a heading and a section for each setting", () => {
    render(<SettingsScreen />);
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Settings",
    ]);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Theme",
      "Calculate page",
      "Language",
      "Saved prices",
      "Your data on this device",
      "Rules & Sources",
      "About",
    ]);
  });

  it("switches the theme and keeps the choice", () => {
    render(<SettingsScreen />);
    const group = screen.getByRole("group", { name: "Theme" });
    expect(within(group).getByRole("button", { name: "Automatic" }).getAttribute("aria-pressed")).toBe("true");

    click("Dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(within(group).getByRole("button", { name: "Dark" }).getAttribute("aria-pressed")).toBe("true");

    click("Light");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("shows no language control, and says so", () => {
    render(<SettingsScreen />);
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByRole("button", { name: /urdu|اردو/i })).toBeNull();
    expect(page()).toContain("Language: English only for now.");
  });

  it("links to the rules and sources", () => {
    render(<SettingsScreen />);
    expect(link("Rules & Sources")?.getAttribute("href")).toBe("/rules");
  });

  it("shows the version and the scholar note in About", () => {
    render(<SettingsScreen />);
    const about = screen.getByRole("heading", { name: "About" }).closest("section")!;
    const version = JSON.parse(readFileSync("package.json", "utf8")).version;
    expect(about.textContent).toContain(`Zakat, version ${version}`);
    expect(about.textContent).toContain(REVIEW_NOTE);
  });

  it("gives every control a name, so it can be used with a keyboard and a screen reader", () => {
    appStorage.update({ draft: exampleDraft(), lastResult: summary() });
    render(<SettingsScreen />);
    for (const control of screen.getAllByRole("button")) {
      expect(control.textContent?.trim()).not.toBe("");
    }
    for (const anchor of screen.getAllByRole("link")) {
      expect(anchor.textContent?.trim()).not.toBe("");
    }
    expect(screen.getByLabelText("Import a backup file")).toBeDefined();
  });
});

describe("Show all options", () => {
  it("is a named checkbox, off at first, that is kept on the device", () => {
    render(<SettingsScreen />);
    const box = screen.getByRole("checkbox", { name: "Show all options" }) as HTMLInputElement;
    expect(box.checked).toBe(false);
    expect(box.getAttribute("aria-describedby")).toBe("show-all-hint");
    fireEvent.click(box);
    expect(box.checked).toBe(true);
    expect(getPrefs().showAll).toBe(true);
    expect(JSON.parse(window.localStorage.getItem(PREFS_KEY)!)).toMatchObject({ showAll: true });
    fireEvent.click(box);
    expect(getPrefs().showAll).toBe(false);
  });
});

describe("the saved prices", () => {
  it("shows the date and a link to update them", () => {
    draftStore.update(() => exampleDraft());
    render(<SettingsScreen />);
    expect(page()).toContain("Prices saved for 30 November 2026");
    expect(link("Update prices")?.getAttribute("href")).toBe("/calculate#prices");
  });

  it("shows no date when no price is saved", () => {
    render(<SettingsScreen />);
    expect(page()).not.toContain("Prices saved for");
    expect(page()).toContain("No prices saved yet.");
    expect(link("Update prices")).toBeNull();
  });

  it("shows the warning when the price date is not the zakat date", () => {
    const draft = exampleDraft();
    draft.prices.date = "2026-11-01";
    draftStore.update(() => confirmPrices(draft));
    render(<SettingsScreen />);
    expect(page()).toContain("29 days before your zakat date");
  });
});

describe("backup, import and delete", () => {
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

    render(<SettingsScreen />);
    click("Save a backup file");

    expect(names).toEqual([expect.stringMatching(/^zakat-backup-\d{4}-\d{2}-\d{2}\.json$/)]);
    const contents = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(blobs[0]);
    });
    expect(JSON.parse(contents).draft).toEqual({ ...exampleDraft(), lastChanged: expect.any(String) });
  });

  it("cannot back up when there is nothing", () => {
    render(<SettingsScreen />);
    expect(
      (screen.getByRole("button", { name: "Save a backup file" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("shows what will be replaced and replaces only after confirming", async () => {
    draftStore.update(() => exampleDraft({ cash: "1", bankAccounts: [] }));
    render(<SettingsScreen />);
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
    render(<SettingsScreen />);
    await choose(backupText());
    click("Cancel");
    expect(draftStore.get().cash).toBe("1");
  });

  it("explains a damaged file and leaves the data as it was", async () => {
    draftStore.update(() => exampleDraft());
    const before = window.localStorage.getItem(DATA_KEY);
    render(<SettingsScreen />);
    await choose("{damaged");
    expect(page()).toContain("damaged or is not a backup file. Nothing was changed.");
    expect(screen.queryByRole("button", { name: "Replace" })).toBeNull();
    expect(window.localStorage.getItem(DATA_KEY)).toBe(before);
  });

  it("deletes everything only after confirming", () => {
    appStorage.update({ draft: exampleDraft(), lastResult: summary() });
    render(<SettingsScreen />);
    click("Delete all data on this device");
    click("Cancel");
    expect(appStorage.get().draft).not.toBeNull();

    click("Delete all data on this device");
    click("Delete everything");
    expect(window.localStorage.length).toBe(0);
    expect(page()).toContain("All data on this device was deleted.");
  });
});

