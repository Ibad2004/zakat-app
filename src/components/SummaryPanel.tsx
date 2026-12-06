"use client";

// Beside the Calculate page on wide screens: the live "Zakat so far", the zakat
// date and the next one, the prices used and what is not counted. On narrow
// screens only the "Zakat so far" bar shows, at the bottom of the screen (see
// calculate.module.css).
import { dateSummary } from "@/lib/draft/dateSummary";
import type { Draft } from "@/lib/draft/draft";
import { formatRupees } from "@/lib/draft/format";
import { formatGregorian } from "@/lib/draft/hijri";
import { liveNotCounted } from "@/lib/draft/live";
import { priceDateWarning } from "@/lib/draft/validate";
import { todayLocal } from "@/lib/draft/zakatYear";
import layout from "./calculate.module.css";
import { bothCalendars } from "./DateSummaryView";
import styles from "./form.module.css";
import { PriceSources } from "./PriceSources";
import { priceRows, PriceTable } from "./PriceTable";
import { RuleLink } from "./RuleLink";
import { ZakatSoFar } from "./ZakatSoFar";

function ZakatDates({ draft }: { draft: Draft }) {
  const summary = dateSummary(draft, todayLocal());
  if (!summary) return <p className={styles.muted}>Enter your zakat date to see it here.</p>;
  return (
    <dl className={styles.rows}>
      <div className={styles.row}>
        <dt>Zakat date used</dt>
        <dd>{bothCalendars(summary.zakatDate)}</dd>
      </div>
      <div className={styles.row}>
        <dt>Next zakat date</dt>
        <dd>{bothCalendars(summary.next)}</dd>
      </div>
    </dl>
  );
}

function PricesUsed({ draft }: { draft: Draft }) {
  const rows = priceRows(draft);
  const { prices } = draft;
  const warning = priceDateWarning(draft);
  if (rows.length === 0) return <p className={styles.muted}>No prices entered yet.</p>;
  return (
    <>
      {/^\d{4}-\d{2}-\d{2}$/.test(prices.date) && (
        <p>
          {prices.kind === "market" ? "Market" : "Buy-back"} rate of{" "}
          {formatGregorian(prices.date)}
        </p>
      )}
      <PriceTable rows={rows} caption="Prices used" />
      <PriceSources draft={draft} />
      {warning && <p className={styles.note}>{warning}</p>}
    </>
  );
}

function NotCounted({ draft }: { draft: Draft }) {
  const lines = liveNotCounted(draft);
  return (
    <>
      {lines !== null && lines.length > 0 && (
        <ul className={layout.lines}>
          {lines.map((line, index) => (
            <li key={index}>
              <span className={layout.lineTop}>
                <span>{line.label}</span>
                <span className="tabular-nums">
                  {line.amountPaisas === null ? "No value given" : formatRupees(line.amountPaisas)}
                </span>
              </span>
              <small>{line.reason}</small>
            </li>
          ))}
        </ul>
      )}
      <p>
        Things you use yourself, such as your house, car, clothes and phone, are not counted. See{" "}
        <RuleLink id="4" />.
      </p>
    </>
  );
}

export function SummaryPanel({ draft }: { draft: Draft }) {
  return (
    <aside className={layout.side} aria-label="Summary">
      <ZakatSoFar />
      <div className={layout.sideDetails}>
        <section aria-labelledby="side-dates" className={styles.stack}>
          <h2 id="side-dates">Zakat date</h2>
          <ZakatDates draft={draft} />
        </section>
        <section aria-labelledby="side-prices" className={styles.stack}>
          <h2 id="side-prices">Prices used</h2>
          <PricesUsed draft={draft} />
        </section>
        <section aria-labelledby="side-not-counted" className={styles.stack}>
          <h2 id="side-not-counted">Not counted</h2>
          <NotCounted draft={draft} />
        </section>
      </div>
    </aside>
  );
}
