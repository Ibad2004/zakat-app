"use client";

// The part of Home that depends on what is saved: the price date, the last
// result and the one main action.
import Link from "next/link";
import { useState } from "react";
import { formatRupees, roundUpToRupee } from "@/lib/draft/format";
import { todayLocal } from "@/lib/draft/zakatYear";
import { formatGregorian, formatHijri } from "@/lib/draft/hijri";
import {
  continueHref,
  formsDone,
  freshDraftKeepingPrices,
  hasEnteredAnything,
  hasTypedPrices,
} from "@/lib/draft/progress";
import { formatDateTime } from "@/lib/rates/auto/labels";
import { sectionHref } from "@/lib/draft/steps";
import { draftStore } from "@/lib/draft/store";
import { toEngineInput } from "@/lib/draft/toEngineInput";
import { parseHijriDate, priceDateWarning } from "@/lib/draft/validate";
import { inputFingerprint } from "@/lib/storage/result";
import type { ResultSummary } from "@/lib/storage/schema";
import { useAppData, useHydrated } from "@/lib/storage/useStorage";
import { Button } from "./Button";
import { Card } from "./Card";
import { ConfirmPanel } from "./ConfirmPanel";
import { bothCalendars, NOT_YET_DUE, notYetDueReason } from "./DateSummaryView";
import { SPEC_COPY } from "./flow-copy";
import styles from "./form.module.css";

/**
 * A result calculated before a full Hijri year had passed (section 1, Rule
 * 2.1). Its amount is only what zakat would have been on the day it was
 * calculated, so it is never shown alone as if it were due.
 */
function NotYetDueResult({ result }: { result: ResultSummary }) {
  const firstDue = { hijri: result.zakatDate, gregorian: result.notYetDue!.firstDue };
  // On the first zakat date itself zakat is due, so the result is then out of date.
  const stillNotDue = firstDue.gregorian === null || todayLocal() < firstDue.gregorian;
  const exact = result.zakatPaisas ?? 0;
  return (
    <>
      {stillNotDue ? (
        <>
          <p>
            <strong>{NOT_YET_DUE.headline}.</strong>
          </p>
          <p>{notYetDueReason(firstDue)}</p>
        </>
      ) : (
        <>
          <p>
            <strong>This result was calculated before your first zakat date.</strong>
          </p>
          <p>
            Your first zakat date: {bothCalendars(firstDue)}. Calculate on your zakat date and pay
            soon after.
          </p>
        </>
      )}
      <p className="tabular-nums">
        Amount if your zakat date had been {formatGregorian(result.calculatedOn)}:{" "}
        {formatRupees(roundUpToRupee(exact))}
      </p>
      {exact > 0 && (
        <p className={`${styles.muted} tabular-nums`}>Exact amount: {formatRupees(exact)}</p>
      )}
    </>
  );
}

export function resultLine(result: ResultSummary): string {
  switch (result.status) {
    case "due":
      return `${SPEC_COPY["result.due"]}: ${formatRupees(roundUpToRupee(result.zakatPaisas!))}`;
    case "not-due":
      return SPEC_COPY["result.notdue"];
    case "undetermined":
      return "Not decided. Ask a scholar. No amount was given.";
    case "year-restarted":
      return "Your zakat year restarts. No amount was given.";
  }
}

export function HomeStatus() {
  const hydrated = useHydrated();
  const { draft, lastResult } = useAppData();
  const [asking, setAsking] = useState(false);
  if (!hydrated) return null;

  const started = hasEnteredAnything(draft);
  const priceDate =
    draft && hasTypedPrices(draft) && /^\d{4}-\d{2}-\d{2}$/.test(draft.prices.date)
      ? draft.prices.date
      : null;
  // The rules use one day's price, so a price is old when it is not from the zakat date.
  const warning = priceDate ? priceDateWarning(draft!) : null;

  const entered = draft && started ? parseHijriDate(draft.zakatDate) : null;
  const zakatDate = entered?.ok ? entered.date : lastResult?.zakatDate;

  // The result screen works from the entries, which may have changed since.
  const current = draft ? toEngineInput(draft) : null;
  const unchanged =
    current?.ok === true &&
    lastResult !== null &&
    inputFingerprint(current.input) === lastResult.inputFingerprint;

  // What is saved, in one plain line, while the calculation is not yet a result.
  const forms = draft && started ? formsDone(draft) : null;

  return (
    <div className={styles.stack}>
      {draft && started && forms && (
        <div className={styles.stack}>
          {!unchanged && (
            <p>
              You have an unfinished calculation.
              {draft.lastChanged ? ` Last changed ${formatDateTime(draft.lastChanged)}.` : ""}{" "}
              {forms.done} of {forms.total} forms done.
            </p>
          )}
          <p className={styles.muted}>
            Your entries stay on this device. Use Settings to make a backup file.
          </p>
        </div>
      )}

      {priceDate && (
        <div className={warning ? styles.note : undefined}>
          <p>Prices saved for {formatGregorian(priceDate)}</p>
          {warning && <p>{warning}</p>}
          <Link href={sectionHref("prices")} className={styles.editLink}>
            Update prices
          </Link>
        </div>
      )}

      {zakatDate && <p>Your zakat date: {formatHijri(zakatDate)}</p>}

      {lastResult && (
        <Card>
          <section className={styles.stack}>
            <h2>Last result</h2>
            <p>Calculated on {formatGregorian(lastResult.calculatedOn)}</p>
            {lastResult.notYetDue ? (
              <NotYetDueResult result={lastResult} />
            ) : (
              <>
                <p className="tabular-nums">
                  <strong>{resultLine(lastResult)}</strong>
                </p>
                {lastResult.status === "due" && (
                  <p className={`${styles.muted} tabular-nums`}>
                    Exact amount: {formatRupees(lastResult.zakatPaisas!)}
                  </p>
                )}
              </>
            )}
            {unchanged ? (
              <Link href="/result" className={styles.editLink}>
                Open this result
              </Link>
            ) : (
              <p className={styles.muted}>
                Your entries or prices are not the ones used for this result. Calculate again to
                see a full report.
              </p>
            )}
          </section>
        </Card>
      )}

      {!started && (
        <Link href="/calculate" className={styles.startLink}>
          {SPEC_COPY["cta.start"]}
        </Link>
      )}
      {started && !asking && (
        <div className={styles.actions}>
          <Link href={continueHref(draft!)} className={styles.startLink}>
            Continue
          </Link>
          <Button variant="secondary" onClick={() => setAsking(true)}>
            Start again
          </Button>
        </div>
      )}
      {started && asking && (
        <ConfirmPanel
          question="Start again?"
          confirmLabel="Clear my entries"
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            draftStore.update(freshDraftKeepingPrices);
            setAsking(false);
          }}
        >
          <p>
            This clears what you entered. Your typed prices and their date are kept, and so is
            your last result.
          </p>
        </ConfirmPanel>
      )}
    </div>
  );
}
