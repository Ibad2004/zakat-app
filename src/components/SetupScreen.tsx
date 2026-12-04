"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  deriveZakatDate,
  GREGORIAN_YEARS,
  switchCalendar,
  switchDateChoice,
  syncDates,
} from "@/lib/draft/calendar";
import { dateSummary } from "@/lib/draft/dateSummary";
import type { Draft } from "@/lib/draft/draft";
import { formatGregorian, formatHijri, HIJRI_YEARS } from "@/lib/draft/hijri";
import { draftStore } from "@/lib/draft/store";
import { useDraft, useRecordVisit } from "@/lib/draft/useDraft";
import { parseHijriDate, validateSetup, zakatGregorianDate } from "@/lib/draft/validate";
import { todayLocal } from "@/lib/draft/zakatYear";
import { Button } from "./Button";
import { DateField } from "./DateField";
import { DateSummaryView } from "./DateSummaryView";
import { ErrorText, SegmentedField, TextField } from "./Field";
import { CALENDAR_MISSING, RULE_QUOTES, SETUP_WHY } from "./flow-copy";
import { BackLink, useStepForm, WhyDisclosure } from "./flow-parts";
import styles from "./form.module.css";
import { useCalendarSupported } from "./useCalendar";

/** The two ways to give the zakat date, as the large options say them. */
export const DATE_CHOICES = {
  know: "I know the date I pay zakat each year.",
  "first-owned": "I don't. I will tell you when I first owned the nisab.",
} as const;

export function SetupScreen({ fromReview }: { fromReview: boolean }) {
  const [draft, update] = useDraft();
  useRecordVisit("setup");
  const router = useRouter();
  const supported = useCalendarSupported();
  const today = todayLocal();
  const gregorian = zakatGregorianDate(draft);
  const hijri = parseHijriDate(draft.zakatDate);
  const summary = dateSummary(draft, today);
  const next = fromReview ? "/review" : "/owned";
  const calendar = draft.dateCalendar;
  const knows = draft.dateChoice === "know";
  const yearHint =
    calendar === "hijri"
      ? `A Hijri year from ${HIJRI_YEARS.min} to ${HIJRI_YEARS.max}.`
      : `A year from ${GREGORIAN_YEARS.min} to ${GREGORIAN_YEARS.max}.`;
  const [asked, setAsked] = useState(false);
  // A correction that is already set is never hidden.
  const adjusting = asked || draft.zakatDate.adjustment !== 0;

  // A zakat date worked out from the first-owned day moves on as the years pass.
  useEffect(() => {
    const current = draftStore.get();
    const derived = deriveZakatDate(current, todayLocal());
    if (JSON.stringify(derived.zakatDate) !== JSON.stringify(current.zakatDate)) {
      draftStore.update(() => derived);
    }
  }, []);

  const { errorFor, errorCount, submit } = useStepForm(
    () => validateSetup(draftStore.get(), todayLocal()),
    () => router.push(next),
  );
  // The Hijri fields follow a date typed in Gregorian, and a first-owned day
  // gives the zakat date (see calendar.ts).
  const change = (changes: Partial<Draft>) =>
    update((old) => syncDates({ ...old, ...changes }, todayLocal()));
  const typed = (hijriKey: "zakatDate" | "firstOwnedDate" | "newStartDate") => {
    const gregorianKey = {
      zakatDate: "gregorianDate",
      firstOwnedDate: "firstOwnedGregorian",
      newStartDate: "newStartGregorian",
    } as const;
    const key = calendar === "hijri" ? hijriKey : gregorianKey[hijriKey];
    return {
      calendar,
      value: draft[key],
      onChange: (changes: object) => change({ [key]: { ...draft[key], ...changes } }),
      errorFor,
    };
  };
  const prefix = (base: string) => (calendar === "hijri" ? base : `${base}g-`);
  const inCalendar = calendar === "hijri" ? "Hijri" : "Gregorian";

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
      <SegmentedField
        id="date-choice"
        label="Do you know your zakat date?"
        large
        value={draft.dateChoice}
        onChange={(choice) =>
          update((old) => syncDates(switchDateChoice(old, choice), todayLocal()))
        }
        options={[
          { value: "know", label: DATE_CHOICES.know },
          { value: "first-owned", label: DATE_CHOICES["first-owned"] },
        ]}
      />
      {supported && (
        <SegmentedField
          id="calendar"
          label="Which calendar do you want to type the date in?"
          value={calendar}
          onChange={(to) => update((old) => syncDates(switchCalendar(old, to), todayLocal()))}
          options={[
            { value: "hijri", label: "Hijri" },
            { value: "gregorian", label: "Gregorian" },
          ]}
        />
      )}
      {knows ? (
        <DateField
          id="zakat-date"
          prefix={prefix("")}
          legend={`Zakat date (${inCalendar})`}
          hint={`Enter this year's zakat date. Calculate on your zakat date and pay soon after. ${yearHint}`}
          {...typed("zakatDate")}
        />
      ) : (
        <DateField
          id="first-owned"
          prefix={prefix("first-")}
          legend={`The day you first owned the nisab (${inCalendar})`}
          hint={`The day your wealth first reached the nisab. A rough date is enough. ${yearHint}`}
          {...typed("firstOwnedDate")}
        />
      )}

      {!supported && <p className={styles.note}>{CALENDAR_MISSING}</p>}
      {knows && (
        <div role="status" className={styles.stack}>
          <p>{hijri.ok ? `Hijri date: ${formatHijri(hijri.date)}` : ""}</p>
          <p>
            {gregorian
              ? `Gregorian date: ${formatGregorian(gregorian)} (Umm al-Qura calendar)`
              : ""}
          </p>
        </div>
      )}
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

      {/* Rule 2.2. Not choosing this means the wealth did not fall to zero. */}
      <button
        type="button"
        className={styles.smallLink}
        aria-expanded={draft.wealthFellToZero === true}
        aria-controls="new-start"
        onClick={() => change({ wealthFellToZero: !draft.wealthFellToZero })}
      >
        {draft.wealthFellToZero
          ? "My wealth did not fall to zero this year"
          : "My wealth fell to zero this year"}
      </button>
      {draft.wealthFellToZero && (
        <div className={styles.stack}>
          <p className={styles.note}>
            Your zakat year restarts. Enter the new start date. The result will not give an
            amount for the old year.
          </p>
          <p className={styles.muted}>Rule 2.2: &ldquo;{RULE_QUOTES.restart}&rdquo;</p>
          <DateField
            id="new-start"
            prefix={prefix("new-")}
            legend={`New start date (${inCalendar})`}
            hint="The day your wealth again reached the nisab. A rough date is enough."
            {...typed("newStartDate")}
          />
        </div>
      )}

      <div role="status">{summary && <DateSummaryView summary={summary} />}</div>

      <WhyDisclosure why={SETUP_WHY} />

      <div className={styles.actions}>
        {errorCount > 0 && <ErrorText id="form" alert error="Check the fields marked above" />}
        <Button type="submit">
          {fromReview ? "Back to review" : "Next: what you own"}
        </Button>
      </div>
    </form>
  );
}
