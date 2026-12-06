// Home.
import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { HOW_STEPS, SPEC_COPY } from "@/components/flow-copy";
import styles from "@/components/form.module.css";
import home from "@/components/home.module.css";
import { HomeStatus } from "@/components/HomeStatus";
import { RuleLink } from "@/components/RuleLink";

export default function Home() {
  return (
    // On wide screens the introduction is on the left, and what is saved and the
    // main action on the right.
    <div className={home.home} data-wide>
      <div className={home.head}>
        <BrandMark />
        <h1>Zakat</h1>
        <p>Calculate your zakat, the right way</p>
        <p className={styles.muted}>{SPEC_COPY["home.privacy"]}</p>
      </div>

      <div className={home.status}>
        <HomeStatus />
      </div>

      <div className={`${home.more} ${styles.stack}`}>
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
    </div>
  );
}
