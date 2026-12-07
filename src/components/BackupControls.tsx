"use client";

// Save a backup file, bring one back, and delete everything.
import { useRef, useState, type ChangeEvent } from "react";
import { formatGregorian } from "@/lib/draft/hijri";
import { appStorage, deleteAllData } from "@/lib/storage/appStorage";
import {
  backupFileName,
  buildBackup,
  readBackupFile,
  type Backup,
} from "@/lib/storage/backup";
import { localDate } from "@/lib/storage/result";
import type { AppData } from "@/lib/storage/schema";
import { useAppData } from "@/lib/storage/useStorage";
import { Button } from "./Button";
import { ConfirmPanel } from "./ConfirmPanel";
import { ErrorBox } from "./ErrorBox";
import { SPEC_COPY } from "./flow-copy";
import styles from "./form.module.css";

/** Saves text as a file on the device. Nothing is sent anywhere. */
export function download(name: string, text: string, type = "application/json") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export function BackupButton() {
  const data = useAppData();
  const empty = data.draft === null && data.lastResult === null;

  return (
    <div>
      <Button
        variant="secondary"
        disabled={empty}
        onClick={() => {
          const now = new Date();
          download(backupFileName(localDate(now)), buildBackup(appStorage.get(), now));
        }}
      >
        {SPEC_COPY["action.backup"]}
      </Button>
      {empty && <p className={styles.muted}>There is nothing to back up yet.</p>}
    </div>
  );
}

/** What a set of data holds, so the person can see what would be replaced. */
export function describeData({ draft, lastResult }: AppData): string[] {
  if (draft === null && lastResult === null) return ["Nothing saved"];
  const lines: string[] = [];
  if (draft) {
    lines.push(
      draft.cash.trim() ? "Cash entered" : "No cash entered",
      `Bank accounts: ${draft.bankAccounts.length}`,
      `Gold items: ${draft.goldItems.length}`,
      `Business stock entries: ${draft.stockItems.length}`,
      `Money owed to you: ${draft.moneyOwed.length}`,
      `Shares and prize bonds: ${draft.shares.length + draft.prizeBonds.length}`,
      `Plots: ${draft.plots.length}`,
      `Committees: ${draft.committees.length}`,
      `Provident funds: ${draft.providentFunds.length}`,
      `Debts: ${draft.dueDebts.length + draft.loans.length}`,
      draft.bankDeduction.trim() ? "Bank deduction entered" : "No bank deduction entered",
      draft.prices.date ? `Prices dated ${draft.prices.date}` : "No price date",
    );
  }
  lines.push(
    lastResult
      ? `Last result calculated on ${formatGregorian(lastResult.calculatedOn)}`
      : "No result",
  );
  return lines;
}

/** What happened, read out when it changes. A failure is shown as an error. */
type Outcome = { text: string; error: boolean; fix?: string };
const NONE: Outcome = { text: "", error: false };

function OutcomeMessage({ outcome }: { outcome: Outcome }) {
  // Both regions are always there, so that a new message is announced.
  return (
    <>
      <div role="status">{!outcome.error && outcome.text && <p>{outcome.text}</p>}</div>
      <div role="alert">
        {outcome.error && (
          <ErrorBox>
            <p>{outcome.text}</p>
            {outcome.fix && <p>{outcome.fix}</p>}
          </ErrorBox>
        )}
      </div>
    </>
  );
}

function Description({ title, data }: { title: string; data: AppData }) {
  return (
    <div>
      <p>{title}</p>
      <ul>
        {describeData(data).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </div>
  );
}

export function ImportBackup() {
  const data = useAppData();
  const input = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<Backup | null>(null);
  const [message, setMessage] = useState<Outcome>(NONE);

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // So that choosing the same file again is noticed.
    event.target.value = "";
    if (!file) return;
    setChosen(null);
    setMessage(NONE);
    const result = await readBackupFile(file);
    if (result.ok) setChosen(result.backup);
    else
      setMessage({
        text: result.message,
        error: true,
        fix: "Choose a backup file that this app saved, with a name ending in .json.",
      });
  }

  return (
    <div className={styles.stack}>
      <div className={styles.field}>
        <label htmlFor="import-file" className={styles.label}>
          Import a backup file
        </label>
        <input
          ref={input}
          id="import-file"
          className={styles.input}
          type="file"
          accept=".json,application/json"
          aria-invalid={message.error ? true : undefined}
          onChange={choose}
        />
      </div>
      <OutcomeMessage outcome={message} />
      {chosen && (
        <ConfirmPanel
          question="Replace what is saved on this device with this backup?"
          confirmLabel="Replace"
          onCancel={() => {
            setChosen(null);
            input.current?.focus();
          }}
          onConfirm={() => {
            appStorage.replace({ draft: chosen.draft, lastResult: chosen.lastResult });
            setChosen(null);
            setMessage({ text: "The backup was imported.", error: false });
            input.current?.focus();
          }}
        >
          <Description title="This will be replaced:" data={data} />
          <Description
            title={`With the backup made on ${formatGregorian(chosen.exportedAt.slice(0, 10))}:`}
            data={chosen}
          />
        </ConfirmPanel>
      )}
    </div>
  );
}

/** The Settings screen (issue #20) will place this. */
export function DeleteAllData() {
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState<Outcome>(NONE);

  return (
    <div className={styles.stack}>
      {asking ? (
        <ConfirmPanel
          question="Delete all data on this device?"
          confirmLabel="Delete everything"
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setMessage(
              deleteAllData()
                ? { text: "All data on this device was deleted.", error: false }
                : {
                    text: "The data could not be deleted, because the browser is not letting the app change it.",
                    error: true,
                    fix: "Allow this site to store data in the browser's settings, then try again.",
                  },
            );
            setAsking(false);
          }}
        >
          <p>
            This removes your entries, prices, last result and theme choice. It cannot be undone.
            Backup files you saved are not touched.
          </p>
        </ConfirmPanel>
      ) : (
        <Button
          variant="secondary"
          onClick={() => {
            setMessage(NONE);
            setAsking(true);
          }}
        >
          Delete all data on this device
        </Button>
      )}
      <OutcomeMessage outcome={message} />
    </div>
  );
}
