"use client";

// The date of the prices, typed with the shared DateField. It is saved as
// before, as YYYY-MM-DD, and only once the three parts make a real date; what
// is typed until then is kept here, on the screen.
import { useState, type ReactNode } from "react";
import { gregorianFields, parseGregorianDate } from "@/lib/draft/calendar";
import type { HijriFields } from "@/lib/draft/draft";
import { DateField } from "./DateField";

const PREFIX = "price-date-";
const blank = (): HijriFields => ({ day: "", month: "", year: "" });
const partsOf = (date: string) => (/^\d{4}-\d{2}-\d{2}$/.test(date) ? gregorianFields(date) : blank());

/** The saved date for the typed parts, or "" while they are not a real date. */
const dateOf = (parts: HijriFields) => {
  const parsed = parseGregorianDate(parts, PREFIX);
  return parsed.ok ? parsed.date : "";
};

export function PriceDateField({
  date,
  onChange,
  hint,
  error,
}: {
  date: string;
  onChange: (date: string) => void;
  hint?: ReactNode;
  /** The step's message about the date, shown once the person tries to go on. */
  error?: string;
}) {
  const [parts, setParts] = useState<HijriFields>(() => partsOf(date));
  // A date set from elsewhere, such as automatic prices or a backup, is shown.
  const [shown, setShown] = useState(date);
  if (date !== shown) {
    setShown(date);
    if (date !== dateOf(parts)) setParts(partsOf(date));
  }

  // With a message to show, say which part is wrong, or show it on the day.
  const parsed = parseGregorianDate(parts, PREFIX);
  const errorFor = (field: string) => {
    if (!error) return undefined;
    if (!parsed.ok) return parsed.errors.find((found) => found.field === field)?.message;
    return field === `${PREFIX}day` ? error : undefined;
  };

  return (
    <DateField
      id="price-date"
      prefix={PREFIX}
      legend="Date of these prices"
      hint={hint}
      calendar="gregorian"
      value={parts}
      onChange={(changes) => {
        const next = { ...parts, ...changes };
        setParts(next);
        onChange(dateOf(next));
      }}
      errorFor={errorFor}
    />
  );
}
