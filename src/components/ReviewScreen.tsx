"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { sumPaisas } from "@/lib/zakat/money";
import type { AssetStepId, Draft, HijriFields, WeightFields } from "@/lib/draft/draft";
import { formatGrams, formatRupees } from "@/lib/draft/format";
import { formatGregorian, hijriMonthNames } from "@/lib/draft/hijri";
import { parseRupees } from "@/lib/draft/parse";
import { findStep, stepHref, STEPS } from "@/lib/draft/steps";
import { toEngineInput, type Problem } from "@/lib/draft/toEngineInput";
import { useDraft } from "@/lib/draft/useDraft";
import {
  hasEntries,
  priceDateWarning,
  pricesConfirmed,
  saidNone,
  zakatGregorianDate,
} from "@/lib/draft/validate";
import { parseWeight } from "@/lib/draft/weight";
import { Button } from "./Button";
import { Card } from "./Card";
import { CALENDAR_MISSING, STEP_COPY } from "./flow-copy";
import styles from "./form.module.css";
import { priceRows, PriceTable } from "./PriceTable";
import { useCalendarSupported } from "./useCalendar";
import { VisuallyHidden } from "./VisuallyHidden";

interface Row {
  label: string;
  detail?: string;
  value: string;
}

/** Rupees if the text can be read; otherwise the text as typed. */
function money(text: string): string {
  const parsed = parseRupees(text);
  return parsed.ok ? formatRupees(parsed.value) : text.trim() || "Not entered";
}

function total(texts: string[]): string {
  return formatRupees(
    sumPaisas(
      texts.map((text) => {
        const parsed = parseRupees(text);
        return parsed.ok ? parsed.value : 0;
      }),
    ),
  );
}

const typedWeight = (weight: WeightFields) =>
  (["tola", "masha", "grams"] as const)
    .filter((unit) => weight[unit].trim() !== "")
    .map((unit) => `${weight[unit].trim()} ${unit}`)
    .join(" + ");

function weightValue(weight: WeightFields): string {
  const parsed = parseWeight(weight);
  return parsed.ok ? formatGrams(parsed.milligrams) : "Check the weight";
}

const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(", ");

function assetRows(draft: Draft, step: AssetStepId): Row[] {
  switch (step) {
    case "cash":
      return [{ label: "Cash at home", value: money(draft.cash) }];
    case "bank": {
      const rows = draft.bankAccounts.map((account, i) => ({
        label: account.name.trim() || `Account ${i + 1}`,
        value: money(account.balance),
      }));
      return [
        ...rows,
        { label: "Total", value: total(draft.bankAccounts.map((a) => a.balance)) },
      ];
    }
    case "gold": {
      const rows = draft.goldItems.map((item, i) => ({
        label: `${item.name.trim() || `Gold item ${i + 1}`}`,
        detail: join(
          item.karat === null ? "karat not chosen" : `${item.karat}K`,
          item.use,
          typedWeight(item.weight),
        ),
        value: weightValue(item.weight),
      }));
      const milligrams = draft.goldItems.reduce((sum, item) => {
        const parsed = parseWeight(item.weight);
        return sum + (parsed.ok ? parsed.milligrams : 0);
      }, 0);
      return [...rows, { label: "Total weight", value: formatGrams(milligrams) }];
    }
    case "silver":
      return [
        { label: "Silver", detail: typedWeight(draft.silver), value: weightValue(draft.silver) },
      ];
    case "business-stock": {
      const rows = draft.stockItems.map((item, i) => ({
        label: item.name.trim() || `Stock ${i + 1}`,
        value: money(item.value),
      }));
      return [...rows, { label: "Total", value: total(draft.stockItems.map((s) => s.value)) }];
    }
  }
}

function setupRows(draft: Draft, gregorian: string | null): Row[] {
  const months = hijriMonthNames();
  const hijri = ({ day, month, year }: HijriFields) =>
    day && month && year ? `${day} ${months[Number(month) - 1]} ${year} AH` : "Not entered";
  const correction = { [-1]: "One day earlier", 0: "No change", 1: "One day later" } as const;

  return [
    { label: "For", value: draft.person.forWhom === "me" ? "Me" : "A family member" },
    ...(draft.person.name.trim() ? [{ label: "Name", value: draft.person.name.trim() }] : []),
    { label: "Zakat date (Hijri)", value: hijri(draft.zakatDate) },
    { label: "Gregorian date", value: gregorian ? formatGregorian(gregorian) : "Not available" },
    { label: "Moon sighting correction", value: correction[draft.zakatDate.adjustment] },
    {
      label: "Wealth fell to zero this zakat year",
      value:
        draft.wealthFellToZero === null
          ? "Not answered"
          : draft.wealthFellToZero
            ? "Yes"
            : "No",
    },
    ...(draft.wealthFellToZero
      ? [{ label: "New start date (Hijri)", value: hijri(draft.newStartDate) }]
      : []),
  ];
}

function Section({
  title,
  editHref,
  children,
}: {
  title: string;
  editHref: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <section className={styles.stack}>
        <div className={styles.sectionHead}>
          <h2>{title}</h2>
          <Link href={editHref} className={styles.editLink}>
            Edit <VisuallyHidden>{title.toLowerCase()}</VisuallyHidden>
          </Link>
        </div>
        {children}
      </section>
    </Card>
  );
}

function Rows({ rows }: { rows: Row[] }) {
  return (
    <dl className={styles.rows}>
      {rows.map((row, index) => (
        <div key={index} className={styles.row}>
          <dt>
            {row.label}
            {row.detail && <small>{row.detail}</small>}
          </dt>
          <dd className="tabular-nums">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function problemText(problem: Problem): string {
  const topic = problem.step === "setup" ? "Zakat date" : findStep(problem.step)!.topic;
  return `${topic}: ${problem.message}`;
}

const problemHref = (problem: Problem) =>
  problem.step === "setup" ? "/setup?from=review" : stepHref(problem.step, true);

export function ReviewScreen() {
  const [draft] = useDraft();
  const router = useRouter();
  const supported = useCalendarSupported();
  const result = toEngineInput(draft);
  const warning = priceDateWarning(draft);
  const rows = priceRows(draft);
  const { prices } = draft;

  // One line for each different thing that is missing.
  const missing = result.ok
    ? []
    : [...new Map(result.problems.map((p) => [problemText(p), problemHref(p)]))];

  return (
    <div className={styles.stack}>
      <h1 className={styles.title}>Review</h1>

      <Section title="Zakat date" editHref="/setup?from=review">
        <Rows rows={setupRows(draft, zakatGregorianDate(draft))} />
        {!supported && <p className={styles.note}>{CALENDAR_MISSING}</p>}
      </Section>

      {STEPS.map(({ id, topic }) => {
        if (id === "prices") return null;
        return (
          <Section key={id} title={topic} editHref={stepHref(id, true)}>
            {hasEntries(draft, id) ? (
              <Rows rows={assetRows(draft, id)} />
            ) : (
              <p className={styles.muted}>
                {saidNone(draft, id) ? `Skipped: ${STEP_COPY[id].skip}` : "Not answered"}
              </p>
            )}
          </Section>
        );
      })}

      <Section title="Prices" editHref={stepHref("prices", true)}>
        <Rows
          rows={[
            {
              label: "Price date",
              value: /^\d{4}-\d{2}-\d{2}$/.test(prices.date)
                ? formatGregorian(prices.date)
                : "Not entered",
            },
            { label: "Rate", value: prices.kind === "market" ? "Market" : "Buy-back" },
            {
              label: "Typed",
              value:
                prices.unit === null
                  ? "Not chosen"
                  : prices.unit === "per-tola"
                    ? "Per tola"
                    : "Per gram",
            },
            { label: "Checked by you", value: pricesConfirmed(draft) ? "Yes" : "No" },
          ]}
        />
        {rows.length > 0 && <PriceTable rows={rows} caption="Prices in both units" />}
        {warning && <p className={styles.note}>{warning}</p>}
      </Section>

      {missing.length > 0 && (
        <div id="missing">
          <h2>Still needed before calculating</h2>
          <ul className={styles.problems}>
            {missing.map(([text, href]) => (
              <li key={text}>
                <Link href={href}>{text}</Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className={styles.actions}>
        <Button
          disabled={!result.ok}
          aria-describedby={result.ok ? undefined : "missing"}
          onClick={() => router.push("/result")}
        >
          Calculate
        </Button>
      </div>
    </div>
  );
}
