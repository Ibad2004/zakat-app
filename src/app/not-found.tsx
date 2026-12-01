import type { Metadata } from "next";
import Link from "next/link";
import styles from "@/components/form.module.css";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className={styles.stack}>
      <h1 className={styles.title}>This page does not exist</h1>
      <p>The address may be wrong, or the page may have been moved.</p>
      <Link href="/" className={styles.startLink}>
        Go to the home page
      </Link>
    </div>
  );
}
