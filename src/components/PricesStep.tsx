"use client";

// Prices are filled in from the server when the zakat date is today, and typed by
// the person otherwise. Only the karats held are asked for, and a karat price is
// never worked out from another (Rule 2.6). Every price can be edited, and an
// edited price is a price the person typed.
import { useState } from "react";
import { KARATS } from "@/lib/rates/schema";
import {
  clearAutomaticPrices,
  editPrice,
  neededKeys,
  rowOrigin,
} from "@/lib/rates/auto/client";
import {
  kindName,
  LOOKING_UP,
  notTodayMessage,
  PRICES_UNAVAILABLE,
  sourceLabel,
  TYPED_BUY_BACK,
  TYPED_DIFFERENT_DAY,
} from "@/lib/rates/auto/labels";
import type { PriceKey } from "@/lib/rates/auto/types";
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
import { localDate } from "@/lib/storage/result";
import type { Karat } from "@/lib/zakat/types";
import { Button } from "./Button";
import type { StepProps } from "./AssetSteps";
import { ErrorBox } from "./ErrorBox";
import { ErrorText, SegmentedField, TextField } from "./Field";
import { CALENDAR_MISSING } from "./flow-copy";
import styles from "./form.module.css";
import { priceRows, PriceTable } from "./PriceTable";
import { useCalendarSupported } from "./useCalendar";
import { usePriceLookup } from "./usePriceLookup";

// Any change makes the fingerprint differ, so the person confirms again.
const set = (changes: Partial<PricesDraft>) =>
  draftStore.update((old) => ({ ...old, prices: { ...old.prices, ...changes } }));

const textOf = (prices: PricesDraft, key: PriceKey) =>
  key === "silver" ? prices.silver : prices.gold[Number(key) as Karat];

function PencilIcon() {
  return (
    <svg aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 24 24">
      <path
        d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PricesStep({ draft, errorFor: errorAfterNext }: StepProps) {
  const supported = useCalendarSupported();
  const held = heldKarats(draft);
  const { prices } = draft;
  const unitName = prices.unit === "per-tola" ? " per tola" : prices.unit ? " per gram" : "";
  const zakatDate = zakatGregorianDate(draft);
  const warning = priceDateWarning(draft);
  const rows = priceRows(draft);
  const read = readPrices(draft);
  // Rule 2.4: automatic prices are one day's prices, so they are for today only.
  const isToday = zakatDate !== null && zakatDate === localDate(new Date());
  const lookup = usePriceLookup(isToday);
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

  const needed = neededKeys(draft);
  const automatic = needed.filter(
    (key) => rowOrigin(prices, key).kind !== "user" && textOf(prices, key).trim() !== "",
  );
  const automaticShown = automatic.length > 0;

  // The rows being edited show their field, and so does any needed price that is still empty.
  const [editing, setEditing] = useState<PriceKey[]>([]);
  const inTable = new Set(rows.map((row) => row.key));
  const fieldKeys = needed.filter(
    (key) => editing.includes(key) || !inTable.has(key) || textOf(prices, key).trim() === "",
  );
  const labels = [
    ...new Set(
      rows.flatMap((row) => {
        const text = sourceLabel(rowOrigin(prices, row.key));
        return text === null ? [] : [text];
      }),
    ),
  ];

  const priceField = (key: PriceKey, focusOnShow = false) => {
    const karat = key === "silver" ? null : (Number(key) as Karat);
    return (
      <TextField
        key={key}
        id={`price-${key}`}
        label={karat ? `${karat}K gold price${unitName} (Rs)` : `Silver price${unitName} (Rs)`}
        hint={
          key === "silver"
            ? silverNeeded
              ? "The silver price is needed because you own more than gold alone, so your wealth is compared with the value of 52.5 tola of silver (Rule 1.1)."
              : "Not needed for your wealth, which is gold alone (Rule 1.2). Adding a price changes nothing."
            : undefined
        }
        inputMode="decimal"
        focusOnShow={focusOnShow}
        value={textOf(prices, key)}
        onChange={(text) => draftStore.update((old) => editPrice(old, key, text))}
        error={errorFor(`price-${key}`)}
      />
    );
  };

  const confirmBox = (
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
  );

  // The lines about where the prices came from, or why they were not filled in.
  const notices = (
    <div role="status" className={styles.stack}>
      {zakatDate !== null && !isToday && (
        <p className={styles.note}>{notTodayMessage(formatGregorian(zakatDate))}</p>
      )}
      {lookup.loading && <p className={styles.muted}>{LOOKING_UP}</p>}
      {!lookup.loading && lookup.outcome === "typed-other-day" && (
        <div className={styles.note}>
          <p>{TYPED_DIFFERENT_DAY}</p>
          <button type="button" className={styles.smallLink} onClick={lookup.replaceTyped}>
            Use today&apos;s automatic prices instead
          </button>
        </div>
      )}
      {!lookup.loading && lookup.outcome === "typed-buy-back" && (
        <p className={styles.note}>{TYPED_BUY_BACK}</p>
      )}
      {!lookup.loading &&
        isToday &&
        !automaticShown &&
        (lookup.failed || lookup.outcome === "none-available") && (
          <ErrorBox>
            <p>{PRICES_UNAVAILABLE}</p>
          </ErrorBox>
        )}
      {!lookup.loading && lookup.reminder && <p className={styles.muted}>{lookup.reminder}</p>}
      {warning && <p className={styles.note}>{warning}</p>}
    </div>
  );

  if (automaticShown) {
    return (
      <div className={styles.stack}>
        <p className={styles.muted}>
          These are today&apos;s prices. Check them, and use the edit button to change any price.
        </p>
        {notices}
        <PriceTable
          rows={rows}
          caption="Today's prices"
          note={(row) => kindName(rowOrigin(prices, row.key).kind)}
          action={(row) => (
            <button
              type="button"
              className={styles.iconButton}
              aria-label={`Edit ${row.label} price`}
              onClick={() => setEditing((old) => (old.includes(row.key) ? old : [...old, row.key]))}
            >
              <PencilIcon />
            </button>
          )}
        />
        {labels.map((text) => (
          <p
            key={text}
            className={text.startsWith("International") ? styles.note : styles.muted}
          >
            {text}
          </p>
        ))}
        {fieldKeys.map((key) => priceField(key, editing.includes(key)))}
        <div className={styles.actions}>
          <Button variant="secondary" onClick={lookup.refresh} disabled={lookup.loading || !isToday}>
            {lookup.loading ? "Refreshing prices" : "Refresh prices"}
          </Button>
          <button
            type="button"
            className={styles.smallLink}
            onClick={() => draftStore.update(clearAutomaticPrices)}
          >
            Type my own prices instead
          </button>
        </div>
        {confirmBox}
      </div>
    );
  }

  return (
    <div className={styles.stack}>
      <p className={styles.muted}>
        Type the local shop price for one day, never an average.
      </p>
      {notices}
      {isToday && (
        <div className={styles.actions}>
          <Button variant="secondary" onClick={lookup.refresh} disabled={lookup.loading}>
            {lookup.loading ? "Refreshing prices" : "Refresh prices"}
          </Button>
        </div>
      )}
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

      {KARATS.filter((karat) => held.includes(karat)).map((karat) =>
        priceField(String(karat) as PriceKey),
      )}
      {showSilver ? (
        priceField("silver")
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
      {confirmBox}
    </div>
  );
}
