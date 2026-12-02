// The spec's price confirmation: each typed price per tola and per gram.
import type { ReactNode } from "react";
import { perGramToPerTolaPaisas, perTolaToPerGramPaisas } from "@/lib/rates/convert";
import { KARATS } from "@/lib/rates/schema";
import type { PriceKey } from "@/lib/rates/auto/types";
import type { Draft } from "@/lib/draft/draft";
import { formatRupees } from "@/lib/draft/format";
import { parseRupees } from "@/lib/draft/parse";
import { heldKarats } from "@/lib/draft/validate";
import styles from "./form.module.css";
import { VisuallyHidden } from "./VisuallyHidden";

export interface PriceRow {
  /** Which price this row is: a karat, or silver. */
  key: PriceKey;
  label: string;
  isGold: boolean;
  perTola: number;
  perGram: number;
}

/** A row for each price that is needed and can be read. */
export function priceRows(draft: Draft): PriceRow[] {
  const { unit, gold, silver } = draft.prices;
  if (unit === null) return [];

  const held = heldKarats(draft);
  const typed = [
    ...KARATS.filter((karat) => held.includes(karat)).map((karat) => ({
      key: String(karat) as PriceKey,
      label: `${karat}K gold`,
      isGold: true,
      text: gold[karat],
    })),
    { key: "silver" as PriceKey, label: "Silver", isGold: false, text: silver },
  ];

  return typed.flatMap(({ key, label, isGold, text }) => {
    const parsed = parseRupees(text);
    if (!parsed.ok || parsed.value <= 0) return [];
    // The typed side is shown as typed. The other is converted from it.
    const perGram = unit === "per-gram" ? parsed.value : perTolaToPerGramPaisas(parsed.value);
    const perTola = unit === "per-tola" ? parsed.value : perGramToPerTolaPaisas(parsed.value);
    return [{ key, label, isGold, perTola, perGram }];
  });
}

export function PriceTable({
  rows,
  caption,
  action,
  note,
}: {
  rows: PriceRow[];
  caption: string;
  /** A small line under the name of a price, such as where it came from. */
  note?: (row: PriceRow) => string | undefined;
  /** A control for the end of each row, such as an edit button. */
  action?: (row: PriceRow) => ReactNode;
}) {
  return (
    <table className={`${styles.prices} tabular-nums`}>
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Price</th>
          <th scope="col">Per tola</th>
          <th scope="col">Per gram</th>
          {action && (
            <th scope="col">
              <VisuallyHidden>Edit</VisuallyHidden>
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label}>
            <th scope="row">
              {row.label}
              {note?.(row) && <small className={styles.rowNote}>{note(row)}</small>}
            </th>
            <td className={row.isGold ? styles.goldValue : undefined}>
              {formatRupees(row.perTola)}
            </td>
            <td className={row.isGold ? styles.goldValue : undefined}>
              {formatRupees(row.perGram)}
            </td>
            {action && <td>{action(row)}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
