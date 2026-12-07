"use client";

// A rupee amount that rolls to a new value. The element's text is always the
// final amount, for screen readers and for copying; the rolling figures are
// drawn over it from data-roll (see rolling.module.css), and only while rolling.
import { formatRupees } from "@/lib/draft/format";
import styles from "./rolling.module.css";
import { useRolling } from "./motion";

export function RollingAmount({
  paisas,
  fromZero = false,
  duration,
  className,
}: {
  paisas: number;
  /** Counts up from zero once when it first appears. */
  fromZero?: boolean;
  /** How long the roll takes, in milliseconds. */
  duration?: number;
  className?: string;
}) {
  const shown = useRolling(paisas, { fromZero, duration });
  const rolling = shown !== paisas;
  return (
    <span
      className={[styles.amount, className, "tabular-nums"].filter(Boolean).join(" ")}
      data-rolling={rolling}
      data-roll={rolling ? formatRupees(shown) : undefined}
    >
      {formatRupees(paisas)}
    </span>
  );
}
