// The header link, Continue opening the last page visited, and the lines on Home
// about what is saved.
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { emptyDraft, type Draft, type LastStep } from "@/lib/draft/draft";
import { continueHref, formsDone } from "@/lib/draft/progress";
import { draftStore } from "@/lib/draft/store";
import { confirmPrices, exampleDraft } from "@/lib/draft/test-helpers";
import { toEngineInput } from "@/lib/draft/toEngineInput";
import { appStorage } from "@/lib/storage/appStorage";
import { inputFingerprint } from "@/lib/storage/result";
import { mockSystemTheme } from "@/lib/theme/test-helpers";
import { AppShell } from "./AppShell";
import { CalculateScreen } from "./CalculateScreen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: ComponentProps<"a">) => (
    <a {...rest} href={String(href)}>
      {children}
    </a>
  ),
}));

beforeEach(() => {
  mockSystemTheme(false);
  window.localStorage.clear();
  appStorage.reload();
  draftStore.reset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the name in the header", () => {
  it("is a link to the home page, with the brand mark beside it", () => {
    render(
      <AppShell language="en">
        <p>Page</p>
      </AppShell>,
    );
    const link = within(screen.getByRole("banner")).getByRole("link", { name: "Zakat" });
    expect(link.getAttribute("href")).toBe("/");
    // The mark is decoration, and sits inside the link.
    const mark = link.querySelector("svg");
    expect(mark?.getAttribute("aria-hidden")).toBe("true");
  });

  it("is at least 44px tall and has the usual focus ring", () => {
    const css = readFileSync("src/components/AppShell.module.css", "utf8");
    const rule = /\.homeLink\s*\{([^}]*)\}/.exec(css)![1];
    expect(rule).toContain("min-block-size: var(--touch-target)");
    expect(readFileSync("src/app/globals.css", "utf8")).toContain("--touch-target: 44px");
    // The one focus ring of the app applies to every link.
    expect(readFileSync("src/app/globals.css", "utf8")).toMatch(
      /:focus-visible\s*\{[^}]*outline: var\(--focus-width\) solid var\(--focus\)/,
    );
  });
});

/** Cash, bank and gold ticked. Only cash is filled in, so the first unfinished step is the bank. */
const started = (changes: Partial<Draft> = {}): Draft => ({
  ...emptyDraft(),
  zakatDate: { day: "20", month: "6", year: "1448", adjustment: 0 },
  wealthFellToZero: false,
  cash: "50,000",
  owned: { cash: true, bank: true, gold: true },
  ...changes,
});

describe("Continue", () => {
  it("opens the Calculate page at the first unfinished part when no part was recorded", () => {
    expect(continueHref(started())).toBe("/calculate#form-bank");
  });

  it.each<[LastStep, string]>([
    ["cash", "/calculate#form-cash"],
    ["gold", "/calculate#form-gold"],
    ["prices", "/calculate#prices"],
    ["owned", "/calculate#what-you-own"],
    ["setup", "/calculate#your-zakat-date"],
  ])("opens the Calculate page at the part last worked in: %s", (lastStep, href) => {
    expect(continueHref(started({ lastStep }))).toBe(href);
  });

  it("opens the top of the Calculate page when nothing is unfinished and no part was recorded", () => {
    const done = confirmPrices(exampleDraft({ owned: { cash: true, bank: true, gold: true } }));
    expect(continueHref(done)).toBe("/calculate");
  });

  it("asks for the tiles first when nothing is ticked yet", () => {
    expect(continueHref({ ...exampleDraft(), owned: null })).toBe("/calculate#what-you-own");
  });

  it("falls back to the first unfinished step when the form is no longer ticked", () => {
    const draft = started({ lastStep: "gold", owned: { cash: true, bank: true } });
    expect(continueHref(draft)).toBe("/calculate#form-bank");
  });

  it("still opens a form that is ticked, even when an earlier one is unfinished", () => {
    expect(continueHref(started({ lastStep: "gold" }))).toBe("/calculate#form-gold");
  });
});

describe("recording the last page", () => {
  it("notes the part of the page the person works in, without counting it as a change", () => {
    draftStore.update(() => started({ lastChanged: "2026-11-30T09:00:00.000Z" }));
    const before = draftStore.get();
    render(<CalculateScreen />);
    fireEvent.focus(within(document.getElementById("form-gold")!).getAllByRole("button")[0]);
    const after = draftStore.get();
    expect(after.lastStep).toBe("gold");
    expect(after.lastChanged).toBe(before.lastChanged);
    expect(continueHref(after)).toBe("/calculate#form-gold");

    fireEvent.focus(within(document.getElementById("prices")!).getAllByRole("button")[0]);
    expect(draftStore.get().lastStep).toBe("prices");
  });

  it("does not start a draft by itself", () => {
    expect(draftStore.hasDraft()).toBe(false);
    render(<CalculateScreen />);
    expect(draftStore.hasDraft()).toBe(false);
  });

  it("dates every change to the entries", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-30T09:05:00Z"));
    draftStore.update((draft) => ({ ...draft, cash: "5" }));
    expect(draftStore.get().lastChanged).toBe("2026-11-30T09:05:00.000Z");
  });

  it("is what the Continue button on Home opens", () => {
    draftStore.update(() => started({ lastStep: "gold" }));
    render(<Home />);
    expect(screen.getByRole("link", { name: "Continue" }).getAttribute("href")).toBe("/calculate#form-gold");
  });
});

/** A draft as version 6 saved it: without the tiles kept aside and "More situations", which version 8 added. */
function asVersion6(draft: Draft) {
  const old: Partial<Draft> = { ...draft };
  delete old.parked;
  delete old.moreShown;
  return old;
}

describe("the lines on Home about what is saved", () => {
  const text = () => document.body.textContent!;
  const NOTE = "Your entries stay on this device. Use Settings to make a backup file.";

  it("counts the forms that are done, out of the forms that are ticked", () => {
    expect(formsDone(started())).toEqual({ done: 1, total: 3 });
    // A skipped form is done.
    expect(formsDone(started({ none: { bank: true } }))).toEqual({ done: 2, total: 3 });
    // Before the person has ticked anything, every form is in the flow.
    expect(formsDone({ ...started(), owned: null }).total).toBe(12);
  });

  it("says there is an unfinished calculation, when it was last changed, and how many forms are done", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-30T09:05:00Z"));
    draftStore.update(() => started());
    render(<Home />);
    expect(text()).toMatch(
      /You have an unfinished calculation\. Last changed 30 Nov 2026, \d{1,2}:\d{2} (am|pm)\. 1 of 3 forms done\./,
    );
    expect(text()).toContain(NOTE);
  });

  it("leaves out the time for a draft saved before it was kept", () => {
    // A draft saved by version 4 and upgraded has no time.
    window.localStorage.setItem(
      "zakat-app-data-v1",
      JSON.stringify({
        version: 6,
        draft: asVersion6({ ...started(), lastChanged: null }),
        lastResult: null,
      }),
    );
    appStorage.reload();
    render(<Home />);
    expect(text()).toContain("You have an unfinished calculation. 1 of 3 forms done.");
    expect(text()).not.toContain("Last changed");
  });

  it("shows nothing about saved entries when there is no draft", () => {
    render(<Home />);
    expect(text()).not.toContain("unfinished calculation");
    expect(text()).not.toContain(NOTE);
  });

  it("does not call a finished calculation unfinished, but keeps the note", () => {
    const draft = exampleDraft();
    const converted = toEngineInput(draft);
    if (!converted.ok) throw new Error("The example must convert");
    window.localStorage.setItem(
      "zakat-app-data-v1",
      JSON.stringify({
        version: 6,
        draft: asVersion6(draft),
        lastResult: {
          calculatedOn: "2026-11-30",
          status: "due",
          zakatPaisas: 10_500_001,
          priceDate: "2026-11-30",
          zakatDate: { year: 1448, month: 6, day: 20 },
          inputFingerprint: inputFingerprint(converted.input),
        },
      }),
    );
    appStorage.reload();
    render(<Home />);
    expect(text()).not.toContain("unfinished calculation");
    expect(text()).toContain(NOTE);
  });

  it("says only what is true: the entries are saved on the device, and Settings has the backup", () => {
    const settings = readFileSync("src/components/SettingsScreen.tsx", "utf8");
    const backup = readFileSync("src/components/BackupControls.tsx", "utf8");
    expect(settings).toContain("<BackupButton />");
    expect(backup).toMatch(/Save a backup file/);
    // Entries are written to the browser's local storage and nowhere else.
    expect(readFileSync("src/lib/storage/appStorage.ts", "utf8")).toContain("window.localStorage.setItem");
  });
});
