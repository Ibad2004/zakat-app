"use client";

// The full report. Every figure comes from the rules engine's report; this
// screen only shows it, and rounds the amount to pay up to a whole rupee.
import { PriceSources } from "./PriceSources";
import Link from "next/link";
import type { ReactNode } from "react";
import { KARATS } from "@/lib/rates/schema";
import type { Draft } from "@/lib/draft/draft";
import { formatGrams, formatRupees, roundUpToRupee } from "@/lib/draft/format";
import { dateSummary, type DateSummary } from "@/lib/draft/dateSummary";
import { formatGregorian, formatHijri } from "@/lib/draft/hijri";
import { todayLocal } from "@/lib/draft/zakatYear";
import { parseRupees } from "@/lib/draft/parse";
import { silverPriceNeeded } from "@/lib/draft/partial";
import { priceDateWarning, zakatGregorianDate } from "@/lib/draft/validate";
import type { RuleId, ZakatReport } from "@/lib/zakat/types";
import { notAsked, tileLabel } from "@/lib/draft/flow";
import { sectionHref } from "@/lib/draft/steps";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { nextZakatDay, reminderText } from "@/lib/reminders/reminders";
import { BankDeductionBlock } from "./BankDeductionBlock";
import { Card } from "./Card";
import { BackLink } from "./flow-parts";
import { SPEC_COPY } from "./flow-copy";
import form from "./form.module.css";
import { DateNotices, NOT_YET_DUE } from "./DateSummaryView";
import { ReminderBanner } from "./ReminderBanner";
import { CalendarButton, ResultActions } from "./ResultActions";
import { ResultPanel } from "./ResultPanel";
import { howRows, summaryText, type HowRow } from "./result-summary";
import { REVIEW_NOTE } from "./review-note";
import { PrintedSources, ReportRuleLink as RuleLink } from "./PrintLinks";
import { rulesInReport } from "./rule-sources";
import styles from "./result.module.css";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <section className={form.stack}>
        <h2>{title}</h2>
        {children}
      </section>
    </Card>
  );
}

function Line({
  label,
  amount,
  ruleId,
  details,
}: {
  label: string;
  amount: string;
  ruleId: RuleId;
  details: string[];
}) {
  return (
    <li className={styles.line}>
      <div className={styles.lineTop}>
        <span>{label}</span>
        <span className="tabular-nums">{amount}</span>
      </div>
      {details.map((detail) => (
        <p key={detail} className={form.muted}>
          {detail}
        </p>
      ))}
      <RuleLink id={ruleId} className={styles.rule} />
    </li>
  );
}

function Total({ label, paisas }: { label: string; paisas: number }) {
  return (
    <p className={`${form.total} ${styles.lineTop} tabular-nums`}>
      <span>{label}</span>
      <span>{formatRupees(paisas)}</span>
    </p>
  );
}

function Owned({ report }: { report: ZakatReport }) {
  return (
    <Section title="What you own">
      {report.counted.length === 0 ? (
        <p>Nothing was counted.</p>
      ) : (
        <ul className={styles.lines}>
          {report.counted.map((line, index) => (
            <Line
              key={index}
              label={line.label}
              amount={formatRupees(line.amountPaisas)}
              ruleId={line.ruleId}
              details={[
                ...(line.weight ? [`Weight: ${formatGrams(line.weight.totalMilligrams)}`] : []),
                line.valuation,
              ]}
            />
          ))}
        </ul>
      )}
      <Total label="Total counted" paisas={report.totalCountedPaisas} />
    </Section>
  );
}

/** Section 4 of the rules: what a person uses themselves is not counted. */
const PERSONAL_USE = [
  {
    label: "The house you live in, your car, clothes, furniture, utensils, household appliances",
    reason: "Not counted: personal-use items",
  },
  {
    label: "Phone, laptop, TV and similar personal equipment",
    reason: "Not counted, however expensive",
  },
] as const;

function NotCountedLines({ report }: { report: ZakatReport }) {
  return (
    <Section title="Not counted">
      {report.notCounted.length === 0 ? (
        <p>Nothing you entered was left out.</p>
      ) : (
        <ul className={styles.lines}>
          {report.notCounted.map((line, index) => (
            <Line
              key={index}
              label={line.label}
              amount={
                line.amountPaisas === null ? "No value given" : formatRupees(line.amountPaisas)
              }
              ruleId={line.ruleId}
              details={[line.reason]}
            />
          ))}
        </ul>
      )}
      <p>
        <strong>Things you use yourself.</strong> A reminder: these are not counted, so they add
        nothing.
      </p>
      <dl className={`${form.rows} tabular-nums`}>
        {PERSONAL_USE.map((item) => (
          <div key={item.label} className={form.row}>
            <dt>
              {item.label}
              <small>{item.reason}</small>
            </dt>
            <dd>
              {formatRupees(0)} <RuleLink id="4" className={styles.rule} />
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

function DebtLines({ report }: { report: ZakatReport }) {
  return (
    <Section title="Debts subtracted">
      {report.debts.length === 0 ? (
        <p>No debts were subtracted.</p>
      ) : (
        <ul className={styles.lines}>
          {report.debts.map((debt, index) => (
            <Line
              key={index}
              label={debt.label}
              amount={formatRupees(debt.subtractedPaisas)}
              ruleId={debt.ruleId}
              details={[`Owed: ${formatRupees(debt.owedPaisas)}`, debt.reason]}
            />
          ))}
        </ul>
      )}
      <Total label="Total debts subtracted" paisas={report.totalDebtsSubtractedPaisas} />
    </Section>
  );
}

function goldMilligrams(report: ZakatReport): number {
  return report.counted.reduce(
    (total, line) =>
      total + (line.category === "gold" ? (line.weight?.totalMilligrams ?? 0) : 0),
    0,
  );
}

/**
 * The last part of the calculation, in words, for each status. Before a full
 * Hijri year has passed the amount is only what it would be if the zakat date
 * were today, so it is never called an amount to pay.
 */
export function calculationSteps(report: ZakatReport, notYetDue = false): string[] {
  const net = formatRupees(report.netWealthPaisas);
  if (report.status === "undetermined") {
    return ["No amount is calculated, because the rules do not say whether the nisab is reached."];
  }
  if (report.status === "year-restarted") {
    return ["No amount is calculated, because the zakat year restarts."];
  }
  if (report.status === "not-due") {
    return [
      `Net wealth: ${net}.`,
      report.netWealthPaisas <= 0
        ? "It is zero or less, so there is nothing to compare with the nisab."
        : report.nisab.comparedBy === "weight"
          ? `Your gold weighs ${formatGrams(goldMilligrams(report))}, which is below ${formatGrams(report.nisab.milligrams)}.`
          : `It is below the nisab of ${formatRupees(report.nisab.valuePaisas!)}.`,
      "So 2.5% is not calculated.",
    ];
  }

  const exact = report.zakatPaisas!;
  return [
    `Net wealth: ${net}.`,
    report.nisab.comparedBy === "weight"
      ? `Your gold weighs ${formatGrams(goldMilligrams(report))}, which is at or above ${formatGrams(report.nisab.milligrams)}.`
      : report.nisab.valuePaisas === null
        ? "It is at or above the nisab at every price of the karats you hold."
        : `It is at or above the nisab of ${formatRupees(report.nisab.valuePaisas)}.`,
    `2.5% is one fortieth: ${net} ÷ 40.`,
    `${notYetDue ? NOT_YET_DUE.ifToday : "Zakat"}: ${formatRupees(exact)}${report.netWealthPaisas % 40 === 0 ? "" : ", rounded up to the next paisa"}.`,
    notYetDue
      ? `Rounded up to the next whole rupee: ${formatRupees(roundUpToRupee(exact))}.`
      : `To pay, rounded up to the next whole rupee: ${formatRupees(roundUpToRupee(exact))}.`,
  ];
}

function AddsUp({ report, notYetDue }: { report: ZakatReport; notYetDue: boolean }) {
  const { nisab } = report;
  return (
    <Section title="How it adds up">
      <h3>Net wealth</h3>
      <dl className={`${form.rows} tabular-nums`}>
        <div className={form.row}>
          <dt>Total counted</dt>
          <dd>{formatRupees(report.totalCountedPaisas)}</dd>
        </div>
        <div className={form.row}>
          <dt>Less debts subtracted</dt>
          <dd>{formatRupees(report.totalDebtsSubtractedPaisas)}</dd>
        </div>
      </dl>
      <Total label="Net wealth" paisas={report.netWealthPaisas} />

      <h3>Nisab</h3>
      <p>
        {nisab.metal === "gold" ? "Gold" : "Silver"}, {formatGrams(nisab.milligrams)}.{" "}
        {nisab.reason}
      </p>
      <p className="tabular-nums">
        {nisab.valuePaisas === null
          ? "Value in rupees: not given, because you hold gold of more than one karat."
          : `Value: ${formatRupees(nisab.valuePaisas)}`}
        {nisab.comparedBy === "weight" ? " The gold is compared by weight." : ""}
      </p>
      <RuleLink id={nisab.ruleId} className={styles.rule} />

      <h3>The 2.5% calculation</h3>
      <ol className="tabular-nums">
        {calculationSteps(report, notYetDue).map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <RuleLink id={report.zakatRuleId} className={styles.rule} />
    </Section>
  );
}

function Notes({ report }: { report: ZakatReport }) {
  // The ones that depend on what was entered come first.
  const points = [...report.openPoints].sort(
    (a, b) => Number(b.affectsThisResult) - Number(a.affectsThisResult),
  );
  return (
    <>
      <Section title="Notes">
        <ul className={styles.lines}>
          {report.notes.map((note) => (
            <li key={note.message} className={styles.line}>
              <p>{note.message}</p>
              <RuleLink id={note.ruleId} className={styles.rule} />
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Open points for the scholar">
        <ul className={styles.lines}>
          {points.map((point) => (
            <li key={point.id} className={styles.line}>
              <p>
                <strong>{point.question}</strong>
              </p>
              <p className={form.muted}>
                {point.affectsThisResult
                  ? "Applies to what you entered."
                  : "Does not apply to what you entered."}
              </p>
              <p>{point.applied}</p>
              <RuleLink id={point.ruleId} className={styles.rule} />
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

const SOURCE_NAMES = {
  user: "typed by you",
  current: "current rates",
  "last-saved": "last saved rates",
} as const;

function Prices({ report, draft }: { report: ZakatReport; draft: Draft }) {
  const { ratesUsed } = report;
  const unit = draft.prices.unit === "per-tola" ? "per tola" : "per gram";
  const typed = (text: string) => {
    const parsed = parseRupees(text);
    return parsed.ok ? `${formatRupees(parsed.value)} ${unit}` : "";
  };
  // A silver price that was not needed and not typed was never used.
  const silverUnused = !silverPriceNeeded(draft) && draft.prices.silver.trim() === "";
  const rows = [
    ...KARATS.filter((karat) => ratesUsed.goldPerGramPaisas[karat] !== undefined).map(
      (karat) => ({
        label: `${karat}K gold`,
        typed: typed(draft.prices.gold[karat]),
        used: formatRupees(ratesUsed.goldPerGramPaisas[karat]!),
      }),
    ),
    silverUnused
      ? { label: "Silver", typed: "Not needed", used: "Not used" }
      : {
          label: "Silver",
          typed: typed(draft.prices.silver),
          used: formatRupees(ratesUsed.silverPerGramPaisas),
        },
  ];
  const warning = priceDateWarning(draft);

  return (
    <Section title="Prices used">
      <p>
        {ratesUsed.kind === "market" ? "Market" : "Buy-back"} rate, {SOURCE_NAMES[ratesUsed.source]},
        dated {formatGregorian(ratesUsed.date)}.
      </p>
      <table className={`${form.prices} tabular-nums`}>
        <caption>The calculation uses whole paisas per gram</caption>
        <thead>
          <tr>
            <th scope="col">Price</th>
            <th scope="col">As typed</th>
            <th scope="col">Used per gram</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              <td>{row.typed}</td>
              <td>{row.used}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <PriceSources draft={draft} />
      {warning && <p className={form.note}>{warning}</p>}
    </Section>
  );
}

function ZakatDate({
  report,
  draft,
  summary,
  calendarAddress,
}: {
  report: ZakatReport;
  draft: Draft;
  summary: DateSummary | null;
  calendarAddress: string;
}) {
  const gregorian = zakatGregorianDate(draft);
  const { adjustment } = draft.zakatDate;
  // The next zakat date the app works out, for the reminder and the calendar file.
  const next = nextZakatDay(draft, todayLocal());
  return (
    <Section title="Zakat date">
      {summary && <DateNotices summary={summary} />}
      <p>Hijri: {formatHijri(report.zakatDate)}</p>
      <p>
        Gregorian:{" "}
        {gregorian ? formatGregorian(gregorian) : "not available in this browser"}
        {gregorian && adjustment !== 0
          ? `, moved one day ${adjustment === 1 ? "later" : "earlier"} to match your local date`
          : ""}
      </p>
      {next && (
        <>
          <p>
            <strong>Reminder:</strong> {reminderText(next)}
          </p>
          <CalendarButton date={next.date} siteAddress={calendarAddress} />
        </>
      )}
    </Section>
  );
}

/** "How we got this": one row per line, each with the rules behind it. */
function HowWeGotThis({ rows }: { rows: HowRow[] }) {
  return (
    <Section title="How we got this">
      <ul className={styles.lines}>
        {rows.map((row) => (
          <li key={row.id} className={styles.line} data-row={row.id}>
            <div className={styles.lineTop}>
              <span>{row.label}</span>
              <span className="tabular-nums">{row.amount}</span>
            </div>
            {row.details.map((detail) => (
              <p key={detail} className={`${form.muted} tabular-nums`}>
                {detail}
              </p>
            ))}
            <p className={styles.ruleLinks}>
              {row.rules.map((id) => (
                <RuleLink key={id} id={id} className={styles.rule} />
              ))}
            </p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** "A, B and C". */
const listInWords = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/** Which situations were not asked about, because they stayed under "More situations". */
function NotAskedLine({ draft }: { draft: Draft }) {
  const { showAll } = usePrefs();
  const missing = notAsked(draft, showAll);
  if (missing.length === 0) return null;
  return (
    <p className={form.note}>
      We did not ask about {listInWords(missing.map(tileLabel))}, because they were under More
      situations. If any of these apply to you,{" "}
      <Link href={sectionHref("owned")}>add them on the Calculate page</Link>.
    </p>
  );
}

export function ResultReport({
  report,
  draft,
  calendarAddress = "",
}: {
  report: ZakatReport;
  draft: Draft;
  /** SITE_URL, put in the calendar file as the app's address. Empty when it is not set. */
  calendarAddress?: string;
}) {
  const name = draft.person.name.trim();
  // Worked out from the dates as the date step does: the engine has no "not yet due".
  const summary = dateSummary(draft, todayLocal());
  const firstDue = summary?.notYetDue ? summary.zakatDate : null;
  // A restarted year never gives an amount, and keeps its own wording.
  const notYetDue = firstDue !== null && report.status !== "year-restarted";
  return (
    // Lets the page frame widen for two columns on large screens.
    <div className={styles.report} data-wide>
      <div className={styles.main}>
        <div className="no-print">
          <BackLink href="/calculate" label="Back to my answers" />
        </div>
        <ReminderBanner />
        <h1 className={form.title}>{name ? `Zakat result for ${name}` : "Zakat result"}</h1>
        <ResultPanel report={report} draft={draft} firstDue={firstDue} />
        <p>
          <strong>{SPEC_COPY["result.disclaimer"]}</strong>
        </p>
        <ResultActions summary={summaryText(report, draft, notYetDue)} />
        <HowWeGotThis rows={howRows(report, draft, notYetDue)} />
        <NotAskedLine draft={draft} />
        <Owned report={report} />
        <DebtLines report={report} />
        <AddsUp report={report} notYetDue={notYetDue} />
        <BankDeductionBlock
          result={report.bankDeduction}
          balancesBefore={draft.balancesBeforeDeduction}
        />
        <Notes report={report} />
      </div>
      <aside className={styles.side} aria-label="About this result">
        <ZakatDate
          report={report}
          draft={draft}
          summary={summary}
          calendarAddress={calendarAddress}
        />
        <Prices report={report} draft={draft} />
        <NotCountedLines report={report} />
        <Section title="Scholar review">
          <p>{REVIEW_NOTE}</p>
        </Section>
      </aside>
      <div className={styles.printed}>
        <PrintedSources rules={rulesInReport(report)} />
      </div>
    </div>
  );
}
