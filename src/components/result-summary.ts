// "How we got this" on the result, and the plain-text summary that Copy summary
// puts on the clipboard. Every figure comes from the rules engine's report; the
// only sums here turn a price per gram into a price per tola, for reading.
import { formatGrams, formatRupees, roundUpToRupee } from "@/lib/draft/format";
import type { Draft } from "@/lib/draft/draft";
import { formatGregorian, formatHijri } from "@/lib/draft/hijri";
import { parseRupees } from "@/lib/draft/parse";
import { KARATS } from "@/lib/rates/schema";
import { zakatGregorianDate } from "@/lib/draft/validate";
import { MILLIGRAMS_PER_TOLA } from "@/lib/zakat/money";
import type { CountedLine, Karat, RuleId, ZakatReport } from "@/lib/zakat/types";
import { ruleName } from "./RuleLink";
import { SPEC_COPY } from "./flow-copy";

export interface HowRow {
  id: string;
  label: string;
  /** The figure, as shown: "Rs 50,000", or "minus Rs 12,000" for debts. */
  amount: string;
  /** Short lines under the label, such as "10 tola at Rs 4,00,000 per tola". */
  details: string[];
  /** The rules behind the figure, each a link to the Rules page. */
  rules: RuleId[];
}

/** A weight in tola, to two decimal places at most, as "10" or "52.5". */
export function tola(milligrams: number): string {
  return String(Math.round((milligrams / MILLIGRAMS_PER_TOLA) * 100) / 100);
}

/**
 * The price of one tola, in paisas. A price typed per tola is shown as typed;
 * a price per gram is turned into a price per tola, rounded to the paisa.
 */
function pricePerTola(draft: Draft, typed: string, perGramPaisas: number): number {
  if (draft.prices.unit === "per-tola") {
    const parsed = parseRupees(typed);
    if (parsed.ok) return parsed.value;
  }
  return Math.round((perGramPaisas * MILLIGRAMS_PER_TOLA) / 1000);
}

const karatOf = (line: CountedLine): Karat | null => {
  const match = /(\d+)K\b/.exec(line.label);
  return match ? (Number(match[1]) as Karat) : null;
};

function countedRow(line: CountedLine, index: number, report: ZakatReport, draft: Draft): HowRow {
  const { ratesUsed } = report;
  const row: HowRow = {
    id: `counted-${index}`,
    label: line.label,
    amount: formatRupees(line.amountPaisas),
    details: [],
    rules: [line.ruleId],
  };
  const weight = line.weight?.totalMilligrams;
  if (line.category === "gold" && weight !== undefined) {
    const karat = karatOf(line);
    const perGram = karat === null ? undefined : ratesUsed.goldPerGramPaisas[karat];
    if (karat !== null && perGram !== undefined) {
      const price = pricePerTola(draft, draft.prices.gold[karat], perGram);
      row.details.push(`${tola(weight)} tola at ${formatRupees(price)} per tola`);
      // Each karat at its own price (Rule 2.6).
      row.rules.push("2.6");
    } else {
      row.details.push(`${tola(weight)} tola`);
    }
  }
  if (line.category === "silver" && weight !== undefined) {
    const price = pricePerTola(draft, draft.prices.silver, ratesUsed.silverPerGramPaisas);
    row.details.push(`${tola(weight)} tola at ${formatRupees(price)} per tola`);
    // One day's price (Rule 2.4).
    row.rules.push("2.4");
  }
  return row;
}

function nisabRow(report: ZakatReport, draft: Draft): HowRow {
  const { nisab, ratesUsed } = report;
  const metal = nisab.metal === "gold" ? "Gold" : "Silver";
  const basis = `${metal}, ${tola(nisab.milligrams)} tola (${formatGrams(nisab.milligrams)})`;
  let price: number | null = null;
  if (nisab.metal === "silver") {
    price = pricePerTola(draft, draft.prices.silver, ratesUsed.silverPerGramPaisas);
  } else {
    // A price is named only when one karat is held; otherwise the engine decides.
    const karats = KARATS.filter((karat) => ratesUsed.goldPerGramPaisas[karat] !== undefined);
    if (karats.length === 1) {
      const [karat] = karats;
      price = pricePerTola(draft, draft.prices.gold[karat], ratesUsed.goldPerGramPaisas[karat]!);
    }
  }
  return {
    id: "nisab",
    label: "Nisab",
    amount:
      nisab.valuePaisas !== null
        ? formatRupees(nisab.valuePaisas)
        : nisab.comparedBy === "weight"
          ? "Compared by weight"
          : "Not given",
    details: [price === null ? basis : `${basis} at ${formatRupees(price)} per tola`],
    rules: [nisab.ruleId],
  };
}

/**
 * The rows of "How we got this", only those that apply: each counted line, the
 * debts as a minus, the net wealth, the nisab, and the zakat at 2.5% when there
 * is an amount.
 */
export function howRows(report: ZakatReport, draft: Draft, notYetDue = false): HowRow[] {
  const rows = report.counted.map((line, index) => countedRow(line, index, report, draft));
  if (report.debts.length > 0) {
    rows.push({
      id: "debts",
      label: "Debts",
      amount: `minus ${formatRupees(report.totalDebtsSubtractedPaisas)}`,
      details: [],
      rules: ["5"],
    });
  }
  rows.push({
    id: "net",
    label: "Net wealth",
    amount: formatRupees(report.netWealthPaisas),
    details: [],
    rules: ["7"],
  });
  rows.push(nisabRow(report, draft));
  const zakatApplies =
    report.zakatPaisas !== null && (report.status === "due" || (notYetDue && report.status !== "year-restarted"));
  if (zakatApplies) {
    const exact = report.zakatPaisas!;
    rows.push({
      id: "zakat",
      label: notYetDue ? "Zakat at 2.5%, if your zakat date were today" : "Zakat at 2.5%",
      amount: formatRupees(roundUpToRupee(exact)),
      details: [
        `2.5% of ${formatRupees(report.netWealthPaisas)} is ${formatRupees(exact)}, rounded up to the next whole rupee.`,
      ],
      rules: [report.zakatRuleId],
    });
  }
  return rows;
}

/** The first line of the summary, in the same words as the top card. */
export function headline(report: ZakatReport, notYetDue: boolean): string {
  if (report.status === "year-restarted") {
    return "Your zakat: your zakat year restarts, so no amount is given.";
  }
  if (notYetDue) {
    return report.zakatPaisas === null
      ? "Your zakat: not due yet."
      : `Your zakat: not due yet. If your zakat date were today: ${formatRupees(roundUpToRupee(report.zakatPaisas))}.`;
  }
  switch (report.status) {
    case "due":
      return `Your zakat: ${formatRupees(roundUpToRupee(report.zakatPaisas!))}`;
    case "not-due":
      return `Your zakat: ${SPEC_COPY["result.notdue"]}`;
    case "undetermined":
      return "Your zakat: not decided. Ask a scholar.";
  }
}

/** The zakat date in Hijri, with the Gregorian date when the browser can give it. */
export function zakatDateText(report: ZakatReport, draft: Draft): string {
  const gregorian = zakatGregorianDate(draft);
  return `${formatHijri(report.zakatDate)}${gregorian ? ` (${formatGregorian(gregorian)})` : ""}`;
}

/**
 * The text Copy summary puts on the clipboard: the amount, the date and the
 * rows, as on the page. The person's name is left out.
 */
export function summaryText(report: ZakatReport, draft: Draft, notYetDue = false): string {
  const rows = howRows(report, draft, notYetDue).map((row) => {
    const details = row.details.length > 0 ? ` (${row.details.join("; ")})` : "";
    const rules = row.rules.map(ruleName).join(", ");
    return `- ${row.label}: ${row.amount}${details} [${rules}]`;
  });
  return [
    "Zakat summary",
    headline(report, notYetDue),
    `Zakat date: ${zakatDateText(report, draft)}`,
    "",
    "How we got this",
    ...rows,
    "",
    `Prices dated ${formatGregorian(report.ratesUsed.date)}.`,
    SPEC_COPY["result.disclaimer"],
  ].join("\n");
}
