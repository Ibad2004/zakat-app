// The frame around every page: skip link, header, main and footer. The header
// runs the full width: the name on one side, Rules & Sources and Settings on
// the other.
import Link from "next/link";
import type { ReactNode } from "react";
import type { Language } from "@/app/language";
import styles from "./AppShell.module.css";
import { BrandMark } from "./BrandMark";
import { REVIEW_NOTE } from "./review-note";

const MAIN_ID = "main";

/** The same words as the note in README.md. */
export const SCHOLAR_NOTE = REVIEW_NOTE;

export function AppShell({ language, children }: { language: Language; children: ReactNode }) {
  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href={`#${MAIN_ID}`}>
        Skip to content
      </a>
      <header className={styles.header}>
        <div className={styles.bar}>
          <div className={styles.brand}>
            {/* The name and the mark lead to the home page. */}
            <Link href="/" className={styles.homeLink}>
              <BrandMark size={28} />
              <span className={styles.name}>Zakat</span>
            </Link>
            {language === "ur" && (
              <span className={styles.name} lang="ur" dir="rtl">
                زکوٰۃ
              </span>
            )}
          </div>
          <nav aria-label="Site" className={styles.links}>
            <Link href="/rules">Rules &amp; Sources</Link>
            <Link href="/settings">Settings</Link>
          </nav>
        </div>
      </header>
      {/* tabIndex lets the skip link move focus here. */}
      <main id={MAIN_ID} tabIndex={-1} className={styles.main}>
        {children}
      </main>
      <footer className={styles.footer}>
        <p className={styles.bar}>{SCHOLAR_NOTE}</p>
      </footer>
    </div>
  );
}
