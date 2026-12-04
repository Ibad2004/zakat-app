// What the app understood about the zakat date, in plain words: the zakat date
// in both calendars (Hijri first), the next zakat date and how far away it is,
// and, for a first-owned day, whether a full Hijri year has passed. Sentences
// about zakat are the rules document's own words (see RULE_QUOTES).
import type { DatedDay, DateSummary } from "@/lib/draft/dateSummary";
import { formatGregorian, formatHijri } from "@/lib/draft/hijri";
import { RULE_QUOTES } from "./flow-copy";
import styles from "./form.module.css";

/** "20 Jumada II 1448 AH (30 November 2026)": Hijri first, Gregorian beside it. */
export const bothCalendars = ({ hijri, gregorian }: DatedDay) =>
  gregorian ? `${formatHijri(hijri)} (${formatGregorian(gregorian)})` : formatHijri(hijri);

const away = (days: number | null) =>
  days === null ? "" : days === 0 ? ", today" : days === 1 ? ", in 1 day" : `, in ${days} days`;

/** The lines about a first zakat date still to come, or about past years. Also used on the result. */
export function DateNotices({ summary }: { summary: DateSummary }) {
  return (
    <>
      {summary.notYetDue && (
        <div className={styles.note}>
          <p>
            <strong>Zakat is not due yet.</strong> A full Hijri year has not passed since you
            first owned the nisab. Your first zakat falls due on {bothCalendars(summary.zakatDate)}.
          </p>
          <p>Section 1: &ldquo;{RULE_QUOTES.fullYear}&rdquo;</p>
        </div>
      )}
      {summary.pastYears && (
        <div className={styles.note}>
          <p>
            More than one Hijri year has passed since you first owned the nisab. This calculation
            is for your most recent zakat date, {bothCalendars(summary.zakatDate)}.
          </p>
          <p>
            Rule 2.7: &ldquo;{RULE_QUOTES.missedYears}&rdquo; &ldquo;{RULE_QUOTES.currentYearOnly}
            &rdquo;
          </p>
        </div>
      )}
    </>
  );
}

export function DateSummaryView({ summary }: { summary: DateSummary }) {
  return (
    <section className={`${styles.summary} ${styles.stack}`} aria-labelledby="date-summary">
      <h2 id="date-summary">What the app understood</h2>
      <dl className={styles.rows}>
        {summary.firstOwned && (
          <div className={styles.row}>
            <dt>You first owned the nisab</dt>
            <dd>{bothCalendars(summary.firstOwned)}</dd>
          </div>
        )}
        <div className={styles.row}>
          <dt>Zakat date used</dt>
          <dd>{bothCalendars(summary.zakatDate)}</dd>
        </div>
        <div className={styles.row}>
          <dt>Next zakat date</dt>
          <dd>
            {bothCalendars(summary.next)}
            {away(summary.next.days)}
          </dd>
        </div>
        {summary.restart && (
          <>
            <div className={styles.row}>
              <dt>New start date</dt>
              <dd>{bothCalendars(summary.restart.start)}</dd>
            </div>
            <div className={styles.row}>
              <dt>First zakat date after the restart</dt>
              <dd>{bothCalendars(summary.restart.firstDue)}</dd>
            </div>
          </>
        )}
      </dl>
      <p className={styles.muted}>Rule 2.1: {RULE_QUOTES.sameDate}.</p>
      <DateNotices summary={summary} />
    </section>
  );
}
