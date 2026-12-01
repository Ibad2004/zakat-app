// The frame around every page: skip link, header, main and footer.
import Link from "next/link";
import type { ReactNode } from "react";
import type { Language } from "@/app/language";
import styles from "./AppShell.module.css";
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
        <span className={styles.name}>Zakat</span>
        {language === "ur" && (
          <span className={styles.name} lang="ur" dir="rtl">
            زکوٰۃ
          </span>
        )}
      </header>
      {/* tabIndex lets the skip link move focus here. */}
      <main id={MAIN_ID} tabIndex={-1} className={styles.main}>
        {children}
      </main>
      <footer className={styles.footer}>
        <p>{SCHOLAR_NOTE}</p>
        <nav aria-label="More" className={styles.footerLinks}>
          <Link href="/rules">Rules &amp; Sources</Link>
          <Link href="/settings">Settings</Link>
        </nav>
      </footer>
    </div>
  );
}
