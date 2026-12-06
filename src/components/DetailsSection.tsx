"use client";

// "Your details" on the Calculate page: the forms of the ticked tiles, in order,
// under small group headings. Each form keeps its own fields, running totals,
// "Why?" note and Skip.
import { useState, type ComponentType } from "react";
import type { AssetStepId, Draft } from "@/lib/draft/draft";
import { clearStepData, FORM_GROUPS } from "@/lib/draft/flow";
import { addButtonId, pageForms } from "@/lib/draft/pageCheck";
import { findStep, inSentence, sectionId } from "@/lib/draft/steps";
import { draftStore } from "@/lib/draft/store";
import { hasEntries, saidNone } from "@/lib/draft/validate";
import {
  AddIdContext,
  BankStep,
  CashStep,
  GoldStep,
  SilverStep,
  StockStep,
  type StepProps,
} from "./AssetSteps";
import { Button } from "./Button";
import {
  BankDeductionStep,
  CommitteeStep,
  DebtsStep,
  ProvidentFundStep,
} from "./CommitteeDebtSteps";
import { ConfirmPanel } from "./ConfirmPanel";
import { STEP_COPY } from "./flow-copy";
import { WhyDisclosure } from "./flow-parts";
import styles from "./form.module.css";
import { MoneyOwedStep, PlotsStep, SharesStep } from "./InvestmentSteps";
import { VisuallyHidden } from "./VisuallyHidden";

const BODIES: Record<AssetStepId, ComponentType<StepProps>> = {
  cash: CashStep,
  bank: BankStep,
  gold: GoldStep,
  silver: SilverStep,
  "business-stock": StockStep,
  "money-owed": MoneyOwedStep,
  shares: SharesStep,
  plots: PlotsStep,
  committee: CommitteeStep,
  "provident-fund": ProvidentFundStep,
  debts: DebtsStep,
  "bank-deduction": BankDeductionStep,
};

/** Skipping a form empties it and records that the person has none. */
export function skipForm(step: AssetStepId) {
  draftStore.update((old) => {
    const cleared = clearStepData(old, step);
    return { ...cleared, none: { ...cleared.none, [step]: true } };
  });
}

function FormPart({ step, draft, errorFor }: { step: AssetStepId } & StepProps) {
  const [asking, setAsking] = useState(false);
  const { title, skip, why } = STEP_COPY[step];
  const topic = findStep(step)!.topic;
  const Body = BODIES[step];
  const hasData = hasEntries(draft, step);
  const skipped = saidNone(draft, step);
  const titleId = `${sectionId(step)}-title`;
  // The checks name the add button "add"; on this page it is the form's own.
  const scoped = (field: string) => errorFor(field === "add" ? addButtonId(step) : field);

  return (
    <section
      id={sectionId(step)}
      aria-labelledby={titleId}
      className={`${styles.formPart} ${styles.stack}`}
      tabIndex={-1}
      onFocus={() => draftStore.visit(step)}
    >
      <div className={styles.partHead}>
        <h4 id={titleId}>{title}</h4>
        {!skipped && !asking && (
          // Skipping a form that holds entries removes them, so it asks first.
          <Button
            variant="secondary"
            onClick={hasData ? () => setAsking(true) : () => skipForm(step)}
          >
            Skip <VisuallyHidden>{inSentence(topic)}</VisuallyHidden>
          </Button>
        )}
      </div>
      {asking && (
        <ConfirmPanel
          question="Skip this form?"
          confirmLabel="Skip and remove my entries"
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            skipForm(step);
            setAsking(false);
          }}
        >
          <p>Your entries here will be removed.</p>
        </ConfirmPanel>
      )}
      {skipped ? (
        <div className={styles.skipped}>
          <p className={styles.muted}>You skipped this form: {skip}.</p>
          <button
            type="button"
            className={styles.smallLink}
            onClick={() =>
              draftStore.update((old) => ({ ...old, none: { ...old.none, [step]: false } }))
            }
          >
            Fill in {inSentence(topic)} after all
          </button>
        </div>
      ) : (
        <AddIdContext.Provider value={addButtonId(step)}>
          <Body draft={draft} errorFor={scoped} />
        </AddIdContext.Provider>
      )}
      <WhyDisclosure why={why} />
    </section>
  );
}

export function DetailsSection({ draft, errorFor }: StepProps & { draft: Draft }) {
  const forms = pageForms(draft);
  if (forms.length === 0) {
    return (
      <p className={styles.muted}>
        Tick what you own above, and the questions about it appear here.
      </p>
    );
  }
  return (
    <>
      {FORM_GROUPS.map((group) => {
        const steps = group.steps.filter((step) => forms.includes(step));
        if (steps.length === 0) return null;
        return (
          <div key={group.title} className={styles.formGroup}>
            <h3 className={styles.groupTitle}>{group.title}</h3>
            {steps.map((step) => (
              <FormPart key={step} step={step} draft={draft} errorFor={errorFor} />
            ))}
          </div>
        );
      })}
    </>
  );
}
