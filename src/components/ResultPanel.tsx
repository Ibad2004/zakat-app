// The spec's result panel: tile band, large figure, one line of explanation and
// the nisab method with its rule number. Each of the four statuses has its own
// headline; only "not-due" says that no zakat is due.
import Link from "next/link";
import type { Draft } from "@/lib/draft/draft";
import { formatRupees, roundUpToRupee } from "@/lib/draft/format";
import { formatHijri } from "@/lib/draft/hijri";
import { parseHijriDate } from "@/lib/draft/validate";
import type { ZakatReport } from "@/lib/zakat/types";
import { SPEC_COPY } from "./flow-copy";
import { ReportRuleLink as RuleLink } from "./PrintLinks";
import styles from "./result.module.css";

/** The one undetermined case in the engine, as a question (see issue #18). */
export const SCHOLAR_QUESTION =
  "When you own only gold, of more than one karat, and have debts: which karat's price values the gold nisab?";

function Headline({ report, draft }: { report: ZakatReport; draft: Draft }) {
  switch (report.status) {
    case "due": {
      const exact = report.zakatPaisas!;
      return (
        <>
          <h2 className={styles.panelLabel}>{SPEC_COPY["result.due"]}</h2>
          <p className={`${styles.figure} tabular-nums`}>{formatRupees(roundUpToRupee(exact))}</p>
          <p className="tabular-nums">Exact amount: {formatRupees(exact)}</p>
          <p className={styles.panelMuted}>
            The large figure is the amount to pay, rounded up to the next whole rupee. Anything
            paid above the obligation is extra charity.
          </p>
        </>
      );
    }
    case "not-due":
      return <h2 className={styles.panelTitle}>{SPEC_COPY["result.notdue"]}</h2>;
    case "undetermined":
      return (
        <>
          <h2 className={styles.panelTitle}>Not decided. Ask a scholar</h2>
          <p>The rules do not settle your case, so no amount is given.</p>
          {report.explanation.ruleId === "1.2" && (
            <p>
              <strong>Question for your scholar:</strong> {SCHOLAR_QUESTION}
            </p>
          )}
        </>
      );
    case "year-restarted": {
      const newStart = parseHijriDate(draft.newStartDate);
      return (
        <>
          <h2 className={styles.panelTitle}>Your zakat year restarts</h2>
          <p>No amount is given for the old year.</p>
          <p>
            {newStart.ok
              ? `New start date you entered: ${formatHijri(newStart.date)}`
              : "Enter the new start date."}
          </p>
          <p>
            <Link href="/setup?from=review" className={styles.panelLink}>
              {newStart.ok ? "Change the new start date" : "Enter the new start date"}
            </Link>
          </p>
        </>
      );
    }
  }
}

export function ResultPanel({ report, draft }: { report: ZakatReport; draft: Draft }) {
  return (
    <section className={styles.panel} aria-label="Result">
      <div className={styles.tiles} aria-hidden="true" />
      <div className={styles.panelBody}>
        <Headline report={report} draft={draft} />
        <p>{report.explanation.message}</p>
        <p className={styles.panelMuted}>
          {report.nisab.metal === "gold" ? "Gold" : "Silver"} nisab (
          <RuleLink id={report.nisab.ruleId} className={styles.panelLink} />)
        </p>
      </div>
    </section>
  );
}
