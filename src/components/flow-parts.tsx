"use client";

// Pieces shared by the parts of the Calculate page.
import Link from "next/link";
import type { Why } from "./flow-copy";
import { refHref, RuleRefLink } from "./RuleLink";
import styles from "./form.module.css";

export function BackLink({ href, label = "Back" }: { href: string; label?: string }) {
  return (
    <Link href={href} className={styles.back}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none">
        <path d="M12 4 6 10l6 6" stroke="currentColor" strokeWidth="2" />
      </svg>
      <span>{label}</span>
    </Link>
  );
}

export function WhyDisclosure({ why }: { why: Why }) {
  return (
    <details className={styles.why}>
      <summary>Why?</summary>
      <p className={styles.muted}>From the rules:</p>
      {why.quotes.map((quote) => (
        <p key={quote}>&ldquo;{quote}&rdquo;</p>
      ))}
      <h3 className={styles.whyHeading}>The rule, with all its sources</h3>
      <ul>
        {why.rules.map((ref) => (
          <li key={refHref(ref)}>
            <RuleRefLink refTo={ref} />
          </li>
        ))}
      </ul>
      <h3 className={styles.whyHeading}>Sources</h3>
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
