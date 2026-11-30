// A placeholder until the result report (issue #8). It shows no amount.
import type { Metadata } from "next";
import Link from "next/link";
import styles from "@/components/form.module.css";

export const metadata: Metadata = { title: "Result · Zakat" };

export default function ResultPage() {
  return (
    <>
      <h1>Result</h1>
      <p>The result report is not ready yet. No zakat amount is shown here.</p>
      <p>
        <Link href="/review" className={styles.editLink}>
          Back to review
        </Link>
      </p>
    </>
  );
}
