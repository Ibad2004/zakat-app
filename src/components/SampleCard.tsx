"use client";

// The example on Home. Fixed sample figures, only for show: it never reads
// anything the person has entered. When the page opens, the amount counts up
// once and the bar grows once, unless the device asks for less motion.
import styles from "./home.module.css";
import { useReducedMotion } from "./motion";
import { RollingAmount } from "./RollingAmount";

/** The sample zakat, Rs 1,27,232, in paisas. */
const SAMPLE_ZAKAT_PAISAS = 12_723_200;

/** Cash, gold and debts, as shares of the bar (sample figures). */
const SEGMENTS = [
  { key: "cash", from: 0, width: 26.8, className: styles.segCash },
  { key: "gold", from: 26.8, width: 57.2, className: styles.segGold },
  { key: "debts", from: 84, width: 16, className: styles.segDebts },
];

export function SampleCard() {
  const reduced = useReducedMotion();
  return (
    <figure className={styles.sample} aria-label="An example with sample figures">
      <p className={styles.sampleTag}>Sample figures</p>
      <p className={styles.sampleLabel}>Zakat due</p>
      <p className={`${styles.sampleFigure} tabular-nums`}>
        <RollingAmount paisas={SAMPLE_ZAKAT_PAISAS} fromZero duration={900} />
      </p>
      <svg
        className={[styles.sampleBar, !reduced && styles.grow].filter(Boolean).join(" ")}
        viewBox="0 0 100 10"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        {SEGMENTS.map((segment) => (
          <rect
            key={segment.key}
            className={segment.className}
            x={segment.from}
            y="0"
            width={segment.width}
            height="10"
          />
        ))}
      </svg>
      <dl className={`${styles.sampleLines} tabular-nums`}>
        <div>
          <dt>
            <span className={`${styles.dot} ${styles.dotCash}`} aria-hidden="true" />
            Cash
          </dt>
          <dd>Rs 20,00,000</dd>
        </div>
        <div>
          <dt>
            <span className={`${styles.dot} ${styles.dotGold}`} aria-hidden="true" />
            Gold 10 tola
          </dt>
          <dd>Rs 42,89,250</dd>
        </div>
        <div>
          <dt>
            <span className={`${styles.dot} ${styles.dotDebts}`} aria-hidden="true" />
            Debts
          </dt>
          <dd>minus Rs 12,00,000</dd>
        </div>
      </dl>
    </figure>
  );
}
