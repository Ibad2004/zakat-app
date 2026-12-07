// The top card of the result: deep green with the faint star pattern, "Your
// zakat", the large figure, one line of explanation, the nisab method with its
// rule number, and the zakat date. Each of the four statuses has its own
// headline; only "not-due" says that no zakat is due. Before a full Hijri year
// has passed (section 1, Rule 2.1) the headline says zakat is not due yet, and
// any amount is shown lower down as the amount if the zakat date were today.
import Link from "next/link";
import type { DatedDay } from "@/lib/draft/dateSummary";
import type { Draft } from "@/lib/draft/draft";
import { formatRupees, roundUpToRupee } from "@/lib/draft/format";
import { formatHijri } from "@/lib/draft/hijri";
import { sectionHref } from "@/lib/draft/steps";
import { parseHijriDate } from "@/lib/draft/validate";
import type { ZakatReport } from "@/lib/zakat/types";
import { NOT_YET_DUE, notYetDueReason, withoutNoZakatDue } from "./DateSummaryView";
import { StarPattern } from "./Decor";
import { SPEC_COPY } from "./flow-copy";
import { ReportRuleLink as RuleLink } from "./PrintLinks";
import { RollingAmount } from "./RollingAmount";
import { zakatDateText } from "./result-summary";
import styles from "./result.module.css";

/** The one undetermined case in the engine, as a question (see issue #18). */
export const SCHOLAR_QUESTION =
  "When you own only gold, of more than one karat, and have debts: which karat's price values the gold nisab?";

function Undetermined({ report }: { report: ZakatReport }) {
  return (
    <>
      <p>The rules do not settle your case, so no amount is given.</p>
      {report.explanation.ruleId === "1.2" && (
        <p>
          <strong>Question for your scholar:</strong> {SCHOLAR_QUESTION}
        </p>
      )}
    </>
  );
}

/** The year has not completed: the first zakat date leads, never an amount. */
function NotYetDueHeadline({ report, firstDue }: { report: ZakatReport; firstDue: DatedDay }) {
  return (
    <>
      <h2 className={styles.panelTitle}>{NOT_YET_DUE.headline}</h2>
      <p>{notYetDueReason(firstDue)}</p>
      {report.status === "undetermined" && (
        <>
          <p>
            <strong>Not decided. Ask a scholar</strong>
          </p>
          <Undetermined report={report} />
        </>
      )}
    </>
  );
}

/** What zakat would be if the zakat date were today. Calm, below the explanation. */
function AmountIfToday({ report }: { report: ZakatReport }) {
  if (report.zakatPaisas === null) return null;
  const exact = report.zakatPaisas;
  return (
    <div className={styles.ifToday}>
      <p className="tabular-nums">
        {NOT_YET_DUE.ifToday}: {formatRupees(roundUpToRupee(exact))}
      </p>
      {exact > 0 && (
        <p className={`${styles.panelMuted} tabular-nums`}>
          Exact amount: {formatRupees(exact)}. Rounded up to the next whole rupee.
        </p>
      )}
    </div>
  );
}

function Headline({ report, draft }: { report: ZakatReport; draft: Draft }) {
  switch (report.status) {
    case "due": {
      const exact = report.zakatPaisas!;
      return (
        <>
          <h2 className={styles.panelLabel}>{SPEC_COPY["result.due"]}</h2>
          <p className={`${styles.figure} tabular-nums`}>
            {/* Counts up once when the result opens; at once under reduced motion. */}
            <RollingAmount paisas={roundUpToRupee(exact)} fromZero duration={900} />
          </p>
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
          <Undetermined report={report} />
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
            <Link href={sectionHref("setup")} className={styles.panelLink}>
              {newStart.ok ? "Change the new start date" : "Enter the new start date"}
            </Link>
          </p>
        </>
      );
    }
  }
}

export function ResultPanel({
  report,
  draft,
  firstDue = null,
}: {
  report: ZakatReport;
  draft: Draft;
  /** The first zakat date, given only while a full Hijri year has not passed. */
  firstDue?: DatedDay | null;
}) {
  // A restarted year has its own dates and never gives an amount, so it keeps its headline.
  const notYet = firstDue !== null && report.status !== "year-restarted" ? firstDue : null;
  return (
    <section className={styles.panel} aria-label="Result">
      <StarPattern />
      <div className={styles.panelBody}>
        <p className={styles.eyebrow}>Your zakat</p>
        {notYet ? (
          <NotYetDueHeadline report={report} firstDue={notYet} />
        ) : (
          <Headline report={report} draft={draft} />
        )}
        <p>{notYet ? withoutNoZakatDue(report.explanation.message) : report.explanation.message}</p>
        <p className={styles.panelMuted}>
          {report.nisab.metal === "gold" ? "Gold" : "Silver"} nisab (
          <RuleLink id={report.nisab.ruleId} className={styles.panelLink} />)
        </p>
        {notYet && <AmountIfToday report={report} />}
        <p className={styles.panelDate}>Zakat date: {zakatDateText(report, draft)}</p>
      </div>
    </section>
  );
}
