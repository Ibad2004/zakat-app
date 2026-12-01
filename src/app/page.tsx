// Home.
import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { HOW_STEPS, SPEC_COPY } from "@/components/flow-copy";
import styles from "@/components/form.module.css";
import { HomeStatus } from "@/components/HomeStatus";
import { RuleLink } from "@/components/RuleLink";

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

      <nav aria-label="More" className={styles.actions}>
        <Link href="/rules" className={styles.editLink}>
          Rules &amp; Sources
        </Link>
        <Link href="/settings" className={styles.editLink}>
          Settings
        </Link>
      </nav>
    </div>
  );
}
