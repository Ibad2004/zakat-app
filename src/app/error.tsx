"use client";

// Shown when a page fails while it is running. What you entered is kept on
// this device, so it is not lost.
import Link from "next/link";
import { Button } from "@/components/Button";
import { ErrorBox } from "@/components/ErrorBox";
import styles from "@/components/form.module.css";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className={styles.stack} role="alert">
      <h1 className={styles.title}>Something went wrong</h1>
      <ErrorBox>
        <p>
          The page could not be shown. What you entered is kept on this device and has not been
          lost. Try again, or go back to the home page.
        </p>
      </ErrorBox>
      <div className={styles.actions}>
        <Button onClick={reset}>Try again</Button>
        <Link href="/" className={styles.editLink}>
          Go to the home page
        </Link>
      </div>
    </div>
  );
}
