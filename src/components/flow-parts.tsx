"use client";

// Pieces shared by the setup and wizard screens.
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import type { FieldError } from "@/lib/draft/validate";
import { focusField } from "./Field";
import type { Why } from "./flow-copy";
import styles from "./form.module.css";

/**
 * Errors appear after the first try to continue, then update as the person
 * types. A failed try moves focus to the first field with an error.
 */
export function useStepForm(validate: () => FieldError[], proceed: () => void) {
  const [attempted, setAttempted] = useState(false);
  const errors = attempted ? validate() : [];

  return {
    errorFor: (field: string) => errors.find((error) => error.field === field)?.message,
    errorCount: errors.length,
    submit(event: FormEvent) {
      event.preventDefault();
      const found = validate();
      if (found.length === 0) return proceed();
      // Render the messages first, so they are read when focus arrives.
      flushSync(() => setAttempted(true));
      focusField(found[0].field);
    },
  };
}

export function BackLink({ href }: { href: string }) {
  return (
    <Link href={href} className={styles.back}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none">
        <path d="M12 4 6 10l6 6" stroke="currentColor" strokeWidth="2" />
      </svg>
      <span>Back</span>
    </Link>
  );
}

export function WizardHeader({
  back,
  number,
  count,
  topic,
}: {
  back: string;
  /** Null for a screen after the numbered steps. */
  number: number | null;
  count: number;
  topic: string;
}) {
  return (
    <div className={styles.wizardHeader}>
      <div className={styles.wizardTop}>
        <BackLink href={back} />
        <p>{number === null ? topic : `Step ${number} of ${count}: ${topic}`}</p>
      </div>
      {/* The text above says the same, so the bar is decorative. */}
      <div className={styles.progress} aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <span key={i} data-done={number === null || i < number} />
        ))}
      </div>
    </div>
  );
}

export function WhyDisclosure({ why }: { why: Why }) {
  return (
    <details className={styles.why}>
      <summary>Why?</summary>
      <p className={styles.muted}>From the rules, section or rule {why.rule}:</p>
      {why.quotes.map((quote) => (
        <p key={quote}>&ldquo;{quote}&rdquo;</p>
      ))}
      <ul>
        {why.sources.map((source) => (
          <li key={source.url}>
            <a href={source.url} target="_blank" rel="noreferrer">
              {source.name}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
