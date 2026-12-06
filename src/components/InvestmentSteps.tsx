"use client";

// Money owed to you, shares and prize bonds, and plots (sections 3 and 4).
import type { PlotIntention } from "@/lib/draft/draft";
import { formatRupees } from "@/lib/draft/format";
import { totalPaisas, type StepProps } from "./AssetSteps";
import { SegmentedField, TextField } from "./Field";
import { RULE_QUOTES } from "./flow-copy";
import styles from "./form.module.css";
import { ItemList } from "./ItemList";
import { ScholarNote } from "./ScholarNote";

const rupeeTotal = (texts: string[]) => formatRupees(totalPaisas(texts));

export function MoneyOwedStep({ draft, errorFor }: StepProps) {
  const expected = draft.moneyOwed.filter((item) => item.expectation === "strong");

  return (
    <div className={styles.stack}>
      <p className={styles.muted}>
        Money you lent to others. Say for each one whether you expect it back.
      </p>
      <ItemList
        draft={draft}
        step="money-owed"
        list="moneyOwed"
        blank={(id) => ({ id, name: "", amount: "", expectation: null })}
        title="Loan to someone"
        addLabel="Add money owed to you"
        idPrefix="owed"
        addError={errorFor("add")}
        total={`Money owed to you so far: ${rupeeTotal(
          draft.moneyOwed.map((item) => item.amount),
        )}. Expected back: ${rupeeTotal(expected.map((item) => item.amount))}`}
      >
        {(item, set) => (
          <>
            <TextField
              id={`owed-${item.id}-name`}
              label="Who owes you (optional)"
              value={item.name}
              onChange={(name) => set({ name })}
            />
            <TextField
              id={`owed-${item.id}-amount`}
              label="Amount owed (Rs)"
              inputMode="decimal"
              value={item.amount}
              onChange={(amount) => set({ amount })}
              error={errorFor(`owed-${item.id}-amount`)}
            />
            <SegmentedField
              id={`owed-${item.id}-expectation`}
              label="Do you expect it back?"
              hint="Strong means you expect it to come back, and it is counted. Doubtful means you do not expect it back."
              value={item.expectation}
              onChange={(expectation) => set({ expectation })}
              options={[
                { value: "strong", label: "Strong: expected back" },
                { value: "doubtful", label: "Doubtful: not expected back" },
              ]}
              error={errorFor(`owed-${item.id}-expectation`)}
            />
            {item.expectation === "doubtful" && (
              <p className={styles.muted}>
                Listed as not counted. {RULE_QUOTES.lentNotExpected}.
              </p>
            )}
          </>
        )}
      </ItemList>
      <ScholarNote id="money-lent" />
    </div>
  );
}

export function SharesStep({ draft, errorFor }: StepProps) {
  return (
    <div className={styles.stack}>
      <h5>Shares</h5>
      <ItemList
        draft={draft}
        step="shares"
        list="shares"
        blank={(id) => ({ id, name: "", value: "", purpose: null, zakatablePart: "" })}
        title="Shares"
        addLabel="Add shares"
        idPrefix="share"
        addError={errorFor("add")}
        total={`Shares so far, at market value: ${rupeeTotal(
          draft.shares.map((item) => item.value),
        )}`}
      >
        {(item, set) => (
          <>
            <TextField
              id={`share-${item.id}-name`}
              label="Name or note (optional)"
              value={item.name}
              onChange={(name) => set({ name })}
            />
            <TextField
              id={`share-${item.id}-value`}
              label="Market value (Rs)"
              hint="What they are worth on the day"
              inputMode="decimal"
              value={item.value}
              onChange={(value) => set({ value })}
              error={errorFor(`share-${item.id}-value`)}
            />
            <SegmentedField
              id={`share-${item.id}-purpose`}
              label="Why do you hold them?"
              value={item.purpose}
              onChange={(purpose) => set({ purpose })}
              options={[
                { value: "trade", label: "Bought to trade" },
                { value: "long-term", label: "Held long term for dividends" },
              ]}
              error={errorFor(`share-${item.id}-purpose`)}
            />
            {item.purpose === "long-term" && (
              <TextField
                id={`share-${item.id}-part`}
                label="Zakatable part (Rs, optional)"
                hint="Leave empty if you do not know it. The full market value is then counted."
                inputMode="decimal"
                value={item.zakatablePart}
                onChange={(zakatablePart) => set({ zakatablePart })}
                error={errorFor(`share-${item.id}-part`)}
              />
            )}
          </>
        )}
      </ItemList>
      <ScholarNote id="long-term-shares" />

      <h5>Prize bonds</h5>
      <ItemList
        draft={draft}
        step="shares"
        list="prizeBonds"
        blank={(id) => ({ id, name: "", value: "" })}
        title="Prize bonds"
        addLabel="Add prize bonds"
        addId="add-bond"
        idPrefix="bond"
        total={`Prize bonds so far: ${rupeeTotal(draft.prizeBonds.map((item) => item.value))}`}
      >
        {(item, set) => (
          <>
            <TextField
              id={`bond-${item.id}-name`}
              label="Note (optional)"
              value={item.name}
              onChange={(name) => set({ name })}
            />
            <TextField
              id={`bond-${item.id}-value`}
              label="Face value (Rs)"
              hint="The amount printed on the bonds, added together"
              inputMode="decimal"
              value={item.value}
              onChange={(value) => set({ value })}
              error={errorFor(`bond-${item.id}-value`)}
            />
          </>
        )}
      </ItemList>
      <ScholarNote id="prize-bonds" />
    </div>
  );
}

export const PLOT_INTENTIONS: { value: PlotIntention; label: string }[] = [
  { value: "resell", label: "Resell it (firm intention)" },
  { value: "live-in", label: "Live in it" },
  { value: "build", label: "Build a home" },
  { value: "rent-out", label: "Rent it out" },
  { value: "keep", label: "Keep it" },
  { value: "unclear", label: "Not clear yet" },
];

export function PlotsStep({ draft, errorFor }: StepProps) {
  const counted = draft.plots.filter((plot) => plot.intention === "resell");

  return (
    <div className={styles.stack}>
      <p className={styles.muted}>
        A plot or property is counted only if it was bought with a firm intention to resell it.
        The house you live in is not counted.
      </p>
      <ItemList
        draft={draft}
        step="plots"
        list="plots"
        blank={(id) => ({ id, name: "", value: "", intention: null })}
        title="Plot or property"
        addLabel="Add plot or property"
        idPrefix="plot"
        addError={errorFor("add")}
        total={`Plot values so far: ${rupeeTotal(
          draft.plots.map((plot) => plot.value),
        )}. Held to resell: ${rupeeTotal(counted.map((plot) => plot.value))}`}
      >
        {(item, set) => (
          <>
            <TextField
              id={`plot-${item.id}-name`}
              label="Description (optional)"
              value={item.name}
              onChange={(name) => set({ name })}
            />
            <TextField
              id={`plot-${item.id}-value`}
              label="Current market value (Rs)"
              hint="What it would sell for now, not what you paid for it"
              inputMode="decimal"
              value={item.value}
              onChange={(value) => set({ value })}
              error={errorFor(`plot-${item.id}-value`)}
            />
            <SegmentedField
              id={`plot-${item.id}-intention`}
              label="What do you mean to do with it?"
              hint="Choose what you intend now. If you bought it to resell and now mean to keep it, choose keeping it."
              value={item.intention}
              onChange={(intention) => set({ intention })}
              options={PLOT_INTENTIONS}
              error={errorFor(`plot-${item.id}-intention`)}
            />
            {item.intention !== null && item.intention !== "resell" && (
              <p className={styles.muted}>
                Not counted: there is no firm intention to resell it.
                {item.intention === "unclear" && ` ${RULE_QUOTES.plotUnclear}.`}
              </p>
            )}
          </>
        )}
      </ItemList>
    </div>
  );
}
