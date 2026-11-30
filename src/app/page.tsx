// Home.
import { BackupButton, DeleteAllData, ImportBackup } from "@/components/BackupControls";
import { BrandMark } from "@/components/BrandMark";
import { HOW_STEPS, SPEC_COPY } from "@/components/flow-copy";
import styles from "@/components/form.module.css";
import { HomeStatus } from "@/components/HomeStatus";
import { RuleLink } from "@/components/RuleLink";
import { ThemeSwitch } from "@/components/ThemeSwitch";

export default function Home() {
  return (
    <div className={styles.stack}>
      <div>
        <BrandMark />
        <h1>Zakat</h1>
        <p>Calculate your zakat, the right way</p>
        <p className={styles.muted}>{SPEC_COPY["home.privacy"]}</p>
      </div>

      <HomeStatus />

      <details className={styles.why}>
        <summary>{SPEC_COPY["home.howto"]}</summary>
        <ol>
          {HOW_STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p>
          <RuleLink id="7" />
        </p>
      </details>
      <p className={styles.muted}>{SPEC_COPY["home.fiqh"]}</p>

      {/* Here until the Settings screen (issue #20). */}
      <details className={styles.why}>
        <summary>Theme and your data</summary>
        <div className={`${styles.stack} ${styles.inside}`}>
          <ThemeSwitch />
          <BackupButton />
          <ImportBackup />
          <DeleteAllData />
        </div>
      </details>
    </div>
  );
}
