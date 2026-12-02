"use client";

// Prices are typed by the person. Only the karats held are asked for, and a
// karat price is never worked out from another (Rule 2.6).
import { useState } from "react";
import { KARATS } from "@/lib/rates/schema";
import { silverPriceNeeded } from "@/lib/draft/partial";
import type { PricesDraft } from "@/lib/draft/draft";
import { formatGregorian } from "@/lib/draft/hijri";
import { draftStore } from "@/lib/draft/store";
import {
  heldKarats,
  priceDateWarning,
  priceFingerprint,
  pricesConfirmed,
  readPrices,
  zakatGregorianDate,
} from "@/lib/draft/validate";
import type { StepProps } from "./AssetSteps";
import { ErrorText, SegmentedField, TextField } from "./Field";
import { CALENDAR_MISSING } from "./flow-copy";
import styles from "./form.module.css";
import { priceRows, PriceTable } from "./PriceTable";
import { useCalendarSupported } from "./useCalendar";

// Any change makes the fingerprint differ, so the person confirms again.
const set = (changes: Partial<PricesDraft>) =>
  draftStore.update((old) => ({ ...old, prices: { ...old.prices, ...changes } }));

export function PricesStep({ draft, errorFor: errorAfterNext }: StepProps) {
  const supported = useCalendarSupported();
  const held = heldKarats(draft);
  const { prices } = draft;
  const unitName = prices.unit === "per-tola" ? " per tola" : prices.unit ? " per gram" : "";
  const zakatDate = zakatGregorianDate(draft);
  const warning = priceDateWarning(draft);
  const rows = priceRows(draft);
  const read = readPrices(draft);
  // Once everything is filled in, a price that cannot be used is explained at
  // once, because it also keeps the confirmation switched off.
  const allFilled =
    prices.unit !== null &&
    prices.date !== "" &&
    prices.silver.trim() !== "" &&
    held.every((karat) => prices.gold[karat].trim() !== "");
  const errorFor = (field: string) =>
    errorAfterNext(field) ??
    (allFilled && !read.ok
      ? read.errors.find((error) => error.field === field)?.message
      : undefined);
  const confirmError = errorFor("confirm");
  // Rules 1.1 and 1.2: silver is priced only when the silver nisab is used.
  const silverNeeded = silverPriceNeeded(draft);
  const [addAnyway, setAddAnyway] = useState(false);
  const showSilver = silverNeeded || prices.silver.trim() !== "" || addAnyway;

  return (
    <div className={styles.stack}>
      <p className={styles.muted}>
        Type the local shop price for one day, never an average.
      </p>
      <SegmentedField
        id="unit"
        label="How are your prices quoted?"
        value={prices.unit}
        onChange={(unit) => set({ unit })}
        options={[
          { value: "per-tola", label: "Per tola" },
          { value: "per-gram", label: "Per gram" },
        ]}
        error={errorFor("unit")}
      />
      <SegmentedField
        id="kind"
        label="Which rate?"
        hint="The market rate is the safer choice. The lower buy-back rate also fulfils the obligation."
        value={prices.kind}
        onChange={(kind) => set({ kind })}
        options={[
          { value: "market", label: "Market" },
          { value: "buy-back", label: "Buy-back" },
        ]}
      />
      <TextField
        id="price-date"
        label="Date of these prices"
        hint={
          zakatDate
            ? `Your zakat date is ${formatGregorian(zakatDate)}`
            : "The day you looked up the prices"
        }
        type="date"
        value={prices.date}
        onChange={(date) => set({ date })}
        error={errorFor("price-date")}
      />
      {!supported && <p className={styles.note}>{CALENDAR_MISSING}</p>}
      <div role="status">{warning && <p className={styles.note}>{warning}</p>}</div>

      {KARATS.filter((karat) => held.includes(karat)).map((karat) => (
        <TextField
          key={karat}
          id={`price-${karat}`}
          label={`${karat}K gold price${unitName} (Rs)`}
          inputMode="decimal"
          value={prices.gold[karat]}
          onChange={(text) => set({ gold: { ...prices.gold, [karat]: text } })}
          error={errorFor(`price-${karat}`)}
        />
      ))}
      {showSilver ? (
        <TextField
          id="price-silver"
          label={`Silver price${unitName} (Rs)`}
          hint={
            silverNeeded
              ? "The silver price is needed because you own more than gold alone, so your wealth is compared with the value of 52.5 tola of silver (Rule 1.1)."
              : "Not needed for your wealth, which is gold alone (Rule 1.2). Adding a price changes nothing."
          }
          inputMode="decimal"
          value={prices.silver}
          onChange={(silver) => set({ silver })}
          error={errorFor("price-silver")}
        />
      ) : (
        <div className={styles.field}>
          <p className={styles.label}>Silver price: not needed</p>
          <p className={styles.hint}>
            You own gold alone, so the gold nisab is used and no silver price is asked for (Rule
            1.2).
          </p>
          <button type="button" className={styles.smallLink} onClick={() => setAddAnyway(true)}>
            Add a price anyway
          </button>
        </div>
      )}

      {rows.length > 0 && <PriceTable rows={rows} caption="Check both prices" />}
      <div>
        <label className={styles.check}>
          <input
            id="confirm"
            type="checkbox"
            checked={read.ok && pricesConfirmed(draft)}
            aria-describedby={confirmError ? "confirm-error" : "confirm-hint"}
            aria-invalid={confirmError ? true : undefined}
            onChange={(event) =>
              set({
                confirmed:
                  event.target.checked && read.ok ? priceFingerprint(draftStore.get()) : null,
              })
            }
          />
          I have checked both prices and they are right
        </label>
        <p id="confirm-hint" className={styles.muted}>
          {read.ok
            ? "A price quoted per tola but entered per gram is about 11.664 times wrong."
            : allFilled
              ? "To confirm, first correct the price marked above."
              : "To confirm, first fill in the unit, the date and every price."}
        </p>
        <ErrorText id="confirm" error={confirmError} />
      </div>
    </div>
  );
}
