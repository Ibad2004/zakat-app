"use client";

// Committee (BC), provident fund, debts and the bank deduction (sections 3 to 6).
import { formatRupees } from "@/lib/draft/format";
import { parseRupees } from "@/lib/draft/parse";
import {
  committeeAmounts,
  hasExcess,
  instalmentCap,
  parseInstalmentCount,
} from "@/lib/draft/validate";
import { FREQUENCIES, type Frequency, type LoanDraft } from "@/lib/draft/draft";
import { DEFAULT_OPTIONS } from "@/lib/zakat/calculate";
import { longTermSubtraction } from "@/lib/zakat/debts";
import { sumPaisas } from "@/lib/zakat/money";
import { change, totalPaisas, type StepProps } from "./AssetSteps";
import { SegmentedField, TextField } from "./Field";
import { RULE_QUOTES } from "./flow-copy";
import styles from "./form.module.css";
import { ItemList } from "./ItemList";
import { ScholarNote } from "./ScholarNote";

const rupeeTotal = (texts: string[]) => formatRupees(totalPaisas(texts));

const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
] as const;

const asChoice = (value: boolean | null) => (value === null ? null : value ? "yes" : "no");

export function CommitteeStep({ draft, errorFor }: StepProps) {
  return (
    <div className={styles.stack}>
      <p className={styles.muted}>
        For each committee, enter what you have paid in so far and what you have received from
        it.
      </p>
      <ItemList
        draft={draft}
        step="committee"
        list="committees"
        blank={(id) => ({ id, name: "", paidIn: "", received: "", repaidWithinYear: null })}
        title="Committee"
        addLabel="Add committee"
        idPrefix="bc"
        addError={errorFor("add")}
        total={`Paid in so far: ${rupeeTotal(
          draft.committees.map((item) => item.paidIn),
        )}. Received: ${rupeeTotal(draft.committees.map((item) => item.received))}`}
      >
        {(item, set) => {
          const amounts = committeeAmounts(item);
          return (
            <>
              <TextField
                id={`bc-${item.id}-name`}
                label="Committee name (optional)"
                value={item.name}
                onChange={(name) => set({ name })}
              />
              <TextField
                id={`bc-${item.id}-paid`}
                label="Paid in so far (Rs)"
                inputMode="decimal"
                value={item.paidIn}
                onChange={(paidIn) => set({ paidIn })}
                error={errorFor(`bc-${item.id}-paid`)}
              />
              <TextField
                id={`bc-${item.id}-received`}
                label="Amount received (Rs)"
                hint="Enter 0 if you have not received it yet"
                inputMode="decimal"
                value={item.received}
                onChange={(received) => set({ received })}
                error={errorFor(`bc-${item.id}-received`)}
              />
              {hasExcess(item) && amounts && (
                <SegmentedField
                  id={`bc-${item.id}-repaid`}
                  label={`Will the extra ${formatRupees(
                    amounts.received - amounts.paidIn,
                  )} be paid back within the coming Islamic year?`}
                  hint="You have received more than you paid in, so the difference is a loan you owe. It is subtracted only if you will pay it back within the coming Islamic year."
                  value={asChoice(item.repaidWithinYear)}
                  onChange={(answer) => set({ repaidWithinYear: answer === "yes" })}
                  options={[...YES_NO]}
                  error={errorFor(`bc-${item.id}-repaid`)}
                />
              )}
            </>
          );
        }}
      </ItemList>
      <ScholarNote id="committee" />
    </div>
  );
}

export function ProvidentFundStep({ draft, errorFor }: StepProps) {
  return (
    <div className={styles.stack}>
      <p className={styles.muted}>
        If part of your fund is compulsory and part is your own choice, add each part on its
        own.
      </p>
      <ItemList
        draft={draft}
        step="provident-fund"
        list="providentFunds"
        blank={(id) => ({ id, name: "", contribution: null, received: null, amount: "" })}
        title="Provident fund"
        addLabel="Add provident fund"
        idPrefix="pf"
        addError={errorFor("add")}
        total={`Provident fund amounts so far: ${rupeeTotal(
          draft.providentFunds.map((item) => item.amount),
        )}`}
      >
        {(item, set) => (
          <>
            <TextField
              id={`pf-${item.id}-name`}
              label="Fund name (optional)"
              value={item.name}
              onChange={(name) => set({ name })}
            />
            <SegmentedField
              id={`pf-${item.id}-contribution`}
              label="How is it deducted?"
              hint="Compulsory: you had no choice. Voluntary: you chose to have it deducted."
              value={item.contribution}
              onChange={(contribution) => set({ contribution })}
              options={[
                { value: "compulsory", label: "Compulsory" },
                { value: "voluntary", label: "Voluntary" },
              ]}
              error={errorFor(`pf-${item.id}-contribution`)}
            />
            <SegmentedField
              id={`pf-${item.id}-received`}
              label="Have you received it?"
              value={asChoice(item.received)}
              onChange={(answer) => set({ received: answer === "yes" })}
              options={[...YES_NO]}
              error={errorFor(`pf-${item.id}-received`)}
            />
            <TextField
              id={`pf-${item.id}-amount`}
              label="Amount still held (Rs)"
              hint={
                item.received
                  ? "Only what you still hold and have not entered anywhere else, such as in cash or a bank balance"
                  : "The amount in the fund"
              }
              inputMode="decimal"
              value={item.amount}
              onChange={(amount) => set({ amount })}
              error={errorFor(`pf-${item.id}-amount`)}
            />
          </>
        )}
      </ItemList>
    </div>
  );
}

/** What the engine will subtract for one loan. Null until it can be read. */
export function loanSubtraction(loan: LoanDraft) {
  const outstanding = parseRupees(loan.outstanding);
  const instalment = parseRupees(loan.instalment);
  const count = parseInstalmentCount(loan);
  if (!outstanding.ok || !instalment.ok || !count.ok) return null;
  const debt = {
    outstandingPaisas: outstanding.value,
    instalmentPaisas: instalment.value,
    instalmentsDueInComingYear: count.value,
  };
  return {
    subtracted: longTermSubtraction(debt, DEFAULT_OPTIONS.longTermDebtMethod),
    capped: instalment.value * count.value > outstanding.value,
  };
}

export function DebtsStep({ draft, errorFor }: StepProps) {
  const loanTotal = sumPaisas(
    draft.loans.map((loan) => loanSubtraction(loan)?.subtracted ?? 0),
  );

  return (
    <div className={styles.stack}>
      <h5>Debts due now</h5>
      <p className={styles.muted}>
        Unpaid bills, borrowed money that is due, overdue rent or fees. They are subtracted in
        full. Do not enter a committee here, and do not enter unpaid zakat from past years: this
        version covers the current year only.
      </p>
      <ItemList
        draft={draft}
        step="debts"
        list="dueDebts"
        blank={(id) => ({ id, name: "", amount: "" })}
        title="Debt due now"
        addLabel="Add debt due now"
        idPrefix="due"
        addError={errorFor("add")}
        total={`Debts due now so far: ${rupeeTotal(draft.dueDebts.map((item) => item.amount))}`}
      >
        {(item, set) => (
          <>
            <TextField
              id={`due-${item.id}-name`}
              label="What is it (optional)"
              value={item.name}
              onChange={(name) => set({ name })}
            />
            <TextField
              id={`due-${item.id}-amount`}
              label="Amount due (Rs)"
              inputMode="decimal"
              value={item.amount}
              onChange={(amount) => set({ amount })}
              error={errorFor(`due-${item.id}-amount`)}
            />
          </>
        )}
      </ItemList>

      <h5>Debts paid in instalments</h5>
      <p className={styles.muted}>
        A house loan, car financing or similar. Only the instalments due in the coming Islamic
        year are subtracted, and never more than you still owe.
      </p>
      <ItemList
        draft={draft}
        step="debts"
        list="loans"
        blank={(id) => ({
          id,
          name: "",
          outstanding: "",
          instalment: "",
          frequency: null,
          count: "",
        })}
        title="Instalment debt"
        addLabel="Add instalment debt"
        addId="add-loan"
        idPrefix="loan"
        total={`To be subtracted for instalment debts so far: ${formatRupees(loanTotal)}`}
      >
        {(item, set) => {
          const result = loanSubtraction(item);
          return (
            <>
              <TextField
                id={`loan-${item.id}-name`}
                label="What is it (optional)"
                value={item.name}
                onChange={(name) => set({ name })}
              />
              <TextField
                id={`loan-${item.id}-outstanding`}
                label="Amount still owed (Rs)"
                inputMode="decimal"
                value={item.outstanding}
                onChange={(outstanding) => set({ outstanding })}
                error={errorFor(`loan-${item.id}-outstanding`)}
              />
              <TextField
                id={`loan-${item.id}-instalment`}
                label="One instalment (Rs)"
                inputMode="decimal"
                value={item.instalment}
                onChange={(instalment) => set({ instalment })}
                error={errorFor(`loan-${item.id}-instalment`)}
              />
              <SegmentedField
                id={`loan-${item.id}-frequency`}
                label="How often is an instalment paid?"
                value={item.frequency}
                onChange={(frequency: Frequency) => set({ frequency })}
                options={(Object.keys(FREQUENCIES) as Frequency[]).map((value) => ({
                  value,
                  label: FREQUENCIES[value].label,
                }))}
                error={errorFor(`loan-${item.id}-frequency`)}
              />
              <TextField
                id={`loan-${item.id}-count`}
                label="Instalments due in the coming Islamic year"
                hint={
                  item.frequency === null
                    ? "Choose how often an instalment is paid first. That sets the most you can enter."
                    : `Count only those that fall in the year. Paid ${FREQUENCIES[
                        item.frequency
                      ].label.toLowerCase()}, this can be ${instalmentCap(item.frequency)} at most.`
                }
                inputMode="numeric"
                value={item.count}
                onChange={(count) => set({ count })}
                error={errorFor(`loan-${item.id}-count`)}
              />
              {result && (
                <p className={`${styles.muted} tabular-nums`}>
                  To be subtracted: {formatRupees(result.subtracted)}
                  {result.capped ? ". This is all you still owe, and never more." : ""}
                </p>
              )}
            </>
          );
        }}
      </ItemList>
      <ScholarNote id="long-term-debts" />

      <h5>Deferred mahr</h5>
      <TextField
        id="mahr"
        label="Deferred mahr you owe (Rs, optional)"
        hint="It is listed in your result but not subtracted. Leave empty if you owe none."
        inputMode="decimal"
        value={draft.deferredMahr}
        onChange={(deferredMahr) => change("debts", { deferredMahr })}
        error={errorFor("mahr")}
      />
      <ScholarNote id="deferred-mahr" />
    </div>
  );
}

export function BankDeductionStep({ draft, errorFor }: StepProps) {
  const amount = parseRupees(draft.bankDeduction);
  const deducted = amount.ok && amount.value > 0;
  return (
    <div className={styles.stack}>
      <p>{RULE_QUOTES.bankFacts}</p>
      <TextField
        id="bank-deduction"
        label="Amount the bank deducted on 1st Ramadan (Rs)"
        hint="Add together what was taken from all your accounts"
        inputMode="decimal"
        value={draft.bankDeduction}
        onChange={(bankDeduction) => change("bank-deduction", { bankDeduction })}
        error={errorFor("bank-deduction")}
      />
      {deducted && (
        <SegmentedField
          id="bank-before"
          label="Were the bank balances you entered taken before this deduction?"
          hint="Say whether the bank balances you entered were taken before or after this deduction"
          value={draft.balancesBeforeDeduction === null ? null : draft.balancesBeforeDeduction ? "yes" : "no"}
          onChange={(answer) =>
            change("bank-deduction", { balancesBeforeDeduction: answer === "yes" })
          }
          options={[...YES_NO]}
        />
      )}
      <ScholarNote id="bank-deduction" />
    </div>
  );
}
