"use client";

// Settings: theme, saved prices, the data on this device, Rules & Sources and About.
import Link from "next/link";
import { formatGregorian } from "@/lib/draft/hijri";
import { setPrefs } from "@/lib/prefs/prefs";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { hasTypedPrices } from "@/lib/draft/progress";
import { sectionHref } from "@/lib/draft/steps";
import { priceDateWarning } from "@/lib/draft/validate";
import { APP_VERSION } from "@/lib/storage/backup";
import { useAppData, useHydrated } from "@/lib/storage/useStorage";
import { BackupButton, DeleteAllData, ImportBackup } from "./BackupControls";
import { Card } from "./Card";
import { SPEC_COPY } from "./flow-copy";
import styles from "./form.module.css";
import { REVIEW_NOTE } from "./review-note";
import { ThemeSwitch } from "./ThemeSwitch";

function SavedPrices() {
  const hydrated = useHydrated();
  const { draft } = useAppData();
  // Nothing is said about saved prices before they have been read.
  if (!hydrated) return null;

  const date =
    draft && hasTypedPrices(draft) && /^\d{4}-\d{2}-\d{2}$/.test(draft.prices.date)
      ? draft.prices.date
      : null;
  const warning = date ? priceDateWarning(draft!) : null;

  return date ? (
    <div className={styles.stack}>
      <p>Prices saved for {formatGregorian(date)}</p>
      {warning && <p className={styles.note}>{warning}</p>}
      <Link href={sectionHref("prices")} className={styles.editLink}>
        Update prices
      </Link>
    </div>
  ) : (
    <div className={styles.stack}>
      <p>No prices saved yet.</p>
      <Link href={sectionHref("prices")} className={styles.editLink}>
        Enter prices
      </Link>
    </div>
  );
}

/** Whether the Calculate page shows the rarer situations without "More situations". */
function ShowAllOptions() {
  const { showAll } = usePrefs();
  return (
    <>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={showAll}
          aria-describedby="show-all-hint"
          onChange={(event) => setPrefs({ showAll: event.target.checked })}
        />
        Show all options
      </label>
      <p id="show-all-hint" className={styles.muted}>
        Shows Committee (BC), Provident fund and Bank took zakat with the other tiles, instead of
        under More situations.
      </p>
    </>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <Card>
      <section aria-labelledby={id} className={styles.stack}>
        <h2 id={id}>{title}</h2>
        {children}
      </section>
    </Card>
  );
}

export function SettingsScreen() {
  return (
    <div className={styles.stack}>
      <h1 className={styles.title}>Settings</h1>

      <Section id="settings-theme" title="Theme">
        <ThemeSwitch />
      </Section>

      <Section id="settings-options" title="Calculate page">
        <ShowAllOptions />
      </Section>

      <Section id="settings-language" title="Language">
        <p>Language: English only for now. Urdu with a right-to-left layout is not built yet.</p>
      </Section>

      <Section id="settings-prices" title="Saved prices">
        <SavedPrices />
      </Section>

      <Section id="settings-data" title="Your data on this device">
        <p className={styles.muted}>{SPEC_COPY["home.privacy"]}</p>
        <BackupButton />
        <ImportBackup />
        <DeleteAllData />
      </Section>

      <Section id="settings-rules" title="Rules & Sources">
        <p>Every rule the app follows, with its source.</p>
        <Link href="/rules" className={styles.editLink}>
          Rules &amp; Sources
        </Link>
      </Section>

      <Section id="settings-about" title="About">
        <p>Zakat, version {APP_VERSION}</p>
        <p>{SPEC_COPY["home.fiqh"]}</p>
        <p>{REVIEW_NOTE}</p>
      </Section>
    </div>
  );
}
