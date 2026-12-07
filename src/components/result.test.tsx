import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { debts, makeInput, rupees } from "@/lib/zakat/test-helpers";
import { calculateZakat } from "@/lib/zakat/calculate";
import type { ZakatInput, ZakatReport } from "@/lib/zakat/types";
import { formatRupees, roundUpToRupee } from "@/lib/draft/format";
import { draftStore } from "@/lib/draft/store";
import { exampleDraft } from "@/lib/draft/test-helpers";
import { toEngineInput } from "@/lib/draft/toEngineInput";
import { appStorage } from "@/lib/storage/appStorage";
import { BankDeductionBlock } from "./BankDeductionBlock";
import { SCHOLAR_QUESTION } from "./ResultPanel";
import { ResultReport } from "./ResultReport";
import { ResultScreen } from "./ResultScreen";
import { RuleLink, SECTION_ANCHORS } from "./RuleLink";
import { readRulesDocument } from "./rules-document";
import { RulesPage } from "./RulesDocument";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

beforeEach(() => {
  window.localStorage.clear();
  appStorage.reload();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Reports made by the engine from inputs written out in full. */
function engineReport(changes: Partial<ZakatInput>): ZakatReport {
  const result = calculateZakat(makeInput(changes));
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.report;
}

const exampleReport = () => {
  const converted = toEngineInput(exampleDraft());
  if (!converted.ok) throw new Error("The example must convert");
  return engineReport(converted.input);
};

const undetermined = () =>
  engineReport({
    gold: [
      { karat: 24, grams: 50, use: "stored" },
      { karat: 18, grams: 50, use: "stored" },
    ],
    debts: debts({ shortTerm: [{ amountPaisas: rupees(100_000) }] }),
    bankDeductionPaisas: rupees(1_000),
  });

const restarted = () =>
  engineReport({ cashPaisas: rupees(900_000), wealthFellToZeroSinceYearStart: true });

const show = (report: ZakatReport, draft = exampleDraft()) =>
  render(<ResultReport report={report} draft={draft} />);

const panel = () => screen.getByRole("region", { name: "Result" });
const headings = (level: number) =>
  screen.getAllByRole("heading", { level }).map((h) => h.textContent);
const section = (name: string) => screen.getByRole("heading", { name }).closest("section")!;
const page = () => document.body.textContent!;

describe("rounding the amount to pay", () => {
  it.each([
    [0, 0],
    [100, 100],
    [10_500_000, 10_500_000],
    [10_500_001, 10_500_100],
    [10_500_099, 10_500_100],
    [1, 100],
    [99, 100],
    [101, 200],
  ])("rounds %i paisas up to %i", (exact, rounded) => {
    expect(roundUpToRupee(exact)).toBe(rounded);
  });

  it.each([
    // Net wealth is 40 times the zakat.
    ["an exact rupee", rupees(400_000), "Rs 10,000", "Rs 10,000"],
    ["one paisa over", rupees(400_000) + 40, "Rs 10,001", "Rs 10,000.01"],
  ])("shows %s with the exact amount below", (_, cashPaisas, large, exact) => {
    show(engineReport({ cashPaisas }));
    expect(panel().querySelector("[class*=figure]")?.textContent).toBe(large);
    expect(panel().textContent).toContain(`Exact amount: ${exact}`);
  });
});

describe("due", () => {
  it("leads with the amount, the explanation, the nisab and the disclaimer", () => {
    show(exampleReport());
    expect(headings(1)).toEqual(["Zakat result"]);
    expect(panel().textContent).toContain("Zakat due");
    expect(panel().textContent).toContain("Rs 1,05,001");
    expect(panel().textContent).toContain("Exact amount: Rs 1,05,000.01");
    expect(panel().textContent).toContain("2.5% of your whole net wealth");
    expect(panel().textContent).toContain("Silver nisab (Rule 1.1)");
    expect(page()).toContain(
      "Calculated by the Hanafi fiqh. For your own situation, confirm with a scholar.",
    );
  });

  it("keeps the order and does not skip heading levels", () => {
    show(exampleReport());
    // The result and how it was reached first; then the side: the date, the
    // prices, what is not counted and the scholar note.
    expect(headings(2)).toEqual([
      "Zakat due",
      "How we got this",
      "What you own",
      "Debts subtracted",
      "How it adds up",
      "Notes",
      "Open points for the scholar",
      "Zakat date",
      "Prices used",
      "Not counted",
      "Scholar review",
    ]);
    const side = screen.getByRole("complementary", { name: "About this result" });
    expect(within(side).getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Zakat date",
      "Prices used",
      "Not counted",
      "Scholar review",
    ]);
    expect(headings(3)).toEqual(["Net wealth", "Nisab", "The 2.5% calculation"]);
  });

  it("matches the report line for line", () => {
    const report = engineReport({
      cashPaisas: rupees(500_000),
      bankBalances: [{ label: "Savings", amountPaisas: 12_345 }],
      silverGrams: 100,
      moneyOwedToThem: [{ amountPaisas: 700, expectation: "doubtful" }],
      otherItems: [{ kind: "car" }],
      debts: debts({
        shortTerm: [{ label: "Bill", amountPaisas: 5_000 }],
        deferredMahrPaisas: 900,
      }),
    });
    show(report);

    const check = (name: string, expected: { label: string; amount: string; texts: string[] }[]) => {
      const items = within(section(name)).getAllByRole("listitem");
      expect(items).toHaveLength(expected.length);
      items.forEach((item, i) => {
        const [label, amount] = Array.from(item.firstElementChild!.children);
        expect(label.textContent).toBe(expected[i].label);
        expect(amount.textContent).toBe(expected[i].amount);
        for (const text of expected[i].texts) expect(item.textContent).toContain(text);
      });
    };
    const rule = (id: string) => (id.includes(".") ? `Rule ${id}` : `Section ${id}`);

    check(
      "What you own",
      report.counted.map((l) => ({
        label: l.label,
        amount: formatRupees(l.amountPaisas),
        texts: [l.valuation, rule(l.ruleId)],
      })),
    );
    check(
      "Not counted",
      report.notCounted.map((l) => ({
        label: l.label,
        amount: l.amountPaisas === null ? "No value given" : formatRupees(l.amountPaisas),
        texts: [l.reason, rule(l.ruleId)],
      })),
    );
    check(
      "Debts subtracted",
      report.debts.map((l) => ({
        label: l.label,
        amount: formatRupees(l.subtractedPaisas),
        texts: [`Owed: ${formatRupees(l.owedPaisas)}`, l.reason, rule(l.ruleId)],
      })),
    );

    const sums = section("How it adds up").textContent!;
    for (const amount of [
      report.totalCountedPaisas,
      report.totalDebtsSubtractedPaisas,
      report.netWealthPaisas,
      report.nisab.valuePaisas!,
      report.zakatPaisas!,
    ]) {
      expect(sums).toContain(formatRupees(amount));
    }
    expect(sums).toContain(report.nisab.reason);

    for (const note of report.notes) expect(section("Notes").textContent).toContain(note.message);
    const points = section("Open points for the scholar").textContent!;
    for (const point of report.openPoints) {
      expect(points).toContain(point.question);
      expect(points).toContain(point.applied);
    }
  });

  it("shows the calculation step by step", () => {
    show(exampleReport());
    const steps = within(section("How it adds up"))
      .getAllByRole("listitem")
      .map((item) => item.textContent);
    expect(steps).toEqual([
      "Net wealth: Rs 42,00,000.17.",
      "It is at or above the nisab of Rs 2,36,248.49.",
      "2.5% is one fortieth: Rs 42,00,000.17 ÷ 40.",
      "Zakat: Rs 1,05,000.01, rounded up to the next paisa.",
      "To pay, rounded up to the next whole rupee: Rs 1,05,001.",
    ]);
  });

  it("shows the prices as typed and as used, with their date and type", () => {
    show(exampleReport());
    const prices = section("Prices used");
    expect(prices.textContent).toContain("Market rate, typed by you, dated 30 November 2026.");
    expect(within(prices).getByRole("row", { name: /22K gold/ }).textContent).toBe(
      "22K goldRs 4,00,000 per tolaRs 34,293.55",
    );
    expect(prices.textContent).not.toContain("24K");
  });

  it("shows the zakat date in Hijri and Gregorian", () => {
    show(exampleReport());
    const date = section("Zakat date").textContent;
    expect(date).toContain("Hijri: 20 Jumada II 1448 AH");
    expect(date).toContain("Gregorian: 30 November 2026");
  });

  it("has no bank block without a deduction", () => {
    show(exampleReport());
    expect(page()).not.toContain("Your bank cut");
  });

  it("saves as PDF with the browser's print", () => {
    const print = vi.fn();
    window.print = print;
    show(exampleReport());
    fireEvent.click(screen.getByRole("button", { name: "Save as PDF" }));
    expect(print).toHaveBeenCalled();
  });
});

describe("not due", () => {
  it("uses the spec's words and calculates no 2.5%", () => {
    show(engineReport({ cashPaisas: rupees(1_000) }));
    expect(panel().textContent).toContain(
      "No zakat due. Your net wealth is below the nisab.",
    );
    expect(panel().textContent).not.toContain("Rs ");
    expect(section("How it adds up").textContent).toContain("So 2.5% is not calculated.");
  });
});

describe.each([
  ["undetermined", undetermined, "Not decided. Ask a scholar"],
  ["year-restarted", restarted, "Your zakat year restarts"],
] as const)("%s", (status, make, headline) => {
  it("is never shown as no zakat due, or with a zakat amount", () => {
    const report = make();
    expect(report.status).toBe(status);
    show(report);

    expect(headings(2)[0]).toBe(headline);
    expect(page()).not.toMatch(/no zakat due/i);
    expect(panel().textContent).not.toContain("Rs ");
    expect(page()).not.toContain("Exact amount");
    expect(page()).not.toContain("To pay, rounded up");
    expect(section("How it adds up").textContent).toContain("No amount is calculated");
    expect(panel().textContent).toContain(report.explanation.message);
  });

  it("still shows every counted line", () => {
    const report = make();
    show(report);
    expect(within(section("What you own")).getAllByRole("listitem")).toHaveLength(
      report.counted.length,
    );
  });
});

describe("what the two undecided results ask for", () => {
  it("names the question for the scholar", () => {
    show(undetermined());
    expect(panel().textContent).toContain(`Question for your scholar: ${SCHOLAR_QUESTION}`);
    expect(section("How it adds up").textContent).toContain("Value in rupees: not given");
  });

  it("shows the new start date and a link to change it", () => {
    show(
      restarted(),
      exampleDraft({
        wealthFellToZero: true,
        newStartDate: { day: "1", month: "1", year: "1448" },
      }),
    );
    expect(panel().textContent).toContain("New start date you entered: 1 Muharram 1448 AH");
    expect(
      screen.getByRole("link", { name: "Change the new start date" }).getAttribute("href"),
    ).toBe("/calculate#your-zakat-date");
  });

  it("asks for the new start date when there is none", () => {
    show(restarted(), exampleDraft({ wealthFellToZero: true }));
    expect(screen.getByRole("link", { name: "Enter the new start date" })).toBeDefined();
  });
});

describe("the bank deduction block", () => {
  const fake = (remaining: number | null, deducted = rupees(12_000)) => ({
    ruleId: "6" as const,
    deductedPaisas: deducted,
    ifCounted: {
      treatedAsPaidPaisas: deducted,
      remainingPaisas: remaining,
      excessPaisas: remaining === null ? null : 0,
    },
    ifNotCounted: {
      treatedAsPaidPaisas: 0,
      remainingPaisas: remaining === null ? null : remaining + deducted,
      excessPaisas: remaining === null ? null : 0,
    },
    note: "engine note",
  });
  const scenario = (name: string) => screen.getByRole("heading", { name }).parentElement!;

  it("shows both results with the spec's title and note", () => {
    render(<BankDeductionBlock result={fake(1_300_001)} />);
    expect(headings(2)).toEqual(["Your bank cut Rs 12,000 on 1st Ramadan"]);
    expect(page()).toContain("Scholars differ on this. Ask your scholar which applies to you.");

    const counted = scenario("If the bank deduction counts").textContent;
    expect(counted).toContain("Counted as paidRs 12,000");
    expect(counted).toContain("Rs 13,001Exact: Rs 13,000.01");
    const not = scenario("If it does not").textContent;
    expect(not).toContain("Counted as paidRs 0");
    expect(not).toContain("Rs 25,001Exact: Rs 25,000.01");
  });

  it("shows what was deducted above the zakat amount", () => {
    const result = fake(0);
    result.ifCounted.excessPaisas = rupees(500);
    render(<BankDeductionBlock result={result} />);
    expect(scenario("If the bank deduction counts").textContent).toContain(
      "Deducted above the zakat amountRs 500",
    );
  });

  it("gives no remainder when there is no zakat amount", () => {
    render(<BankDeductionBlock result={fake(null)} />);
    expect(screen.getAllByText("No amount can be given")).toHaveLength(2);
  });

  it("shows nothing when nothing was deducted", () => {
    const { container } = render(<BankDeductionBlock result={fake(5, 0)} />);
    expect(container.textContent).toBe("");
  });

  it("appears in the report when the input has a deduction", () => {
    show(engineReport({ cashPaisas: rupees(1_000_000), bankDeductionPaisas: rupees(10_000) }));
    expect(headings(2)).toContain("Your bank cut Rs 10,000 on 1st Ramadan");
  });
});

describe("the result screen", () => {
  it("calculates from the draft and keeps a summary for Home", () => {
    draftStore.update(() => exampleDraft());
    render(<ResultScreen />);
    expect(panel().textContent).toContain("Rs 1,05,001");
    expect(appStorage.get().lastResult).toMatchObject({
      status: "due",
      zakatPaisas: 10_500_001,
      priceDate: "2026-11-30",
    });
  });

  it("lists what is wrong with links, and keeps no result", () => {
    const draft = exampleDraft({ cash: "abc" });
    draftStore.update(() => draft);
    render(<ResultScreen />);

    expect(headings(1)).toEqual(["Zakat result"]);
    expect(
      screen
        .getByRole("link", { name: "Cash: Enter a number, like 2 or 2.5" })
        .getAttribute("href"),
    ).toBe("/calculate#form-cash");
    expect(screen.queryByRole("region", { name: "Result" })).toBeNull();
    expect(appStorage.get().lastResult).toBeNull();
  });
});

describe("rule links", () => {
  const doc = readFileSync("docs/zakat-rules.md", "utf8");

  it("use the headings of the rules document", () => {
    const anchors = [...doc.matchAll(/^## (\d+\. .+?)\r?$/gm)]
      .map((m) => m[1].toLowerCase().replace(/[^\w\s-]/g, "").replace(/\s/g, "-"))
      .slice(0, 9);
    expect(Object.values(SECTION_ANCHORS)).toEqual(anchors);
  });

  it("point a numbered rule at its own anchor on the rules page", () => {
    render(<RuleLink id="2.4" />);
    const link = screen.getByRole("link", { name: "Rule 2.4" });
    expect(link.getAttribute("href")).toBe("/rules#rule-2-4");
    expect(link.getAttribute("target")).toBeNull();
  });

  it("point a section number at its heading on the rules page", () => {
    render(<RuleLink id="6" />);
    expect(screen.getByRole("link", { name: "Section 6" }).getAttribute("href")).toBe(
      "/rules#6-bank-deduction-on-1st-ramadan",
    );
  });

  it("on the result all reach an anchor that exists on the rules page", () => {
    const report = engineReport({
      cashPaisas: rupees(500_000),
      bankBalances: [{ label: "Savings", amountPaisas: 12_345 }],
      silverGrams: 100,
      moneyOwedToThem: [{ amountPaisas: 700, expectation: "doubtful" }],
      plots: [{ currentMarketValuePaisas: 5_000, firmResaleIntention: false }],
      committees: [{ paidInPaisas: 100, receivedPaisas: 300, excessRepaidWithinComingYear: true }],
      providentFunds: [
        { contribution: "compulsory", received: false, amountPaisas: 900 },
      ],
      debts: debts({
        shortTerm: [{ label: "Bill", amountPaisas: 5_000 }],
        longTerm: [
          { outstandingPaisas: 90_000, instalmentPaisas: 1_000, instalmentsDueInComingYear: 12 },
        ],
        deferredMahrPaisas: 900,
      }),
      bankDeductionPaisas: 100,
    });
    show(report);

    const rules = render(
      <RulesPage source={readRulesDocument()} cz50={null} />,
    ).container;
    const hrefs = screen
      .getAllByRole("link")
      .map((a) => a.getAttribute("href")!)
      .filter((href) => href.startsWith("/rules#"));
    expect(hrefs.length).toBeGreaterThan(15);
    for (const href of hrefs) {
      const id = href.slice("/rules#".length);
      expect(rules.querySelector(`[id="${id}"]`), href).not.toBeNull();
    }
    // Rule 5.3 and rule 5.4 each have their own place, not just the section.
    expect(hrefs).toContain("/rules#rule-5-3");
    expect(hrefs).toContain("/rules#rule-5-4");
  });
});
