"use client";

import { useRouter } from "next/navigation";
import { useState, type ComponentType } from "react";
import type { AssetStepId } from "@/lib/draft/draft";
import { clearStepData, flowSteps, numberedFlow } from "@/lib/draft/flow";
import { findStep, inSentence, stepHref, type StepId } from "@/lib/draft/steps";
import { draftStore } from "@/lib/draft/store";
import { useDraft } from "@/lib/draft/useDraft";
import { hasEntries, saidNone, validateStep } from "@/lib/draft/validate";
import {
  BankStep,
  CashStep,
  GoldStep,
  SilverStep,
  StockStep,
  type StepProps,
} from "./AssetSteps";
import {
  BankDeductionStep,
  CommitteeStep,
  DebtsStep,
  ProvidentFundStep,
} from "./CommitteeDebtSteps";
import { MoneyOwedStep, PlotsStep, SharesStep } from "./InvestmentSteps";
import { Button } from "./Button";
import { ConfirmPanel } from "./ConfirmPanel";
import { ErrorText } from "./Field";
import { STEP_COPY } from "./flow-copy";
import { useStepForm, WhyDisclosure, WizardHeader } from "./flow-parts";
import styles from "./form.module.css";
import { PricesStep } from "./PricesStep";
import { ZakatSoFar } from "./ZakatSoFar";

const BODIES: Record<StepId, ComponentType<StepProps>> = {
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
  prices: PricesStep,
};

export function WizardScreen({ stepId, fromReview }: { stepId: StepId; fromReview: boolean }) {
  const [draft] = useDraft();
  const router = useRouter();

  const [skipping, setSkipping] = useState(false);

  // Only the ticked forms are in the flow, then the prices.
  const flow = flowSteps(draft, stepId);
  const numbered = numberedFlow(draft, stepId);
  const index = flow.findIndex((step) => step.id === stepId);
  const step = findStep(stepId)!;
  const previous = flow[index - 1];
  const following = flow[index + 1];

  // From the review screen, both directions lead back to it. Before the person has
  // ticked anything, the first form goes back to the date.
  const firstBack = draft.owned === null ? "/setup" : "/owned";
  const back = fromReview ? "/review" : previous ? stepHref(previous.id) : firstBack;
  const next = fromReview || !following ? "/review" : stepHref(following.id);
  const nextLabel =
    next === "/review"
      ? fromReview
        ? "Back to review"
        : "Next: review"
      : `Next: ${inSentence(following.topic)}`;

  const { errorFor, errorCount, submit } = useStepForm(
    () => validateStep(draftStore.get(), stepId),
    () => router.push(next),
  );

  const { title, skip, why } = STEP_COPY[stepId];
  const Body = BODIES[stepId];
  const asset = stepId === "prices" ? null : (stepId as AssetStepId);
  const hasData = asset !== null && hasEntries(draft, asset);

  // Skipping a form that holds entries removes them, so it asks first.
  const skipForm = () => {
    if (asset === null) return;
    draftStore.update((old) => {
      const cleared = clearStepData(old, asset);
      return { ...cleared, none: { ...cleared.none, [asset]: true } };
    });
    router.push(next);
  };

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <WizardHeader
        back={back}
        number={stepId === "prices" ? null : numbered.findIndex((item) => item.id === stepId) + 1}
        count={numbered.length}
        topic={step.topic}
      />
      <h1 className={styles.title}>{title}</h1>
      <Body draft={draft} errorFor={errorFor} />
      <WhyDisclosure why={why} />

      <div className={styles.actions}>
        {errorCount > 0 && <ErrorText id="form" error="Check the fields marked above" />}
        {asset !== null && saidNone(draft, asset) && (
          <p className={styles.muted}>You chose: {skip}</p>
        )}
        {asset !== null && !hasData && (
          <Button variant="secondary" onClick={skipForm}>
            {skip}
          </Button>
        )}
        {asset !== null && hasData && !skipping && (
          <Button variant="secondary" onClick={() => setSkipping(true)}>
            Skip this form
          </Button>
        )}
        {skipping && (
          <ConfirmPanel
            question="Skip this form?"
            confirmLabel="Skip and remove my entries"
            onCancel={() => setSkipping(false)}
            onConfirm={skipForm}
          >
            <p>Nothing from this form will be counted. The entries you made here are removed.</p>
          </ConfirmPanel>
        )}
        <Button type="submit">{nextLabel}</Button>
      </div>
      <ZakatSoFar />
    </form>
  );
}
