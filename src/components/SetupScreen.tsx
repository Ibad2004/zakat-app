"use client";

import { useRouter } from "next/navigation";
import type { Draft, HijriFields } from "@/lib/draft/draft";
import { formatGregorian, hijriMonthNames, HIJRI_YEARS } from "@/lib/draft/hijri";
import { inSentence, stepHref, STEPS } from "@/lib/draft/steps";
import { draftStore } from "@/lib/draft/store";
import { useDraft } from "@/lib/draft/useDraft";
import { validateSetup, zakatGregorianDate } from "@/lib/draft/validate";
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

export function SetupScreen({ fromReview }: { fromReview: boolean }) {
  const [draft, update] = useDraft();
  const router = useRouter();
  const supported = useCalendarSupported();
  const gregorian = zakatGregorianDate(draft);
  const next = fromReview ? "/review" : stepHref(STEPS[0].id);

  const { errorFor, errorCount, submit } = useStepForm(
    () => validateSetup(draftStore.get()),
    () => router.push(next),
  );
  const change = (changes: Partial<Draft>) => update((old) => ({ ...old, ...changes }));

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <div className={styles.wizardTop}>
        <BackLink href={fromReview ? "/review" : "/"} />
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
      <HijriDateFields
        legend="Zakat date (Hijri)"
        prefix=""
        value={draft.zakatDate}
        onChange={(changes) => change({ zakatDate: { ...draft.zakatDate, ...changes } })}
        errorFor={errorFor}
      />

      {!supported && <p className={styles.note}>{CALENDAR_MISSING}</p>}
      <p role="status">
        {gregorian
          ? `Gregorian date: ${formatGregorian(gregorian)} (Umm al-Qura calendar)`
          : ""}
      </p>
      {supported && (
        <SegmentedField
          id="adjustment"
          label="Moon sighting correction"
          hint="Dates are converted with the Umm al-Qura calendar. If your local moon sighting differs, move the Gregorian date by one day."
          value={draft.zakatDate.adjustment}
          onChange={(adjustment) => change({ zakatDate: { ...draft.zakatDate, adjustment } })}
          options={[
            { value: -1, label: "One day earlier" },
            { value: 0, label: "No change" },
            { value: 1, label: "One day later" },
          ]}
        />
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
        {errorCount > 0 && <ErrorText id="form" error="Check the fields marked above" />}
        <Button type="submit">
          {fromReview ? "Back to review" : `Next: ${inSentence(STEPS[0].topic)}`}
        </Button>
      </div>
    </form>
  );
}
