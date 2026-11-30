import type { ReactNode } from "react";
import styles from "./VisuallyHidden.module.css";

/** Hidden on screen and still read by screen readers. */
export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className={styles.hidden}>{children}</span>;
}
