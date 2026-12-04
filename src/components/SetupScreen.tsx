"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  GREGORIAN_YEARS,
  gregorianMonthNames,
  switchCalendar,
  syncHijri,
} from "@/lib/draft/calendar";
import type { Draft, HijriFields } from "@/lib/draft/draft";
import { formatGregorian, formatHijri, hijriMonthNames, HIJRI_YEARS } from "@/lib/draft/hijri";
import { draftStore } from "@/lib/draft/store";
import { useDraft, useRecordVisit } from "@/lib/draft/useDraft";
import { parseHijriDate, validateSetup, zakatGregorianDate } from "@/lib/draft/validate";
import { Button } from "./Button";
import { ErrorText, SegmentedField, SelectField, TextField } from "./Field";
import { CALENDAR_MISSING, RULE_QUOTES, SOURCES } from "./flow-copy";
import { BackLink, useStepForm, WhyDisclosure } from "./flow-parts";
import styles from "./form.module.css";
import { useCalendarSupported } from "./useCalendar";

function HijriDateFields({
  legend,
  prefix,
  value,
  onChange,
  errorFor,
}: {
  legend: string;
  prefix: string;
  value: HijriFields;
  onChange: (changes: Partial<HijriFields>) => void;
  errorFor: (field: string) => string | undefined;
}) {
  const supported = useCalendarSupported();
  const months = hijriMonthNames();

  return (
    <fieldset className={`${styles.fieldset} ${styles.stack}`}>
      <legend>{legend}</legend>
      <TextField
        id={`${prefix}day`}
        label="Day"
        inputMode="numeric"
        value={value.day}
        onChange={(day) => onChange({ day })}
        error={errorFor(`${prefix}day`)}
      />
      <SelectField
        id={`${prefix}month`}
        label="Month"
        placeholder="Choose a month"
        value={value.month}
        onChange={(month) => onChange({ month })}
        // Without the calendar the server's names would not match the browser's.
        options={months.map((name, i) => ({
          value: String(i + 1),
          label: supported ? `${i + 1}. ${name}` : `Month ${i + 1}`,
        }))}
        error={errorFor(`${prefix}month`)}
      />
      <TextField
        id={`${prefix}year`}
        label="Year (AH)"
        hint={`A Hijri year from ${HIJRI_YEARS.min} to ${HIJRI_YEARS.max}`}
        inputMode="numeric"
        value={value.year}
        onChange={(year) => onChange({ year })}
        error={errorFor(`${prefix}year`)}
      />
    </fieldset>
  );
}

function GregorianDateFields({
  value,
  onChange,
  errorFor,
}: {
  value: HijriFields;
  onChange: (changes: Partial<HijriFields>) => void;
  errorFor: (field: string) => string | undefined;
}) {
  return (
    <fieldset className={`${styles.fieldset} ${styles.stack}`}>
      <legend>Zakat date (Gregorian)</legend>
      <TextField
        id="g-day"
        label="Day"
        inputMode="numeric"
        value={value.day}
        onChange={(day) => onChange({ day })}
        error={errorFor("g-day")}
      />
      <SelectField
        id="g-month"
        label="Month"
        placeholder="Choose a month"
        value={value.month}
        onChange={(month) => onChange({ month })}
        options={gregorianMonthNames().map((name, i) => ({
          value: String(i + 1),
          label: `${i + 1}. ${name}`,
        }))}
        error={errorFor("g-month")}
      />
      <TextField
        id="g-year"
        label="Year"
        hint={`A year from ${GREGORIAN_YEARS.min} to ${GREGORIAN_YEARS.max}`}
        inputMode="numeric"
        value={value.year}
        onChange={(year) => onChange({ year })}
        error={errorFor("g-year")}
      />
    </fieldset>
  );
}

export function SetupScreen({ fromReview }: { fromReview: boolean }) {
  const [draft, update] = useDraft();
  useRecordVisit("setup");
  const router = useRouter();
  const supported = useCalendarSupported();
  const gregorian = zakatGregorianDate(draft);
  const hijri = parseHijriDate(draft.zakatDate);
  const next = fromReview ? "/review" : "/owned";
  const typedGregorian = draft.dateCalendar === "gregorian";
  const [asked, setAsked] = useState(false);
  // A correction that is already set is never hidden.
  const adjusting = asked || draft.zakatDate.adjustment !== 0;

  const { errorFor, errorCount, submit } = useStepForm(
    () => validateSetup(draftStore.get()),
    () => router.push(next),
  );
  // The Hijri fields follow a date typed in Gregorian (see calendar.ts).
  const change = (changes: Partial<Draft>) =>
    update((old) => syncHijri({ ...old, ...changes }));

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <div className={styles.wizardTop}>
        {/* The date is the first step, so there is nothing before it. */}
        {fromReview && <BackLink href="/review" />}
      </div>
      <h1 className={styles.title}>Your zakat date</h1>
      <p>
        This app follows Hanafi rules only. Each person&rsquo;s zakat is calculated on its own.
      </p>

      <SegmentedField
        id="for-whom"
        label="Who is this for?"
        value={draft.person.forWhom}
        onChange={(forWhom) => change({ person: { ...draft.person, forWhom } })}
        options={[
          { value: "me", label: "Me" },
          { value: "family", label: "A family member" },
        ]}
      />
      <TextField
        id="person-name"
        label="Name (optional)"
        value={draft.person.name}
        onChange={(name) => change({ person: { ...draft.person, name } })}
      />

      <p>&ldquo;{RULE_QUOTES.hawl}&rdquo;</p>
      <p>
        Enter this year&rsquo;s zakat date. Calculate on your zakat date and pay soon after.
      </p>
      {supported && (
        <SegmentedField
          id="calendar"
          label="Which calendar do you want to type the date in?"
          value={draft.dateCalendar}
          onChange={(calendar) => update((old) => syncHijri(switchCalendar(old, calendar)))}
          options={[
            { value: "hijri", label: "Hijri" },
            { value: "gregorian", label: "Gregorian" },
          ]}
        />
      )}
      {typedGregorian ? (
        <GregorianDateFields
          value={draft.gregorianDate}
          onChange={(changes) => change({ gregorianDate: { ...draft.gregorianDate, ...changes } })}
          errorFor={errorFor}
        />
      ) : (
        <HijriDateFields
          legend="Zakat date (Hijri)"
          prefix=""
          value={draft.zakatDate}
          onChange={(changes) => change({ zakatDate: { ...draft.zakatDate, ...changes } })}
          errorFor={errorFor}
        />
      )}

      {!supported && <p className={styles.note}>{CALENDAR_MISSING}</p>}
      <div role="status" className={styles.stack}>
        <p>{hijri.ok ? `Hijri date: ${formatHijri(hijri.date)}` : ""}</p>
        <p>
          {gregorian
            ? `Gregorian date: ${formatGregorian(gregorian)} (Umm al-Qura calendar)`
            : ""}
        </p>
      </div>
      {supported && (
        <div className={styles.stack}>
          <button
            type="button"
            className={styles.smallLink}
            aria-expanded={adjusting}
            aria-controls="adjustment"
            onClick={() => setAsked(!asked)}
          >
            Not matching your local date? Adjust by one day
          </button>
          {adjusting && (
            <SegmentedField
              id="adjustment"
              label="Adjust the date"
              hint="Dates are converted with the Umm al-Qura calendar. If the date where you live is one day different, choose it here."
              value={draft.zakatDate.adjustment}
              onChange={(adjustment) =>
                change({ zakatDate: { ...draft.zakatDate, adjustment } })
              }
              options={[
                { value: 0, label: "Matches" },
                { value: -1, label: "One day earlier" },
                { value: 1, label: "One day later" },
              ]}
            />
          )}
        </div>
      )}

      <SegmentedField
        id="fell"
        label="Since this zakat year started, did your net wealth ever fall to zero?"
        hint={`“${RULE_QUOTES.restart}”`}
        value={draft.wealthFellToZero === null ? null : draft.wealthFellToZero ? "yes" : "no"}
        onChange={(answer) => change({ wealthFellToZero: answer === "yes" })}
        options={[
          { value: "no", label: "No" },
          { value: "yes", label: "Yes" },
        ]}
        error={errorFor("fell")}
      />
      {draft.wealthFellToZero && (
        <>
          <p className={styles.note}>
            Your zakat year restarts. Enter the new start date. The result will not give an
            amount for the old year.
          </p>
          <HijriDateFields
            legend="New start date (Hijri)"
            prefix="new-"
            value={draft.newStartDate}
            onChange={(changes) =>
              change({ newStartDate: { ...draft.newStartDate, ...changes } })
            }
            errorFor={errorFor}
          />
        </>
      )}

      <WhyDisclosure
        why={{
          rule: "2.1 and 2.2",
          quotes: [RULE_QUOTES.hawl, RULE_QUOTES.restart],
          sources: [SOURCES.hawl],
        }}
      />

      <div className={styles.actions}>
        {errorCount > 0 && <ErrorText id="form" alert error="Check the fields marked above" />}
        <Button type="submit">
          {fromReview ? "Back to review" : "Next: what you own"}
        </Button>
      </div>
    </form>
  );
}
