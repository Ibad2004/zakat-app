"use client";

// The main actions in the Home hero. Someone with saved answers is welcomed
// back and can continue where they were.
import Link from "next/link";
import { continueHref, hasEnteredAnything } from "@/lib/draft/progress";
import { useAppData, useHydrated } from "@/lib/storage/useStorage";
import styles from "./home.module.css";

export function HomeActions() {
  const hydrated = useHydrated();
  const { draft } = useAppData();
  const started = hydrated && hasEnteredAnything(draft);

  return (
    <div className={styles.actions}>
      {started && <p className={styles.welcome}>Welcome back. Your answers are saved on this device.</p>}
      <div className={styles.buttons}>
        {started ? (
          <Link href={continueHref(draft!)} className={styles.gold}>
            Continue
          </Link>
        ) : (
          <Link href="/calculate" className={styles.gold}>
            Start
          </Link>
        )}
        <Link href="/rules" className={styles.outline}>
          Read the rules
        </Link>
      </div>
    </div>
  );
}
