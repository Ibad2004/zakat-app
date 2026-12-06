// The frame around every page: skip link, top bar, main and footer. The top bar
// runs the full width: the mark and the name on one side, and two outlined
// buttons, Rules and sources and Settings, on the other.
import Link from "next/link";
import type { ReactNode } from "react";
import type { Language } from "@/app/language";
import styles from "./AppShell.module.css";
import { BrandMark } from "./BrandMark";
import { BookIcon, GearIcon } from "./Icons";
import { REVIEW_NOTE } from "./review-note";
import { SavedNote } from "./SavedNote";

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
          <div className={styles.end}>
            <SavedNote />
            <nav aria-label="Site" className={styles.links}>
              {/* On a narrow screen only the icon shows; the name is still read out. */}
              <Link href="/rules" className={styles.iconLink}>
                <BookIcon />
                <span className={styles.linkText}>Rules and sources</span>
              </Link>
              <Link href="/settings" className={styles.iconLink}>
                <GearIcon />
                <span className={styles.linkText}>Settings</span>
              </Link>
            </nav>
          </div>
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
