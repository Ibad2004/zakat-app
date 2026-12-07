"use client";

// "Zakat so far" at the top of the live panel on the Calculate page. It uses
// the real engine on what has been entered; the amount rolls to a new value. Information only: the answer is on
// the result screen. Before a full Hijri year has passed (section 1, Rule 2.1)
// it says zakat is not due yet, and the amount is only what it would be today.
import { dateSummary } from "@/lib/draft/dateSummary";
import { formatRupees } from "@/lib/draft/format";
import { liveEstimate } from "@/lib/draft/live";
import { useDraft } from "@/lib/draft/useDraft";
import { todayLocal } from "@/lib/draft/zakatYear";
import { NOT_YET_DUE, withoutNoZakatDue } from "./DateSummaryView";
import { ErrorBox } from "./ErrorBox";
import { RollingAmount } from "./RollingAmount";
import { VisuallyHidden } from "./VisuallyHidden";
import tiles from "./tiles.module.css";

export function ZakatSoFar({ className = tiles.bar }: { className?: string }) {
  const [draft] = useDraft();
  const estimate = liveEstimate(draft);
  // Worked out from the dates as the date step does: the engine has no "not yet due".
  const notYetDue = dateSummary(draft, todayLocal())?.notYetDue === true;

  return (
    <section className={className} aria-label="Zakat so far">
      <div aria-live="polite" aria-atomic="true">
        <p className={tiles.barLabel} data-part="label">
          Zakat so far
        </p>
        {notYetDue && (estimate.kind === "due" || estimate.kind === "below-nisab") && (
          <>
            <p className={tiles.barFigure} data-part="figure">
              {NOT_YET_DUE.barTitle}
            </p>
            <p className="tabular-nums">
              {NOT_YET_DUE.barIfToday}:{" "}
              {formatRupees(estimate.kind === "due" ? estimate.paisas : 0)}
            </p>
            {estimate.kind === "due" ? (
              <small className="tabular-nums">
                Rounded up to the next whole rupee. Exact amount:{" "}
                {formatRupees(estimate.exactPaisas)}
              </small>
            ) : (
              <small>{withoutNoZakatDue(estimate.message)}</small>
            )}
          </>
        )}
        {!notYetDue && estimate.kind === "due" && (
          <>
            <p className={tiles.barFigure} data-part="figure">
              <RollingAmount paisas={estimate.paisas} />
            </p>
            <small className="tabular-nums">
              Rounded up to the next whole rupee. Exact amount: {formatRupees(estimate.exactPaisas)}
            </small>
          </>
        )}
        {!notYetDue && estimate.kind === "below-nisab" && (
          <>
            <p className={`${tiles.barFigure} tabular-nums`} data-part="figure">
              {formatRupees(0)}
            </p>
            <small>{estimate.message}</small>
          </>
        )}
        {estimate.kind === "not-enough" && estimate.error && (
          // A real error: what was entered cannot be worked with.
          <ErrorBox className={tiles.barError}>
            <p className={tiles.barFigure}>Not enough information yet</p>
            <p>{estimate.reason}</p>
          </ErrorBox>
        )}
        {estimate.kind === "not-enough" && !estimate.error && (
          // Nothing is wrong: something is not given yet, or the rules leave the
          // amount open. Calm text, never the error style.
          <>
            <p className={tiles.barFigure} data-part="figure">
              <span aria-hidden="true">–</span>
              <VisuallyHidden>No amount yet.</VisuallyHidden>
            </p>
            <p className={tiles.barState}>Not enough information yet</p>
            <small>{estimate.reason}</small>
          </>
        )}
        {estimate.skipped > 0 && (
          <small>
            {estimate.skipped} unfinished {estimate.skipped === 1 ? "entry is" : "entries are"} not
            counted yet.
          </small>
        )}
        <small>
          This is only a guide while you fill in the forms. The final answer is on the result
          screen.
        </small>
      </div>
    </section>
  );
}
