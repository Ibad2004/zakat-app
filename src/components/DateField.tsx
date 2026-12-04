"use client";

// The one way a date is typed anywhere in the app: Day, Month and Year, each
// with its own label, in a group named by its legend. Month is a list of
// names. Hijri and Gregorian dates use the same three parts; the Hijri month
// names and month lengths come from the Umm al-Qura calendar (lib/draft/hijri).
// There is no browser date picker, because its colours cannot follow the app's.
import type { ReactNode } from "react";
import { gregorianMonthNames } from "@/lib/draft/calendar";
import type { DateCalendar, HijriFields } from "@/lib/draft/draft";
import { hijriMonthNames } from "@/lib/draft/hijri";
import { toLatinDigits } from "@/lib/draft/parse";
import { hijriMonthLength } from "@/lib/draft/zakatYear";
import { ErrorText } from "./Field";
import styles from "./form.module.css";
import { useCalendarSupported } from "./useCalendar";

const PARTS = ["day", "month", "year"] as const;

/** How many days the month has, for the hint under the date. Null when not known yet. */
function monthLength(calendar: DateCalendar, value: HijriFields, supported: boolean): number | null {
  const month = Number(value.month);
  const year = /^\d{4}$/.test(value.year.trim()) ? Number(value.year) : NaN;
  if (!(month >= 1 && month <= 12) || Number.isNaN(year)) return null;
  if (calendar === "gregorian") return new Date(Date.UTC(year, month, 0)).getUTCDate();
  return supported ? hijriMonthLength(year, month) : null;
}

export function DateField({
  id,
  prefix,
  legend,
  hint,
  calendar,
  value,
  onChange,
  errorFor,
}: {
  /** The group's own id, for moving focus to it. Defaults to the prefix and "date". */
  id?: string;
  /** Starts each part's id: "first-" gives first-day, first-month and first-year. */
  prefix: string;
  legend: string;
  hint?: ReactNode;
  calendar: DateCalendar;
  value: HijriFields;
  onChange: (changes: Partial<HijriFields>) => void;
  errorFor: (field: string) => string | undefined;
}) {
  const supported = useCalendarSupported();
  const hijri = calendar === "hijri";
  const names = hijri ? hijriMonthNames() : gregorianMonthNames();
  const fieldId = (part: (typeof PARTS)[number]) => `${prefix}${part}`;
  const errors = Object.fromEntries(PARTS.map((part) => [part, errorFor(fieldId(part))]));
  const days = monthLength(calendar, value, supported);
  const hintId = hint ? `${prefix}date-hint` : undefined;
  const lengthId = days !== null ? `${prefix}date-length` : undefined;

  const describedBy = (part: (typeof PARTS)[number]) =>
    [hintId, part === "day" ? lengthId : undefined, errors[part] && `${fieldId(part)}-error`]
      .filter(Boolean)
      .join(" ") || undefined;

  const common = (part: (typeof PARTS)[number]) => ({
    id: fieldId(part),
    className: styles.input,
    "aria-invalid": errors[part] ? true : undefined,
    "aria-describedby": describedBy(part),
  });

  return (
    <fieldset id={id ?? `${prefix}date`} className={`${styles.fieldset} ${styles.stack}`}>
      <legend>{legend}</legend>
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
      <div className={styles.dateParts}>
        <div className={`${styles.field} ${styles.datePart}`}>
          <label htmlFor={fieldId("day")} className={styles.label}>
            Day
          </label>
          <input
            {...common("day")}
            className={`${styles.input} tabular-nums`}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            maxLength={2}
            value={value.day}
            onChange={(event) => onChange({ day: toLatinDigits(event.target.value) })}
          />
        </div>
        <div className={`${styles.field} ${styles.dateMonth}`}>
          <label htmlFor={fieldId("month")} className={styles.label}>
            Month
          </label>
          <select
            {...common("month")}
            value={value.month}
            onChange={(event) => onChange({ month: event.target.value })}
          >
            <option value="">Choose</option>
            {names.map((name, index) => (
              <option key={name} value={String(index + 1)}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <div className={`${styles.field} ${styles.datePart}`}>
          <label htmlFor={fieldId("year")} className={styles.label}>
            {hijri ? "Year (AH)" : "Year"}
          </label>
          <input
            {...common("year")}
            className={`${styles.input} tabular-nums`}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            value={value.year}
            onChange={(event) => onChange({ year: toLatinDigits(event.target.value) })}
          />
        </div>
      </div>
      {days !== null && (
        <p id={lengthId} className={styles.hint}>
          {names[Number(value.month) - 1]} {value.year.trim()} has {days} days.
        </p>
      )}
      {PARTS.map((part) => (
        <ErrorText key={part} id={fieldId(part)} error={errors[part]} />
      ))}
    </fieldset>
  );
}
