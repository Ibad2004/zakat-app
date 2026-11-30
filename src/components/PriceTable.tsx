// The spec's price confirmation: each typed price per tola and per gram.
import { perGramToPerTolaPaisas, perTolaToPerGramPaisas } from "@/lib/rates/convert";
import { KARATS } from "@/lib/rates/schema";
import type { Draft } from "@/lib/draft/draft";
import { formatRupees } from "@/lib/draft/format";
import { parseRupees } from "@/lib/draft/parse";
import { heldKarats } from "@/lib/draft/validate";
import styles from "./form.module.css";

export interface PriceRow {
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
      label: `${karat}K gold`,
      isGold: true,
      text: gold[karat],
    })),
    { label: "Silver", isGold: false, text: silver },
  ];

  return typed.flatMap(({ label, isGold, text }) => {
    const parsed = parseRupees(text);
    if (!parsed.ok || parsed.value <= 0) return [];
    // The typed side is shown as typed. The other is converted from it.
    const perGram = unit === "per-gram" ? parsed.value : perTolaToPerGramPaisas(parsed.value);
    const perTola = unit === "per-tola" ? parsed.value : perGramToPerTolaPaisas(parsed.value);
    return [{ label, isGold, perTola, perGram }];
  });
}

export function PriceTable({ rows, caption }: { rows: PriceRow[]; caption: string }) {
  return (
    <table className={`${styles.prices} tabular-nums`}>
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Price</th>
          <th scope="col">Per tola</th>
          <th scope="col">Per gram</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label}>
            <th scope="row">{row.label}</th>
            <td className={row.isGold ? styles.goldValue : undefined}>
              {formatRupees(row.perTola)}
            </td>
            <td className={row.isGold ? styles.goldValue : undefined}>
              {formatRupees(row.perGram)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
