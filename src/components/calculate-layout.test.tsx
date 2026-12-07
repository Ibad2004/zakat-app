// The Calculate page as one page: the old addresses lead to it, Continue opens
// it, and its layout puts the live panel beside the parts on a wide screen and
// under them on a narrow one. jsdom applies no media
// queries, so the layout is read from the style sheets.
import { existsSync, readFileSync } from "node:fs";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import nextConfig, { OLD_PAGES } from "../../next.config";
import { draftStore } from "@/lib/draft/store";
import { syncDates } from "@/lib/draft/calendar";
import { confirmPrices, exampleDraft } from "@/lib/draft/test-helpers";
import { appStorage } from "@/lib/storage/appStorage";
import { router, TestApp } from "./test-app";

vi.mock("next/navigation", async () => (await import("./test-router")).navigationMock);
vi.mock("next/link", async () => (await import("./test-router")).linkMock);

const open = (path: string) => {
  router.start(path);
  return render(<TestApp />);
};

beforeEach(() => {
  window.localStorage.clear();
  appStorage.reload();
  draftStore.reset();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  delete (Element.prototype as Partial<Element>).scrollIntoView;
});

const css = (file: string) => readFileSync(file, "utf8");
/** The declarations of a rule, outside or inside a media query. */
const rule = (sheet: string, selector: string, media?: string) => {
  const scope = media ? sheet.slice(sheet.indexOf(media)) : sheet;
  const match = new RegExp(`${selector.replace(".", "\\.")}\\s*\\{([^}]*)\\}`).exec(scope);
  expect(match, `${selector} ${media ?? ""}`).not.toBeNull();
  return match![1];
};

describe("the old pages", () => {
  it.each(["/setup", "/owned", "/wizard/cash", "/wizard/prices", "/review"])(
    "%s redirects to the Calculate page",
    async (path) => {
      const redirects = await nextConfig.redirects!();
      const match = redirects.find((redirect) => {
        const pattern = redirect.source.replace(/:step\*/, ".*");
        return new RegExp(`^${pattern}$`).test(path);
      });
      expect(match?.destination).toBe("/calculate");
      expect(match?.permanent).toBe(true);
    },
  );

  it("are gone from the app, so only the redirect answers them", () => {
    expect(OLD_PAGES).toContain("/wizard");
    for (const page of ["setup", "owned", "wizard", "review"]) {
      expect(existsSync(`src/app/${page}`), page).toBe(false);
    }
    expect(existsSync("src/app/calculate/page.tsx")).toBe(true);
  });
});

describe("Continue on Home", () => {
  it("opens the Calculate page at the part last worked in, with what was entered", () => {
    draftStore.update(() => exampleDraft({ owned: { cash: true, gold: true }, lastStep: "gold" }));
    open("/");
    const link = screen.getByRole("link", { name: "Continue" });
    expect(link.getAttribute("href")).toBe("/calculate#form-gold");
    fireEvent.click(link);
    expect(router.path).toBe("/calculate#form-gold");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Calculate your zakat");
    expect((screen.getByLabelText("Cash at home (Rs)") as HTMLInputElement).value).toBe("50,000");
  });

  it("and Back on the Calculate page goes to Home again", () => {
    draftStore.update(() => exampleDraft({ owned: { cash: true } }));
    open("/");
    fireEvent.click(screen.getByRole("link", { name: "Continue" }));
    act(() => router.back());
    expect(router.path).toBe("/");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Work out your zakat. See the rule behind every number.");
  });
});

describe("the live panel beside the form", () => {
  it("holds Zakat so far, the due date, the nisab bar with its sentence, the lines and what is not counted", () => {
    draftStore.update(() => exampleDraft({ owned: { cash: true, bank: true, gold: true } }));
    open("/calculate");
    const side = screen.getByRole("complementary", { name: "Summary" });
    expect(within(side).getByRole("region", { name: "Zakat so far" })).toBeDefined();
    expect(side.textContent).toMatch(/Due on \d{1,2} \w+ \d{4}, (today|tomorrow|in \d+ days)/);
    const nisab = within(side).getByRole("region", { name: "Compared with the nisab" });
    expect(nisab.querySelector("svg")).not.toBeNull();
    expect(nisab.textContent).toMatch(/(Above|Below) the nisab/);
    for (const line of ["Wealth you hold", "Debts due this year", "Net wealth"]) {
      expect(within(side).getByText(line, { selector: "dt" })).toBeDefined();
    }
    expect(within(side).getByRole("region", { name: "Not counted" })).toBeDefined();
    expect(within(side).getByRole("button", { name: "Calculate my zakat" })).toBeDefined();
  });

  it("comes after the form, so that the form is read first", () => {
    open("/calculate");
    const form = screen.getByRole("form", { name: "Calculate your zakat" });
    const side = screen.getByRole("complementary", { name: "Summary" });
    expect(form.compareDocumentPosition(side) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("sits beside the form on a wide screen, about 360 px wide and kept in view", () => {
    const sheet = css("src/components/calculate.module.css");
    const wide = "@media screen and (min-width: 960px)";
    expect(rule(sheet, ".columns", wide)).toContain("grid-template-columns: minmax(0, 1fr) var(--side-width)");
    expect(css("src/app/globals.css")).toMatch(/--side-width: 3[4-8]\dpx/);
    const live = css("src/components/live.module.css");
    const side = rule(live, ".side", wide);
    expect(side).toContain("position: sticky");
    expect(side).toContain("inset-block-start: 16px");
    expect(side).toContain("overflow-y: auto");
  });

  it("goes under the parts on a narrow screen, in one column that never scrolls sideways", () => {
    const sheet = css("src/components/calculate.module.css");
    const narrow = sheet.slice(0, sheet.indexOf("@media"));
    expect(rule(narrow, ".columns")).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(rule(narrow, ".main")).toContain("min-inline-size: 0");
    const live = css("src/components/live.module.css");
    expect(live.slice(0, live.indexOf("@media"))).not.toMatch(/position: sticky/);
  });

  it("keeps the bar's words for missing information and a year not yet due", () => {
    draftStore.update(() => {
      const draft = exampleDraft({ owned: { cash: true, bank: true, gold: true } });
      draft.prices.gold[22] = "";
      return draft;
    });
    open("/calculate");
    const bar = screen.getByRole("region", { name: "Zakat so far" });
    expect(bar.textContent).toContain("Not enough information yet");
    cleanup();

    // First owned on 1 Dhu al-Hijjah 1447: the first zakat date is 7 May 2027.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 4, 10, 0));
    draftStore.update(() =>
      confirmPrices(
        syncDates(
          exampleDraft({
            owned: { cash: true, bank: true, gold: true },
            dateChoice: "first-owned",
            firstOwnedDate: { day: "1", month: "12", year: "1447" },
          }),
          "2026-12-04",
        ),
      ),
    );
    open("/calculate");
    expect(screen.getByRole("region", { name: "Zakat so far" }).textContent).toContain("Not due yet");
    vi.useRealTimers();
  });
});

describe("the page width", () => {
  it("lets the wide pages use up to about 1200 px, centred, with small margins", () => {
    const globals = css("src/app/globals.css");
    expect(globals).toContain("--page-max: 1200px");
    expect(globals).toMatch(/--page-padding: clamp\(16px, 3vw, 32px\)/);
    const shell = css("src/components/AppShell.module.css");
    expect(shell).toContain("margin-inline: auto");
    expect(shell).toContain("var(--page-max)");
    // A page that is not wide keeps the reading column; data-wide and data-full widen it.
    expect(shell).toMatch(/\.main > \*\s*\{[^}]*var\(--column-width\)/);
    expect(shell).toMatch(/\.main > \[data-wide\]\s*\{[^}]*var\(--page-max\)/);
  });

  it("marks the Calculate page as full width, with its own page-width content", () => {
    open("/calculate");
    const page = document.querySelector("[data-full]");
    expect(page).not.toBeNull();
    expect(page!.querySelectorAll(".page-width").length).toBeGreaterThan(0);
  });
});
