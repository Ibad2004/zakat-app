// Before a full Hijri year has passed since the nisab was first owned, zakat is
// not due yet (section 1 and Rule 2.1). The headline says so with the first
// zakat date, and any amount is shown lower down as the amount if the zakat date
// were today. Today is fixed at 4 December 2026, which is 24 Jumada II 1448 in
// the Umm al-Qura calendar.
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { syncDates } from "@/lib/draft/calendar";
import type { Draft } from "@/lib/draft/draft";
import { formatRupees, roundUpToRupee } from "@/lib/draft/format";
import { liveEstimate } from "@/lib/draft/live";
import { draftStore } from "@/lib/draft/store";
import { confirmPrices, exampleDraft } from "@/lib/draft/test-helpers";
import { toEngineInput } from "@/lib/draft/toEngineInput";
import { appStorage } from "@/lib/storage/appStorage";
import { calculateZakat } from "@/lib/zakat/calculate";
import { debts, makeInput, rupees } from "@/lib/zakat/test-helpers";
import type { ZakatInput, ZakatReport } from "@/lib/zakat/types";
import { mockSystemTheme } from "@/lib/theme/test-helpers";
import { RULE_QUOTES } from "./flow-copy";
import { PrintLinksProvider } from "./PrintLinks";
import { ResultReport } from "./ResultReport";
import { ResultScreen } from "./ResultScreen";
import { CalculateScreen } from "./CalculateScreen";
import { ZakatSoFar } from "./ZakatSoFar";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 4, 10, 0));
  mockSystemTheme(false);
  window.localStorage.clear();
  appStorage.reload();
  draftStore.reset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** A first-owned day, with the zakat date worked out from it as the date step does. */
const firstOwned = (day: string, month: string, year: string, changes: Partial<Draft> = {}) =>
  confirmPrices(
    syncDates(
      exampleDraft({ dateChoice: "first-owned", firstOwnedDate: { day, month, year }, ...changes }),
      "2026-12-04",
    ),
  );

/** First owned on 1 Dhu al-Hijjah 1447: the first zakat date is 1 Dhu al-Hijjah 1448, 7 May 2027. */
const notYet = (changes: Partial<Draft> = {}) => firstOwned("1", "12", "1447", changes);
/** First owned on 24 Jumada II 1447: the year completes today. */
const completesToday = () => firstOwned("24", "6", "1447");
/** First owned on 25 Jumada II 1447: the year completes tomorrow. */
const completesTomorrow = () => firstOwned("25", "6", "1447");
/** The zakat date is given directly, as before. */
const knownDate = () => exampleDraft();

function reportFor(draft: Draft): ZakatReport {
  const converted = toEngineInput(draft);
  if (!converted.ok) throw new Error(JSON.stringify(converted.problems));
  return engineReport(converted.input);
}

function engineReport(input: Partial<ZakatInput>): ZakatReport {
  const result = calculateZakat(makeInput(input));
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.report;
}

const show = (draft: Draft, report = reportFor(draft)) =>
  render(
    <PrintLinksProvider siteAddress="https://zakat.example" sources={{}}>
      <ResultReport report={report} draft={draft} />
    </PrintLinksProvider>,
  );

const panel = () => screen.getByRole("region", { name: "Result" });
const panelHeading = () => within(panel()).getByRole("heading", { level: 2 }).textContent;
const section = (name: string) => screen.getByRole("heading", { name }).closest("section")!;
const page = () => document.body.textContent!;
const NO_ZAKAT_DUE = /no zakat (is )?due/i;

const FIRST_DUE = /Your first zakat falls due on 1 Dhu.+1448 AH \(7 May 2027\)\./;

describe("the result before a full Hijri year has passed", () => {
  it("leads with 'Zakat is not due yet' and the first zakat date in both calendars", () => {
    show(notYet());
    expect(panelHeading()).toBe("Zakat is not due yet");
    expect(panel().textContent).toMatch(
      /A full Hijri year has not passed since you first owned the nisab\./,
    );
    expect(panel().textContent).toMatch(FIRST_DUE);
    expect(screen.queryByRole("heading", { name: "Zakat due" })).toBeNull();
    expect(page()).not.toMatch(NO_ZAKAT_DUE);
  });

  it("shows the amount lower down, labelled as the amount if the zakat date were today", () => {
    const report = reportFor(notYet());
    expect(report.status).toBe("due");
    show(notYet(), report);
    const exact = report.zakatPaisas!;

    // No large figure: the amount is not the headline.
    expect(panel().querySelector("[class*=figure]")).toBeNull();
    const ifToday = within(panel()).getByText(/^Amount if your zakat date were today:/);
    expect(ifToday.textContent).toBe(
      `Amount if your zakat date were today: ${formatRupees(roundUpToRupee(exact))}`,
    );
    expect(ifToday.closest("[class*=ifToday]")).not.toBeNull();
    // It comes after the headline and the explanation.
    const text = panel().textContent!;
    expect(text.indexOf("Zakat is not due yet")).toBeLessThan(text.indexOf("Amount if"));
    expect(text.indexOf("Your first zakat falls due")).toBeLessThan(text.indexOf("Amount if"));
  });

  it("never calls the amount an amount to pay in 'How it adds up'", () => {
    const report = reportFor(notYet());
    show(notYet(), report);
    const steps = section("How it adds up").textContent!;
    expect(steps).not.toContain("To pay");
    expect(steps).toContain(`Amount if your zakat date were today: ${formatRupees(report.zakatPaisas!)}`);
    expect(steps).toContain(
      `Rounded up to the next whole rupee: ${formatRupees(roundUpToRupee(report.zakatPaisas!))}.`,
    );
  });

  it("keeps the date step's notice, quoting section 1, in the zakat date section", () => {
    show(notYet());
    const text = section("Zakat date").textContent!;
    expect(text).toContain("Zakat is not due yet.");
    expect(text).toContain(`Section 1: “${RULE_QUOTES.fullYear}”`);
  });

  it("never says no zakat is due when the wealth is below the nisab", () => {
    const draft = notYet();
    const below = engineReport({ cashPaisas: rupees(100) });
    expect(below.status).toBe("not-due");
    show(draft, below);
    expect(panelHeading()).toBe("Zakat is not due yet");
    expect(panel().textContent).toContain("Your net wealth is below the nisab.");
    expect(panel().textContent).toContain("Amount if your zakat date were today: Rs 0");
    expect(page()).not.toMatch(NO_ZAKAT_DUE);
  });

  it("is the same in the printed copy", () => {
    const report = reportFor(notYet());
    show(notYet(), report);
    act(() => void window.dispatchEvent(new Event("beforeprint")));
    expect(panelHeading()).toBe("Zakat is not due yet");
    expect(panel().textContent).toMatch(FIRST_DUE);
    expect(panel().querySelector("[class*=figure]")).toBeNull();
    expect(panel().textContent).toContain("Amount if your zakat date were today:");
    act(() => void window.dispatchEvent(new Event("afterprint")));
  });
});

describe("the day the year completes", () => {
  it("counts the first anniversary itself as due", () => {
    const report = reportFor(completesToday());
    show(completesToday(), report);
    expect(panelHeading()).toBe("Zakat due");
    expect(panel().querySelector("[class*=figure]")!.textContent).toBe(
      formatRupees(roundUpToRupee(report.zakatPaisas!)),
    );
    expect(page()).not.toContain("not due yet");
  });

  it("counts the day before as not due yet", () => {
    show(completesTomorrow());
    expect(panelHeading()).toBe("Zakat is not due yet");
    expect(panel().textContent).toMatch(/Your first zakat falls due on 25 Jumada II 1448 AH \(5 December 2026\)\./);
  });
});

describe("when zakat is due", () => {
  it("shows the result exactly as before", () => {
    const report = reportFor(knownDate());
    show(knownDate(), report);
    expect(panelHeading()).toBe("Zakat due");
    expect(panel().querySelector("[class*=figure]")!.textContent).toBe(
      formatRupees(roundUpToRupee(report.zakatPaisas!)),
    );
    expect(panel().textContent).toContain(`Exact amount: ${formatRupees(report.zakatPaisas!)}`);
    expect(section("How it adds up").textContent).toContain("To pay, rounded up to the next whole rupee");
    expect(page()).not.toContain("not due yet");
    expect(page()).not.toContain("Amount if");
  });
});

describe("undecided results before a full year has passed", () => {
  const undetermined = () =>
    engineReport({
      gold: [
        { karat: 24, grams: 50, use: "stored" },
        { karat: 18, grams: 50, use: "stored" },
      ],
      debts: debts({ shortTerm: [{ amountPaisas: rupees(100_000) }] }),
    });

  it("an undetermined case never says no zakat is due and gives no amount", () => {
    const draft = notYet();
    const report = undetermined();
    expect(report.status).toBe("undetermined");
    show(draft, report);
    expect(panelHeading()).toBe("Zakat is not due yet");
    expect(panel().textContent).toContain("Not decided. Ask a scholar");
    expect(panel().textContent).toContain("The rules do not settle your case, so no amount is given.");
    expect(panel().textContent).not.toContain("Rs ");
    expect(page()).not.toMatch(NO_ZAKAT_DUE);
  });

  it("a restarted year keeps its own headline, never says no zakat is due and gives no amount", () => {
    const draft = notYet({ wealthFellToZero: true, newStartDate: { day: "1", month: "1", year: "1448" } });
    const report = engineReport({ cashPaisas: rupees(900_000), wealthFellToZeroSinceYearStart: true });
    expect(report.status).toBe("year-restarted");
    show(draft, report);
    expect(panelHeading()).toBe("Your zakat year restarts");
    expect(panel().textContent).not.toContain("Rs ");
    expect(page()).not.toMatch(NO_ZAKAT_DUE);
  });
});

describe("the Zakat so far bar", () => {
  const bar = () => screen.getByRole("region", { name: "Zakat so far" }).textContent!;
  const showBar = (draft: Draft) => {
    draftStore.update(() => draft);
    return render(<ZakatSoFar />);
  };
  const dueEstimate = (draft: Draft) => {
    const estimate = liveEstimate(draft);
    if (estimate.kind !== "due") throw new Error(`Expected due, got ${estimate.kind}`);
    return estimate;
  };

  it("says not due yet, and gives the amount only as the amount if calculated today", () => {
    const estimate = dueEstimate(notYet());
    showBar(notYet());
    expect(bar()).toContain("Not due yet");
    expect(bar()).toContain(`Amount if calculated today: ${formatRupees(estimate.paisas)}`);
    expect(bar()).toContain(`Exact amount: ${formatRupees(estimate.exactPaisas)}`);
    const figure = screen.getByText("Not due yet");
    expect(figure.className).toMatch(/barFigure/);
    expect(screen.queryByText(formatRupees(estimate.paisas))).toBeNull();
  });

  it("never says no zakat is due below the nisab before the year completes", () => {
    const draft = notYet({ cash: "100", bankAccounts: [], goldItems: [] });
    expect(liveEstimate(draft).kind).toBe("below-nisab");
    showBar(draft);
    expect(bar()).toContain("Not due yet");
    expect(bar()).toContain("Amount if calculated today: Rs 0");
    expect(bar()).not.toMatch(NO_ZAKAT_DUE);
  });

  it("counts the first anniversary as due and the day before as not due yet", () => {
    const estimate = dueEstimate(completesToday());
    showBar(completesToday());
    expect(bar()).not.toContain("Not due yet");
    expect(screen.getByText(formatRupees(estimate.paisas)).closest("p")!.className).toMatch(/barFigure/);
    cleanup();

    showBar(completesTomorrow());
    expect(bar()).toContain("Not due yet");
    expect(bar()).toContain("Amount if calculated today:");
  });

  it("is unchanged when zakat is due", () => {
    const estimate = dueEstimate(knownDate());
    showBar(knownDate());
    expect(screen.getByText(formatRupees(estimate.paisas)).closest("p")!.className).toMatch(/barFigure/);
    expect(bar()).not.toContain("Not due yet");
    expect(bar()).not.toContain("Amount if");
  });
});

describe("Home's last result", () => {
  const lastResultCard = () =>
    screen.getByRole("heading", { name: "Last result" }).parentElement!.textContent!;
  /** Opens the result for this draft, which saves it, then Home. */
  const calculateThenHome = (draft: Draft) => {
    draftStore.update(() => draft);
    render(<ResultScreen />);
    cleanup();
    render(<Home />);
    return lastResultCard();
  };

  it("says not due yet with the first zakat date, never the amount alone", () => {
    const report = reportFor(notYet());
    const card = calculateThenHome(notYet());
    expect(appStorage.get().lastResult?.notYetDue).toEqual({ firstDue: "2027-05-07" });
    expect(card).toContain("Zakat is not due yet.");
    expect(card).toMatch(FIRST_DUE);
    expect(card).toContain(
      `Amount if your zakat date had been 4 December 2026: ${formatRupees(roundUpToRupee(report.zakatPaisas!))}`,
    );
    expect(card).not.toContain("Zakat due:");
    expect(card).not.toMatch(NO_ZAKAT_DUE);
  });

  it("never says no zakat is due for a result below the nisab before the year completes", () => {
    appStorage.update({
      draft: null,
      lastResult: {
        calculatedOn: "2026-12-04",
        status: "not-due",
        zakatPaisas: 0,
        priceDate: "2026-12-04",
        zakatDate: { year: 1448, month: 12, day: 1 },
        inputFingerprint: "00000000",
        notYetDue: { firstDue: "2027-05-07" },
      },
    });
    render(<Home />);
    // Home's general explanation of the rules is not about this result.
    const card = lastResultCard();
    expect(card).toContain("Zakat is not due yet.");
    expect(card).toContain("Amount if your zakat date had been 4 December 2026: Rs 0");
    expect(card).not.toMatch(NO_ZAKAT_DUE);
  });

  it("no longer says not due yet once the first zakat date has come, and asks to calculate again", () => {
    appStorage.update({
      draft: null,
      lastResult: {
        calculatedOn: "2026-11-01",
        status: "due",
        zakatPaisas: 10_000,
        priceDate: "2026-11-01",
        zakatDate: { year: 1448, month: 6, day: 24 },
        inputFingerprint: "00000000",
        notYetDue: { firstDue: "2026-12-04" },
      },
    });
    render(<Home />);
    const card = lastResultCard();
    expect(card).not.toContain("not due yet");
    expect(card).toContain("This result was calculated before your first zakat date.");
    expect(card).toContain("Calculate on your zakat date and pay soon after.");
    expect(card).toContain("Amount if your zakat date had been 1 November 2026: Rs 100");
    expect(card).not.toContain("Zakat due:");
  });

  it("counts the first anniversary as due and the day before as not due yet", () => {
    expect(calculateThenHome(completesToday())).toContain("Zakat due: Rs");
    expect(appStorage.get().lastResult?.notYetDue).toBeUndefined();
    cleanup();
    expect(calculateThenHome(completesTomorrow())).toContain("Zakat is not due yet.");
  });

  it("is unchanged when zakat is due", () => {
    const report = reportFor(knownDate());
    const card = calculateThenHome(knownDate());
    expect(card).toContain(`Zakat due: ${formatRupees(roundUpToRupee(report.zakatPaisas!))}`);
    expect(card).not.toContain("Amount if");
    expect(card).not.toContain("not due yet");
  });

  it("keeps the saved not-yet-due result after the app is opened again", () => {
    calculateThenHome(notYet());
    appStorage.reload();
    expect(appStorage.get().lastResult?.notYetDue).toEqual({ firstDue: "2027-05-07" });
  });
});

describe("the zakat date part of the Calculate page, which Review used to repeat", () => {
  const showReview = (draft: Draft) => {
    draftStore.update(() => draft);
    render(<CalculateScreen />);
    // The date is the first part of the page, titled "Your date".
    return screen.getByRole("region", { name: "Your date" }).textContent!;
  };

  it("says zakat is not due yet, with the first due date and section 1", () => {
    const text = showReview(notYet());
    expect(text).toContain("Zakat is not due yet.");
    expect(text).toMatch(FIRST_DUE);
    expect(text).toContain(`Section 1: “${RULE_QUOTES.fullYear}”`);
    expect(page()).not.toMatch(NO_ZAKAT_DUE);
    expect(page()).not.toContain("Zakat due");
  });

  it("counts the first anniversary as due and the day before as not due yet", () => {
    expect(showReview(completesToday())).not.toContain("not due yet");
    cleanup();
    expect(showReview(completesTomorrow())).toContain("Zakat is not due yet.");
  });

  it("is unchanged when the zakat date is given", () => {
    expect(showReview(knownDate())).not.toContain("not due yet");
  });
});
