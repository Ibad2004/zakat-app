"use client";

// The live panel beside the Calculate page (under it on narrow screens): Zakat
// so far, when it is due, the net wealth against the nisab, the lines that make
// it up, and what is not counted. Every figure comes from the rules engine, the
// same one the result uses (live.ts); nothing is worked out here.
import { dateSummary } from "@/lib/draft/dateSummary";
import type { Draft } from "@/lib/draft/draft";
import { formatRupees } from "@/lib/draft/format";
import { formatGregorian } from "@/lib/draft/hijri";
import { liveReport } from "@/lib/draft/live";
import { todayLocal } from "@/lib/draft/zakatYear";
import type { ZakatReport } from "@/lib/zakat/types";
import styles from "./live.module.css";
import { PriceSources } from "./PriceSources";
import { RuleLink } from "./RuleLink";
import { ZakatSoFar } from "./ZakatSoFar";

/** "in 7 days", "tomorrow" or "today". */
export function inDays(days: number): string {
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}

function DueLine({ draft }: { draft: Draft }) {
  const summary = dateSummary(draft, todayLocal());
  if (!summary || summary.next.gregorian === null || summary.next.days === null) return null;
  return (
    <p className={styles.due}>
      Due on {formatGregorian(summary.next.gregorian)}, {inDays(summary.next.days)}
    </p>
  );
}

/**
 * Net wealth against the nisab, as a bar with a mark at the nisab. Only when the
 * engine compared them in rupees; with gold of more than one karat it compares
 * by weight, and the bar would mislead.
 */
function NisabBar({ report, notYetDue }: { report: ZakatReport; notYetDue: boolean }) {
  const nisab = report.nisab.valuePaisas;
  if (report.status !== "due" && report.status !== "not-due") return null;
  const above = report.status === "due";
  const sentence = notYetDue
    ? above
      ? "Above the nisab"
      : "Below the nisab"
    : above
      ? "Above the nisab, so zakat is due"
      : "Below the nisab, so no zakat is due";
  const net = Math.max(0, report.netWealthPaisas);
  const scale = nisab === null ? 0 : Math.max(net, nisab) * 1.15;
  const share = (paisas: number) => (scale === 0 ? 0 : (paisas / scale) * 100);

  return (
    <section className={styles.nisab} aria-labelledby="nisab-title">
      <h3 id="nisab-title" className={styles.smallTitle}>
        Compared with the nisab
      </h3>
      {nisab !== null && (
        <svg
          className={styles.nisabBar}
          viewBox="0 0 100 12"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          <rect className={styles.track} x="0" y="2" width="100" height="8" rx="4" />
          <rect className={styles.fill} x="0" y="2" width={share(net)} height="8" rx="4" />
          <rect className={styles.mark} x={share(nisab) - 0.5} y="0" width="1" height="12" />
        </svg>
      )}
      <p>{sentence}.</p>
      {nisab !== null && (
        <p className={`${styles.muted} tabular-nums`}>
          Nisab: {formatRupees(nisab)} (<RuleLink id={report.nisab.ruleId} className={styles.link} />)
        </p>
      )}
    </section>
  );
}

function Lines({ report }: { report: ZakatReport }) {
  return (
    <dl className={`${styles.lines} tabular-nums`}>
      <div>
        <dt>Wealth you hold</dt>
        <dd>{formatRupees(report.totalCountedPaisas)}</dd>
      </div>
      <div>
        <dt>Debts due this year</dt>
        <dd>{formatRupees(report.totalDebtsSubtractedPaisas)}</dd>
      </div>
      <div className={styles.net}>
        <dt>Net wealth</dt>
        <dd>{formatRupees(report.netWealthPaisas)}</dd>
      </div>
    </dl>
  );
}

function NotCounted({ report }: { report: ZakatReport | null }) {
  const names = (report?.notCounted ?? []).map((line) => line.label);
  return (
    <section aria-labelledby="not-counted-title" className={styles.notCounted}>
      <h3 id="not-counted-title" className={styles.smallTitle}>
        Not counted
      </h3>
      {names.length > 0 && <p>{names.join(", ")}</p>}
      <p className={styles.muted}>
        Things you use yourself, such as your house, car, clothes and phone, are not counted. See{" "}
        <RuleLink id="4" className={styles.link} />.
      </p>
    </section>
  );
}

export function LivePanel({ draft, formId }: { draft: Draft; formId: string }) {
  const report = liveReport(draft);
  const notYetDue = dateSummary(draft, todayLocal())?.notYetDue === true;
  return (
    <aside className={styles.side} aria-label="Summary">
      <div className={styles.panel}>
        <ZakatSoFar className={styles.soFar} />
        <DueLine draft={draft} />
        {report && <NisabBar report={report} notYetDue={notYetDue} />}
        {report && <Lines report={report} />}
        <NotCounted report={report} />
        {/* Where automatic prices came from, with any credit their source asks for. */}
        <div className={styles.sources}>
          <PriceSources draft={draft} />
        </div>
        {/* The same Calculate as under the form. */}
        <button
          type="submit"
          form={formId}
          className={styles.calculate}
          aria-label="Calculate my zakat"
        >
          Calculate
        </button>
      </div>
      <p className={styles.under}>Every number links to the rule behind it on the result page.</p>
    </aside>
  );
}
