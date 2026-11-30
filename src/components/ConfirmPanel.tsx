"use client";

// Asks before anything is thrown away. Focus moves to the question.
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "./Button";
import styles from "./form.module.css";

export function ConfirmPanel({
  question,
  children,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  question: string;
  children?: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => panel.current?.focus(), []);

  return (
    <div
      ref={panel}
      tabIndex={-1}
      role="group"
      aria-labelledby={id}
      className={`${styles.confirm} ${styles.stack}`}
    >
      <p id={id}>
        <strong>{question}</strong>
      </p>
      {children}
      <Button variant="secondary" onClick={onCancel}>
        Cancel
      </Button>
      <Button onClick={onConfirm}>{confirmLabel}</Button>
    </div>
  );
}
