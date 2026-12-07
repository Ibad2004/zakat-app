// Inputs with a visible label, and a hint and error tied to them.
import type { ReactNode } from "react";
import { toLatinDigits } from "@/lib/draft/parse";
import { ErrorIcon } from "./ErrorBox";
import styles from "./form.module.css";

interface Described {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
}

const describedBy = ({ id, hint, error }: Omit<Described, "label">) =>
  [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

function Hint({ id, hint }: { id: string; hint?: ReactNode }) {
  if (!hint) return null;
  return (
    <p id={`${id}-hint`} className={styles.hint}>
      {hint}
    </p>
  );
}

/**
 * A field's error, in red with an icon, tied to the field by aria-describedby.
 * `alert` is for a message about the whole form, which screen readers read out
 * as soon as it appears.
 */
export function ErrorText({ id, error, alert = false }: { id: string; error?: string; alert?: boolean }) {
  if (!error) return null;
  return (
    <p id={`${id}-error`} className={styles.error} role={alert ? "alert" : undefined}>
      <ErrorIcon />
      <span>{error}</span>
    </p>
  );
}

export function TextField({
  value,
  onChange,
  inputMode,
  type = "text",
  focusOnShow = false,
  ...described
}: Described & {
  value: string;
  onChange: (value: string) => void;
  inputMode?: "decimal" | "numeric";
  /** Dates use DateField: there is no browser date picker in the app. */
  type?: "text";
  /** For a field that appears because the person asked for it, such as after pressing an edit button. */
  focusOnShow?: boolean;
}) {
  const { id, label, hint, error } = described;
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <Hint id={id} hint={hint} />
      <input
        id={id}
        className={inputMode ? `${styles.input} tabular-nums` : styles.input}
        type={type}
        inputMode={inputMode}
        autoComplete="off"
        autoFocus={focusOnShow}
        maxLength={200}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(described)}
        // Urdu digits are shown as Latin digits as they are typed.
        onChange={(event) =>
          onChange(inputMode ? toLatinDigits(event.target.value) : event.target.value)
        }
      />
      <ErrorText id={id} error={error} />
    </div>
  );
}

export function SelectField({
  value,
  onChange,
  options,
  placeholder,
  ...described
}: Described & {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder: string;
}) {
  const { id, label, hint, error } = described;
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <Hint id={id} hint={hint} />
      <select
        id={id}
        className={styles.input}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(described)}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ErrorText id={id} error={error} />
    </div>
  );
}

/** The spec's segmented control: buttons with aria-pressed in a labelled group. */
export function SegmentedField<Value extends string | number>({
  value,
  onChange,
  options,
  large = false,
  ...described
}: Described & {
  value: Value | null;
  onChange: (value: Value) => void;
  options: { value: Value; label: string }[];
  /** Big options, one under another, for a question that matters more. */
  large?: boolean;
}) {
  const { id, label, hint, error } = described;
  return (
    <div className={styles.field}>
      <span id={`${id}-label`} className={styles.label}>
        {label}
      </span>
      <Hint id={id} hint={hint} />
      <div
        id={id}
        role="group"
        className={large ? `${styles.segments} ${styles.large}` : styles.segments}
        aria-labelledby={`${id}-label`}
        aria-describedby={describedBy(described)}
        // A group cannot carry aria-invalid; the error is in its description.
        data-invalid={error ? true : undefined}
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={styles.segment}
            aria-pressed={value === option.value}
            // Repeated here because not every screen reader reads a group's description.
            aria-describedby={describedBy(described)}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <ErrorText id={id} error={error} />
    </div>
  );
}

/** Moves focus to a control, or to the first button inside a group. */
export function focusField(id: string, options?: FocusOptions): void {
  const element = document.getElementById(id);
  const target = element?.matches("input, select, button")
    ? element
    : (element?.querySelector<HTMLElement>("input, select, button") ?? element);
  target?.focus(options);
}

/** The event that asks a folded part of the Calculate page to open. */
export const OPEN_FOLD_EVENT = "zakat-open-fold";

/**
 * Scrolls a control into view, smoothly unless the person asked for less motion,
 * and moves focus to it. For a problem further up or down a long page. A control
 * inside a folded part opens that part first.
 */
export function goToField(id: string): void {
  const element = document.getElementById(id);
  if (!element) return;
  const fold = element.closest<HTMLElement>("[data-fold]");
  if (fold && fold.dataset.open !== "true") {
    fold.dispatchEvent(new CustomEvent(OPEN_FOLD_EVENT, { bubbles: true }));
  }
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
  // jsdom has no scrollIntoView.
  element.scrollIntoView?.({ behavior: still ? "auto" : "smooth", block: "center" });
  focusField(id, { preventScroll: true });
}
