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

/**
 * Words for a year that has not completed (section 1 and Rule 2.1). The amount
 * is then only what zakat would be if the zakat date were today, never an
 * amount due, and never "no zakat due".
 */
export const NOT_YET_DUE = {
  headline: "Zakat is not due yet",
  /** On the result and in its "How it adds up" steps. */
  ifToday: "Amount if your zakat date were today",
  /** On the "Zakat so far" bar. */
  barTitle: "Not due yet",
  barIfToday: "Amount if calculated today",
} as const;

/** The date step's explanation, with the first zakat date in both calendars. */
export const notYetDueReason = (firstDue: DatedDay) =>
  `A full Hijri year has not passed since you first owned the nisab. Your first zakat falls due on ${bothCalendars(firstDue)}.`;

/**
 * The engine says "No zakat due." when net wealth is below the nisab. Before a
 * full Hijri year has passed that would be wrong, so only the reason is kept.
 */
export const withoutNoZakatDue = (message: string) => message.replace(/^No zakat due\.\s*/, "");

/** The note that zakat is not due yet, as on the date step. Also on Review and the result. */
export function NotYetDueNotice({ summary }: { summary: DateSummary }) {
  if (!summary.notYetDue) return null;
  return (
    <div className={styles.note}>
      <p>
        <strong>{NOT_YET_DUE.headline}.</strong> {notYetDueReason(summary.zakatDate)}
      </p>
      <p>Section 1: &ldquo;{RULE_QUOTES.fullYear}&rdquo;</p>
    </div>
  );
}

/** The lines about a first zakat date still to come, or about past years. Also used on the result. */
export function DateNotices({ summary }: { summary: DateSummary }) {
  return (
    <>
      <NotYetDueNotice summary={summary} />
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
