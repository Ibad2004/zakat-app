// Where each automatic price came from, as a line for every source and time.
// Typed prices have no line: they came from the person.
import { neededKeys, rowOrigin } from "@/lib/rates/auto/client";
import { sourceLabel } from "@/lib/rates/auto/labels";
import type { Draft } from "@/lib/draft/draft";
import styles from "./form.module.css";

export function PriceSources({ draft }: { draft: Draft }) {
  const labels = [
    ...new Set(
      neededKeys(draft).flatMap((key) => {
        const text = sourceLabel(rowOrigin(draft.prices, key));
        return text === null ? [] : [text];
      }),
    ),
  ];
  return (
    <>
      {labels.map((text) => (
        <p key={text} className={text.startsWith("International") ? styles.note : styles.muted}>
          {text}
        </p>
      ))}
    </>
  );
}
