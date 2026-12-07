// The parts of the Calculate page: only ticked tiles have a form, unticking
// keeps what was typed aside, one part is open at a time and Continue opens the
// next, and the live panel gives the same zakat as the result.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Draft } from "@/lib/draft/draft";
import { formatRupees, roundUpToRupee } from "@/lib/draft/format";
import { liveEstimate, liveReport } from "@/lib/draft/live";
import { sectionId, type Section } from "@/lib/draft/steps";
import { draftStore } from "@/lib/draft/store";
import { confirmPrices, exampleDraft } from "@/lib/draft/test-helpers";
import { toEngineInput } from "@/lib/draft/toEngineInput";
import { reloadPrefs } from "@/lib/prefs/prefs";
import { appStorage } from "@/lib/storage/appStorage";
import { calculateZakat } from "@/lib/zakat/calculate";
import { ResultScreen } from "./ResultScreen";
import { router, TestApp } from "./test-app";
import { isOpen, openPart, partHeader } from "./test-folds";

vi.mock("next/navigation", async () => (await import("./test-router")).navigationMock);
vi.mock("next/link", async () => (await import("./test-router")).linkMock);

const open = (path = "/calculate") => {
  router.start(path);
  return render(<TestApp result={<ResultScreen />} />);
};

beforeEach(() => {
  window.localStorage.clear();
  appStorage.reload();
  reloadPrefs();
  draftStore.reset();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  delete (Element.prototype as Partial<Element>).scrollIntoView;
});

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
/** The ids of the parts on the page, in order. */
const partIds = () => [...document.querySelectorAll("[data-fold]")].map((part) => part.id);
const ids = (sections: Section[]) => sections.map(sectionId);
/** The parts whose header says they are open. */
const openParts = () =>
  [...document.querySelectorAll("[data-fold] [aria-expanded=true]")].map(
    (header) => header.closest("[data-fold]")!.id,
  );

describe("only ticked tiles have a form", () => {
  it("shows a part for each ticked tile, and no form at all for the others", () => {
    draftStore.update(() => exampleDraft({ owned: { cash: true, gold: true } }));
    open();
    expect(partIds()).toEqual(ids(["setup", "owned", "cash", "gold", "prices"]));
    // Not even hidden: the bank form is not on the page.
    expect(document.getElementById(sectionId("bank"))).toBeNull();
    expect(screen.queryByText("Add bank account")).toBeNull();
    expect(screen.queryByLabelText("Balance (Rs)")).toBeNull();
  });

  it("shows no form before anything is ticked, even with answers saved", () => {
    draftStore.update(() => ({ ...exampleDraft(), owned: null }));
    open();
    expect(partIds()).toEqual(ids(["setup", "owned", "prices"]));
    expect(screen.queryByLabelText("Cash at home (Rs)")).toBeNull();
  });

  it("adds the part when a tile is ticked, in the order of the tiles", () => {
    draftStore.update(() => exampleDraft({ owned: { gold: true } }));
    open();
    openPart("owned");
    click("Cash");
    expect(partIds()).toEqual(ids(["setup", "owned", "cash", "gold", "prices"]));
  });
});

describe("unticking a tile", () => {
  it("removes its form, keeps what was typed aside, and brings it back on a tick", () => {
    draftStore.update(() => exampleDraft({ owned: { cash: true, gold: true } }));
    open();
    const before = liveEstimate(draftStore.get());
    openPart("owned");
    click("Cash");

    expect(document.getElementById(sectionId("cash"))).toBeNull();
    expect(screen.queryByLabelText("Cash at home (Rs)")).toBeNull();
    // Kept aside, and out of the calculation.
    expect(draftStore.get().cash).toBe("");
    expect(draftStore.get().parked.cash).toEqual({ cash: "50,000" });
    expect(liveEstimate(draftStore.get())).not.toEqual(before);

    click("Cash");
    expect(document.getElementById(sectionId("cash"))).not.toBeNull();
    expect((screen.getByLabelText("Cash at home (Rs)") as HTMLInputElement).value).toBe("50,000");
    expect(draftStore.get().parked.cash).toBeUndefined();
    expect(liveEstimate(draftStore.get())).toEqual(before);
  });
});

describe("one part open at a time", () => {
  it("opens the first part that is not finished, and only that one", () => {
    open();
    expect(openParts()).toEqual(ids(["setup"]));
  });

  it("closes the open part when another is opened", () => {
    draftStore.update(() => exampleDraft({ owned: { cash: true, gold: true } }));
    open();
    openPart("cash");
    expect(openParts()).toEqual(ids(["cash"]));
    openPart("gold");
    expect(openParts()).toEqual(ids(["gold"]));
    // The header closes its own part too.
    act(() => fireEvent.click(partHeader("gold")!));
    expect(openParts()).toEqual([]);
  });

  it("goes from part to part with Continue, folding each finished part into one line with Edit", () => {
    draftStore.update(() =>
      confirmPrices(exampleDraft({ owned: { cash: true, bank: true, gold: true } })),
    );
    open();
    openPart("setup");
    const order: Section[] = ["setup", "owned", "cash", "bank", "gold", "prices"];
    for (const [index, section] of order.entries()) {
      expect(openParts()).toEqual(ids([section]));
      // Only the Continue of the open part can be reached.
      click("Continue");
      expect(isOpen(section)).toBe(false);
      const header = partHeader(section)!;
      expect(header.closest("[data-fold]")!.getAttribute("data-done")).toBe("true");
      expect(header.textContent).toContain("Edit");
      const next = order[index + 1];
      if (next) {
        expect(isOpen(next)).toBe(true);
        expect(document.activeElement).toBe(partHeader(next));
      }
    }
    // After the last part, Calculate is next.
    expect(openParts()).toEqual([]);
    expect(document.activeElement).toBe(document.getElementById("calculate-button"));
  });

  it("shows what a folded part holds on its one line", () => {
    draftStore.update(() => confirmPrices(exampleDraft({ owned: { cash: true, gold: true } })));
    open();
    expect(partHeader("cash")!.textContent).toContain("Rs 50,000");
    expect(partHeader("gold")!.textContent).toContain("10 tola");
    expect(partHeader("owned")!.textContent).toContain("2 ticked");
  });

  it("opens a part named in the address, as Continue on Home does", () => {
    draftStore.update(() => exampleDraft({ owned: { cash: true, gold: true } }));
    open(`/calculate#${sectionId("gold")}`);
    expect(openParts()).toEqual(ids(["gold"]));
  });
});

describe("the live panel and the result", () => {
  /** The zakat the result works out, with the same engine. */
  const resultZakat = (draft: Draft) => {
    const converted = toEngineInput(draft);
    if (!converted.ok) throw new Error("The draft must convert");
    const result = calculateZakat(converted.input);
    if (!result.ok) throw new Error("The engine must accept it");
    return result.report;
  };

  const drafts: [string, () => Draft][] = [
    [
      "cash, bank and gold",
      () => confirmPrices(exampleDraft({ owned: { cash: true, bank: true, gold: true } })),
    ],
    [
      "with a debt due this year",
      () =>
        confirmPrices(
          exampleDraft({
            owned: { cash: true, bank: true, gold: true, debts: true },
            dueDebts: [{ id: 50, name: "Shop", amount: "20,000" }],
            nextId: 51,
          }),
        ),
    ],
    [
      "gold alone",
      () => confirmPrices(exampleDraft({ owned: { gold: true }, cash: "", bankAccounts: [] })),
    ],
  ];

  it.each(drafts)("give the same figures for %s", (_name, make) => {
    const draft = make();
    const live = liveReport(draft)!;
    const result = resultZakat(draft);
    expect(live.status).toBe(result.status);
    expect(live.zakatPaisas).toBe(result.zakatPaisas);
    expect(live.netWealthPaisas).toBe(result.netWealthPaisas);
    expect(live.totalCountedPaisas).toBe(result.totalCountedPaisas);
    expect(live.totalDebtsSubtractedPaisas).toBe(result.totalDebtsSubtractedPaisas);
  });

  it("show the same zakat on the page as on the result", () => {
    const draft = confirmPrices(exampleDraft({ owned: { cash: true, bank: true, gold: true } }));
    draftStore.update(() => draft);
    const expected = formatRupees(roundUpToRupee(resultZakat(draft).zakatPaisas!));

    open();
    const panel = screen.getByRole("complementary", { name: "Summary" });
    const soFar = within(panel).getByRole("region", { name: "Zakat so far" });
    expect(within(soFar).getByText(expected)).toBeDefined();

    click("Calculate");
    expect(router.path).toBe("/result");
    expect(within(screen.getByRole("region", { name: "Result" })).getAllByText(expected).length).toBeGreaterThan(0);
  });
});
