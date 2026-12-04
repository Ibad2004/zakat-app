// How every error looks: a red border, a light red background, red text and an
// icon. The words always say what is wrong and how to fix it, so colour is never
// the only signal. Red is used for nothing else.
import type { ReactNode } from "react";
import styles from "./form.module.css";

/** A circle with an exclamation mark. Decoration: the words carry the meaning. */
export function ErrorIcon() {
  return (
    <svg
      className={styles.errorIcon}
      aria-hidden="true"
      focusable="false"
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
    >
      <circle cx="10" cy="10" r="8.25" stroke="currentColor" strokeWidth="2" />
      <path d="M10 5.5v5.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="10" cy="14.25" r="1.25" fill="currentColor" />
    </svg>
  );
}

/**
 * A block of error text. `alert` makes screen readers read it out when it
 * appears or changes; leave it off where focus already moves to the problem.
 */
export function ErrorBox({
  id,
  alert = false,
  className,
  children,
}: {
  id?: string;
  alert?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      id={id}
      role={alert ? "alert" : undefined}
      className={className ? `${styles.errorBox} ${className}` : styles.errorBox}
    >
      <ErrorIcon />
      <div className={styles.errorBody}>{children}</div>
    </div>
  );
}
