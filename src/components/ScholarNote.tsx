// An open point from section 9, shown where the person enters what it affects.
// The question and what the app does are the rules engine's own words.
import { DEFAULT_OPTIONS } from "@/lib/zakat/calculate";
import { emptyEngineInput } from "@/lib/draft/emptyEngineInput";
import { listOpenPoints } from "@/lib/zakat/open-points";
import type { OpenPointId } from "@/lib/zakat/types";
import styles from "./form.module.css";
import { RuleLink } from "./RuleLink";

export function openPoint(id: OpenPointId) {
  return listOpenPoints(emptyEngineInput(), DEFAULT_OPTIONS).find((point) => point.id === id)!;
}

export function ScholarNote({ id }: { id: OpenPointId }) {
  const point = openPoint(id);
  return (
    <aside className={styles.note} aria-label={`Ask your scholar: ${point.question}`}>
      <p>
        <strong>Ask your scholar.</strong> {point.question}
      </p>
      <p>What this app does: {point.applied}</p>
      <RuleLink id={point.ruleId} className={styles.noteLink} />
    </aside>
  );
}
