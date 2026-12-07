"use client";

// One part of the Calculate page, as a fold: a header row that opens and closes
// it, and the part itself. Only one part is open at a time (CalculateScreen
// decides which). A folded part stays on the page, out of reach, so that its
// answers and its error messages keep their places.
import type { ReactNode } from "react";
import { Button } from "./Button";
import styles from "./fold.module.css";
import { CheckIcon, ChevronIcon } from "./Icons";

export function Fold({
  id,
  number,
  title,
  summary,
  done,
  open,
  onToggle,
  onContinue,
  onFocus,
  children,
}: {
  /** The id of the part, as in sectionId(). */
  id: string;
  number: number;
  title: string;
  /** One line shown when it is folded, such as "10 tola". */
  summary: string | null;
  done: boolean;
  open: boolean;
  onToggle: () => void;
  onContinue: () => void;
  onFocus?: () => void;
  children: ReactNode;
}) {
  const panelId = `${id}-panel`;
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      tabIndex={-1}
      className={styles.fold}
      data-fold
      data-open={open}
      data-done={done}
      onFocus={onFocus}
    >
      <h2 className={styles.heading}>
        <button
          type="button"
          id={`${id}-header`}
          className={styles.header}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
        >
          <span className={styles.badge} aria-hidden="true">
            {done ? <CheckIcon size={16} /> : number}
          </span>
          <span className={styles.titles}>
            <span id={`${id}-title`} className={styles.title}>
              {title}
            </span>
            {!open && summary && <span className={styles.summary}>{summary}</span>}
          </span>
          {done && <span className={styles.status}>Done</span>}
          {!open && done && (
            <span className={styles.edit} aria-hidden="true">
              Edit
            </span>
          )}
          <span className={styles.arrow} aria-hidden="true">
            <ChevronIcon />
          </span>
        </button>
      </h2>
      <div
        id={panelId}
        className={styles.panel}
        // Out of reach while folded: not focusable, and not read out.
        inert={!open}
        aria-hidden={!open}
      >
        <div className={styles.inner}>
          <div className={styles.body}>
            {children}
            <div className={styles.continue}>
              <Button onClick={onContinue}>Continue</Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
