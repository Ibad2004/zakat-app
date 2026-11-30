// What this version does not ask about yet. Delete this component, and the two
// places that use it, when issues #11 and #12 are done.
import styles from "./form.module.css";

export const NOT_COVERED = [
  "Money owed to you",
  "Shares",
  "Prize bonds",
  "Plots",
  "Committee (BC)",
  "Provident fund",
  "Debts",
  "Bank deduction",
] as const;

export function NotCovered() {
  return (
    <aside className={styles.note} aria-label="Not covered yet">
      <p>
        <strong>Not covered yet.</strong> This version does not ask about these, so your result
        can be too high or too low if any of them applies to you:
      </p>
      <ul>
        {NOT_COVERED.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </aside>
  );
}
