"use client";

// The buttons on the result: Copy summary, Save as PDF and Start again, and
// Add to my calendar beside the zakat date. Nothing leaves the device: the
// summary goes to the clipboard, the PDF is the browser's own print, and the
// calendar file is saved by the browser.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { draftStore } from "@/lib/draft/store";
import { startAgain } from "@/lib/draft/startAgain";
import { buildCalendarFile, calendarFileName } from "@/lib/reminders/reminders";
import { appStorage } from "@/lib/storage/appStorage";
import { download } from "./BackupControls";
import { Button } from "./Button";
import { ConfirmPanel } from "./ConfirmPanel";
import form from "./form.module.css";
import styles from "./result.module.css";

export const COPY_MESSAGES = {
  copied: "Summary copied.",
  failed: "Copying did not work in this browser. You can select the text on the page instead.",
} as const;

export function ResultActions({ summary }: { summary: string }) {
  const router = useRouter();
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      setCopyMessage(COPY_MESSAGES.copied);
    } catch {
      setCopyMessage(COPY_MESSAGES.failed);
    }
  };

  const clear = () => {
    draftStore.update((old) => startAgain(old));
    // The last result belonged to the answers that were cleared.
    appStorage.update({ lastResult: null });
    setAsking(false);
    router.push("/calculate");
  };

  return (
    <div className={`${styles.actions} no-print`}>
      <div className={styles.buttons}>
        <Button onClick={() => void copy()}>Copy summary</Button>
        <Button variant="secondary" onClick={() => window.print()}>
          Save as PDF
        </Button>
        <Button variant="secondary" onClick={() => setAsking(true)} aria-expanded={asking}>
          Start again
        </Button>
      </div>
      <p role="status" className={form.muted}>
        {copyMessage}
      </p>
      {asking && (
        <ConfirmPanel
          question="Start again?"
          confirmLabel="Clear my answers and start again"
          onCancel={() => setAsking(false)}
          onConfirm={clear}
        >
          <p>
            This clears your money answers and your prices. Your zakat date and your reminder
            settings stay.
          </p>
        </ConfirmPanel>
      )}
    </div>
  );
}

/** Saves a calendar file with the zakat date and three alerts. No amounts are in it. */
export function CalendarButton({ date, siteAddress }: { date: string; siteAddress: string }) {
  return (
    <Button
      variant="secondary"
      className="no-print"
      onClick={() =>
        download(
          calendarFileName(date),
          buildCalendarFile(date, siteAddress, new Date()),
          "text/calendar;charset=utf-8",
        )
      }
    >
      Add to my calendar
    </Button>
  );
}
