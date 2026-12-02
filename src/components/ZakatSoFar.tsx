"use client";

// The "Zakat so far" bar at the bottom of the forms and the prices step. It uses
// the real engine on what has been entered. Information only: the answer is on
// the result screen.
import { formatRupees } from "@/lib/draft/format";
import { liveEstimate } from "@/lib/draft/live";
import { useDraft } from "@/lib/draft/useDraft";
import tiles from "./tiles.module.css";

export function ZakatSoFar() {
  const [draft] = useDraft();
  const estimate = liveEstimate(draft);

  return (
    <section className={tiles.bar} aria-label="Zakat so far">
      <div aria-live="polite" aria-atomic="true">
        <p className={tiles.barLabel}>Zakat so far</p>
        {estimate.kind === "due" && (
          <>
            <p className={`${tiles.barFigure} tabular-nums`}>{formatRupees(estimate.paisas)}</p>
            <small className="tabular-nums">
              Rounded up to the next whole rupee. Exact amount: {formatRupees(estimate.exactPaisas)}
            </small>
          </>
        )}
        {estimate.kind === "below-nisab" && (
          <>
            <p className={`${tiles.barFigure} tabular-nums`}>{formatRupees(0)}</p>
            <small>{estimate.message}</small>
          </>
        )}
        {estimate.kind === "not-enough" && (
          <>
            <p className={tiles.barFigure}>Not enough information yet</p>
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
