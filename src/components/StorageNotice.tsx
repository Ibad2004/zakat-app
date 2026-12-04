"use client";

// Says in plain words when saving does not work.
import { useState } from "react";
import { appStorage, type StorageStatus } from "@/lib/storage/appStorage";
import { useStorageStatus } from "@/lib/storage/useStorage";
import { Button } from "./Button";
import { ConfirmPanel } from "./ConfirmPanel";
import { ErrorBox } from "./ErrorBox";
import styles from "./form.module.css";

const KEPT =
  "It has been left as it is, and the app has started fresh. Nothing new will be saved until you delete it or import a backup.";

export const STORAGE_MESSAGES: Record<Exclude<StorageStatus, "ok">, string> = {
  unavailable:
    "This browser is not letting the app save. You can keep going, but what you enter may be lost when you close or reload the page.",
  full: "The app could not save because the storage on this device is full. You can keep going, but recent changes may be lost when you close or reload the page.",
  unreadable: `The data saved on this device could not be read. ${KEPT}`,
  "other-version": `The data saved on this device was made by a different version of the app. ${KEPT}`,
};

export function StorageNotice() {
  const status = useStorageStatus();
  const [asking, setAsking] = useState(false);
  const blocked = status === "unreadable" || status === "other-version";

  return (
    // The region is always there, so that a new message is announced at once.
    <div role="alert">
      {status !== "ok" && (
        <ErrorBox className={styles.notice}>
          <p>{STORAGE_MESSAGES[status]}</p>
          {blocked &&
            (asking ? (
              <ConfirmPanel
                question="Delete the data that could not be read?"
                confirmLabel="Delete it"
                onCancel={() => setAsking(false)}
                onConfirm={() => {
                  appStorage.discardUnreadable();
                  setAsking(false);
                }}
              />
            ) : (
              <Button variant="secondary" onClick={() => setAsking(true)}>
                Delete the unreadable data
              </Button>
            ))}
        </ErrorBox>
      )}
    </div>
  );
}
