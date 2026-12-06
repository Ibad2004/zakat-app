"use client";

// The first five steps, and the pieces every step shares.
import { createContext, useContext } from "react";
import { flushSync } from "react-dom";
import { KARATS } from "@/lib/rates/schema";
import { metalValuePaisas, sumPaisas } from "@/lib/zakat/money";
import { emptyWeight, type AssetStepId, type Draft, type WeightFields } from "@/lib/draft/draft";
import { formatGrams, formatRupees } from "@/lib/draft/format";
import { parseRupees } from "@/lib/draft/parse";
import { draftStore } from "@/lib/draft/store";
import { readPrices } from "@/lib/draft/validate";
import { isWeightEmpty, parseWeight } from "@/lib/draft/weight";
import { Button } from "./Button";
import { Card } from "./Card";
import { ErrorText, focusField, SegmentedField, TextField } from "./Field";
import { SPEC_COPY } from "./flow-copy";
import styles from "./form.module.css";
import { VisuallyHidden } from "./VisuallyHidden";

export interface StepProps {
  draft: Draft;
  errorFor: (field: string) => string | undefined;
}

/** Any new entry on a step takes back an earlier "I have none". */
export function change(step: AssetStepId, changes: Partial<Draft>) {
  draftStore.update((old) => ({ ...old, ...changes, none: { ...old.none, [step]: false } }));
}

export const totalPaisas = (texts: string[]) =>
  sumPaisas(
    texts.map((text) => {
      const parsed = parseRupees(text);
      return parsed.ok ? parsed.value : 0;
    }),
  );

export function CashStep({ draft, errorFor }: StepProps) {
  return (
    <TextField
      id="cash"
      label="Cash at home (Rs)"
      hint="Enter the amount you hold, such as 25,000"
      inputMode="decimal"
      value={draft.cash}
      onChange={(cash) => change("cash", { cash })}
      error={errorFor("cash")}
    />
  );
}

/** Adds an item and moves to its first field. */
export function addItem(step: AssetStepId, changes: (id: number) => Partial<Draft>, focus: string) {
  const id = draftStore.get().nextId;
  flushSync(() => change(step, { ...changes(id), nextId: id + 1 }));
  focusField(focus.replace("#", String(id)));
}

/**
 * The id of a form's first add button, which is where an empty form points. The
 * Calculate page shows many forms at once, so each gives its own.
 */
export const AddIdContext = createContext("add");

export const useAddId = () => useContext(AddIdContext);

export function RemoveButton({
  what,
  focus,
  onRemove,
}: {
  what: string;
  /** Where focus goes afterwards. The form's add button when not given. */
  focus?: string;
  onRemove: () => void;
}) {
  const addId = useAddId();
  const target = focus ?? addId;
  return (
    <Button
      variant="secondary"
      onClick={() => {
        flushSync(onRemove);
        focusField(target);
      }}
    >
      Remove <VisuallyHidden>{what}</VisuallyHidden>
    </Button>
  );
}

/** A step's first add button has the form's add id (see AddIdContext), which is where an empty step points. */
export function AddButton({
  id: given,
  label,
  error,
  onAdd,
}: {
  id?: string;
  label: string;
  error?: string;
  onAdd: () => void;
}) {
  const addId = useAddId();
  const id = given ?? addId;
  return (
    <>
      <Button
        id={id}
        variant="secondary"
        aria-describedby={error ? `${id}-error` : undefined}
        onClick={onAdd}
      >
        {label}
      </Button>
      <ErrorText id={id} error={error} />
    </>
  );
}

export function BankStep({ draft, errorFor }: StepProps) {
  const set = (id: number, changes: Partial<Draft["bankAccounts"][number]>) =>
    change("bank", {
      bankAccounts: draft.bankAccounts.map((a) => (a.id === id ? { ...a, ...changes } : a)),
    });

  return (
    <div className={styles.stack}>
      <p className={styles.muted}>
        Add every account, savings and current, with its balance on the day. Include money
        received during the year.
      </p>
      {draft.bankAccounts.map((account, index) => (
        <Card key={account.id}>
          <fieldset className={`${styles.fieldset} ${styles.stack}`}>
            <legend>Account {index + 1}</legend>
            <TextField
              id={`bank-${account.id}-name`}
              label="Account name (optional)"
              value={account.name}
              onChange={(name) => set(account.id, { name })}
            />
            <TextField
              id={`bank-${account.id}-balance`}
              label="Balance (Rs)"
              inputMode="decimal"
              value={account.balance}
              onChange={(balance) => set(account.id, { balance })}
              error={errorFor(`bank-${account.id}-balance`)}
            />
            <RemoveButton
              what={`account ${index + 1}`}
              onRemove={() =>
                change("bank", {
                  bankAccounts: draft.bankAccounts.filter((a) => a.id !== account.id),
                })
              }
            />
          </fieldset>
        </Card>
      ))}
      <AddButton
        label="Add bank account"
        error={errorFor("add")}
        onAdd={() =>
          addItem(
            "bank",
            (id) => ({
              bankAccounts: [...draftStore.get().bankAccounts, { id, name: "", balance: "" }],
            }),
            "bank-#-name",
          )
        }
      />
      {draft.bankAccounts.length > 0 && (
        <p className={`${styles.total} tabular-nums`}>
          Bank balances so far: {formatRupees(totalPaisas(draft.bankAccounts.map((a) => a.balance)))}
        </p>
      )}
    </div>
  );
}

function WeightInputs({
  prefix,
  value,
  onChange,
  errorFor,
}: {
  prefix: string;
  value: WeightFields;
  onChange: (weight: WeightFields) => void;
  errorFor: StepProps["errorFor"];
}) {
  const parsed = parseWeight(value);
  const units = [
    ["tola", SPEC_COPY["unit.tola"]],
    ["masha", SPEC_COPY["unit.masha"]],
    ["grams", SPEC_COPY["unit.gram"]],
  ] as const;

  return (
    <fieldset
      id={`${prefix}-weight`}
      className={`${styles.fieldset} ${styles.stack}`}
      aria-describedby={errorFor(`${prefix}-weight`) ? `${prefix}-weight-error` : undefined}
    >
      <legend>Weight</legend>
      <p className={styles.muted}>
        Fill in one or more. They are added together. 1 tola = 12 masha = 11.664 g.
      </p>
      <div className={styles.weights}>
        {units.map(([unit, name]) => (
          <TextField
            key={unit}
            id={`${prefix}-${unit}`}
            label={name}
            inputMode="decimal"
            value={value[unit]}
            onChange={(text) => onChange({ ...value, [unit]: text })}
            error={errorFor(`${prefix}-${unit}`)}
          />
        ))}
      </div>
      <ErrorText id={`${prefix}-weight`} error={errorFor(`${prefix}-weight`)} />
      {parsed.ok && (
        <p className={`${styles.muted} tabular-nums`}>
          Total weight: {formatGrams(parsed.milligrams)}
        </p>
      )}
    </fieldset>
  );
}

export function GoldStep({ draft, errorFor }: StepProps) {
  const set = (id: number, changes: Partial<Draft["goldItems"][number]>) =>
    change("gold", {
      goldItems: draft.goldItems.map((g) => (g.id === id ? { ...g, ...changes } : g)),
    });

  const weighed = draft.goldItems.flatMap((item) => {
    const weight = parseWeight(item.weight);
    return weight.ok ? [{ karat: item.karat, milligrams: weight.milligrams }] : [];
  });
  const totalMilligrams = weighed.reduce((total, item) => total + item.milligrams, 0);

  // A value in rupees is shown once every karat held has a typed price.
  const prices = readPrices(draft);
  const value =
    prices.ok && weighed.every((item) => item.karat !== null)
      ? sumPaisas(
          KARATS.map((karat) => {
            const milligrams = weighed
              .filter((item) => item.karat === karat)
              .reduce((total, item) => total + item.milligrams, 0);
            const price = prices.rates.goldPerGramPaisas[karat];
            return price === undefined ? 0 : metalValuePaisas(milligrams, price);
          }),
        )
      : null;

  return (
    <div className={styles.stack}>
      <p className={styles.muted}>{SPEC_COPY["gold.help"]}</p>
      {draft.goldItems.map((item, index) => (
        <Card key={item.id}>
          <fieldset className={`${styles.fieldset} ${styles.stack}`}>
            <legend>Gold item {index + 1}</legend>
            <TextField
              id={`gold-${item.id}-name`}
              label="Item name (optional)"
              value={item.name}
              onChange={(name) => set(item.id, { name })}
            />
            <SegmentedField
              id={`gold-${item.id}-karat`}
              label="Karat"
              value={item.karat}
              onChange={(karat) => set(item.id, { karat })}
              options={KARATS.map((karat) => ({ value: karat, label: `${karat}K` }))}
              error={errorFor(`gold-${item.id}-karat`)}
            />
            <SegmentedField
              id={`gold-${item.id}-use`}
              label="Worn or stored"
              value={item.use}
              onChange={(use) => set(item.id, { use })}
              options={[
                { value: "worn", label: "Worn" },
                { value: "stored", label: "Stored" },
              ]}
            />
            <WeightInputs
              prefix={`gold-${item.id}`}
              value={item.weight}
              onChange={(weight) => set(item.id, { weight })}
              errorFor={errorFor}
            />
            <RemoveButton
              what={`gold item ${index + 1}`}
              onRemove={() =>
                change("gold", { goldItems: draft.goldItems.filter((g) => g.id !== item.id) })
              }
            />
          </fieldset>
        </Card>
      ))}
      <AddButton
        label={SPEC_COPY["gold.add"]}
        error={errorFor("add")}
        onAdd={() =>
          addItem(
            "gold",
            (id) => ({
              goldItems: [
                ...draftStore.get().goldItems,
                { id, name: "", karat: null, use: "worn", weight: emptyWeight() },
              ],
            }),
            "gold-#-name",
          )
        }
      />
      {draft.goldItems.length > 0 && (
        <p className={`${styles.total} tabular-nums`}>
          Gold so far: {formatGrams(totalMilligrams)}
          {value !== null && `, ${formatRupees(value)}`}
        </p>
      )}
    </div>
  );
}

export function SilverStep({ draft, errorFor }: StepProps) {
  const weight = parseWeight(draft.silver);
  const prices = readPrices(draft);

  return (
    <div className={styles.stack}>
      <p className={styles.muted}>
        Include jewellery you wear every day. Enter the silver weight only, without stones.
      </p>
      <WeightInputs
        prefix="silver"
        value={draft.silver}
        onChange={(silver) => change("silver", { silver })}
        errorFor={errorFor}
      />
      {!isWeightEmpty(draft.silver) && weight.ok && prices.ok && (
        <p className={`${styles.total} tabular-nums`}>
          Silver so far:{" "}
          {formatRupees(metalValuePaisas(weight.milligrams, prices.rates.silverPerGramPaisas))}
        </p>
      )}
    </div>
  );
}

export function StockStep({ draft, errorFor }: StepProps) {
  const set = (id: number, changes: Partial<Draft["stockItems"][number]>) =>
    change("business-stock", {
      stockItems: draft.stockItems.map((s) => (s.id === id ? { ...s, ...changes } : s)),
    });

  return (
    <div className={styles.stack}>
      <p className={styles.muted}>
        Goods bought to sell, at their market value on the day.
      </p>
      {draft.stockItems.map((item, index) => (
        <Card key={item.id}>
          <fieldset className={`${styles.fieldset} ${styles.stack}`}>
            <legend>Stock {index + 1}</legend>
            <TextField
              id={`stock-${item.id}-name`}
              label="Description (optional)"
              value={item.name}
              onChange={(name) => set(item.id, { name })}
            />
            <TextField
              id={`stock-${item.id}-value`}
              label="Market value (Rs)"
              inputMode="decimal"
              value={item.value}
              onChange={(value) => set(item.id, { value })}
              error={errorFor(`stock-${item.id}-value`)}
            />
            <RemoveButton
              what={`stock ${index + 1}`}
              onRemove={() =>
                change("business-stock", {
                  stockItems: draft.stockItems.filter((s) => s.id !== item.id),
                })
              }
            />
          </fieldset>
        </Card>
      ))}
      <AddButton
        label="Add business stock"
        error={errorFor("add")}
        onAdd={() =>
          addItem(
            "business-stock",
            (id) => ({
              stockItems: [...draftStore.get().stockItems, { id, name: "", value: "" }],
            }),
            "stock-#-name",
          )
        }
      />
      {draft.stockItems.length > 0 && (
        <p className={`${styles.total} tabular-nums`}>
          Business stock so far: {formatRupees(totalPaisas(draft.stockItems.map((s) => s.value)))}
        </p>
      )}
    </div>
  );
}
