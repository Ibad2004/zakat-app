"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { sumPaisas } from "@/lib/zakat/money";
import {
  FREQUENCIES,
  type AssetStepId,
  type Draft,
  type HijriFields,
  type WeightFields,
} from "@/lib/draft/draft";
import { formatGrams, formatRupees } from "@/lib/draft/format";
import { formatGregorian, hijriMonthNames } from "@/lib/draft/hijri";
import { dateSummary } from "@/lib/draft/dateSummary";
import { parseRupees } from "@/lib/draft/parse";
import { isOwned, TILES } from "@/lib/draft/flow";
import { inSentence, stepHref, STEPS } from "@/lib/draft/steps";
import { toEngineInput } from "@/lib/draft/toEngineInput";
import { useDraft, useRecordVisit } from "@/lib/draft/useDraft";
import {
  hasEntries,
  hasExcess,
  priceDateWarning,
  pricesConfirmed,
  saidNone,
  zakatGregorianDate,
} from "@/lib/draft/validate";
import { parseWeight } from "@/lib/draft/weight";
import { todayLocal } from "@/lib/draft/zakatYear";
import { Button } from "./Button";
import { Card } from "./Card";
import { NotYetDueNotice } from "./DateSummaryView";
import { CALENDAR_MISSING, STEP_COPY } from "./flow-copy";
import { PLOT_INTENTIONS } from "./InvestmentSteps";
import { loanSubtraction } from "./CommitteeDebtSteps";
import styles from "./form.module.css";
import { priceRows, PriceTable } from "./PriceTable";
import { PriceSources } from "./PriceSources";
import { ErrorBox } from "./ErrorBox";
import { ProblemList } from "./ProblemList";
import { DATE_CHOICES } from "./SetupScreen";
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

const answer = (value: boolean | null, yes: string, no: string) =>
  value === null ? "not answered" : value ? yes : no;

const totalRow = (texts: string[], label = "Total"): Row => ({ label, value: total(texts) });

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
    case "money-owed":
      return [
        ...draft.moneyOwed.map((item, i) => ({
          label: item.name.trim() || `Loan ${i + 1}`,
          detail:
            item.expectation === null
              ? "not answered"
              : item.expectation === "strong"
                ? "strong: expected back"
                : "doubtful: not expected back",
          value: money(item.amount),
        })),
        totalRow(draft.moneyOwed.map((item) => item.amount)),
      ];
    case "shares":
      return [
        ...draft.shares.map((item, i) => ({
          label: item.name.trim() || `Shares ${i + 1}`,
          detail: join(
            item.purpose === null
              ? "purpose not chosen"
              : item.purpose === "trade"
                ? "bought to trade"
                : "held long term",
            item.purpose === "long-term" && item.zakatablePart.trim()
              ? `zakatable part ${money(item.zakatablePart)}`
              : item.purpose === "long-term"
                ? "full value counted"
                : undefined,
          ),
          value: money(item.value),
        })),
        ...draft.prizeBonds.map((item, i) => ({
          label: item.name.trim() || `Prize bonds ${i + 1}`,
          detail: "face value",
          value: money(item.value),
        })),
        totalRow([...draft.shares, ...draft.prizeBonds].map((item) => item.value)),
      ];
    case "plots":
      return [
        ...draft.plots.map((item, i) => ({
          label: item.name.trim() || `Plot ${i + 1}`,
          detail:
            PLOT_INTENTIONS.find((choice) => choice.value === item.intention)?.label ??
            "intention not chosen",
          value: money(item.value),
        })),
        totalRow(draft.plots.map((item) => item.value)),
      ];
    case "committee":
      return draft.committees.map((item, i) => ({
        label: item.name.trim() || `Committee ${i + 1}`,
        detail: join(
          `paid in ${money(item.paidIn)}`,
          `received ${money(item.received)}`,
          hasExcess(item)
            ? `extra repaid within the year: ${answer(item.repaidWithinYear, "yes", "no")}`
            : undefined,
        ),
        value: money(item.paidIn),
      }));
    case "provident-fund":
      return [
        ...draft.providentFunds.map((item, i) => ({
          label: item.name.trim() || `Provident fund ${i + 1}`,
          detail: join(
            item.contribution ?? "deduction not chosen",
            answer(item.received, "received", "not received"),
          ),
          value: money(item.amount),
        })),
        totalRow(draft.providentFunds.map((item) => item.amount)),
      ];
    case "debts": {
      const loans = draft.loans.map((loan, i) => {
        const result = loanSubtraction(loan);
        return {
          label: loan.name.trim() || `Instalment debt ${i + 1}`,
          detail: join(
            `owed ${money(loan.outstanding)}`,
            `instalment ${money(loan.instalment)}`,
            loan.frequency === null
              ? "how often paid: not chosen"
              : FREQUENCIES[loan.frequency].label.toLowerCase(),
            `${loan.count.trim() || "?"} in the coming year`,
          ),
          value: result ? formatRupees(result.subtracted) : "Check the amounts",
        };
      });
      return [
        ...draft.dueDebts.map((debt, i) => ({
          label: debt.name.trim() || `Debt due now ${i + 1}`,
          detail: "due now",
          value: money(debt.amount),
        })),
        ...loans,
        ...(draft.deferredMahr.trim()
          ? [
              {
                label: "Deferred mahr",
                detail: "listed, not subtracted",
                value: money(draft.deferredMahr),
              },
            ]
          : []),
      ];
    }
    case "bank-deduction":
      return [
        { label: "Deducted on 1st Ramadan", value: money(draft.bankDeduction) },
        ...(draft.bankDeduction.trim() && money(draft.bankDeduction) !== "Rs 0"
          ? [
              {
                label: "Bank balances taken before the deduction",
                detail: "scholars to confirm",
                value:
                  draft.balancesBeforeDeduction === null
                    ? "Not answered"
                    : draft.balancesBeforeDeduction
                      ? "Yes"
                      : "No",
              },
            ]
          : []),
      ];
  }
}

function setupRows(draft: Draft, gregorian: string | null): Row[] {
  const months = hijriMonthNames();
  const hijri = ({ day, month, year }: HijriFields) =>
    day && month && year ? `${day} ${months[Number(month) - 1]} ${year} AH` : "Not entered";
  const correction = { [-1]: "One day earlier", 0: "Matches", 1: "One day later" } as const;

  return [
    { label: "For", value: draft.person.forWhom === "me" ? "Me" : "A family member" },
    ...(draft.person.name.trim() ? [{ label: "Name", value: draft.person.name.trim() }] : []),
    {
      label: "Date given",
      value: draft.dateChoice === "know" ? DATE_CHOICES.know : DATE_CHOICES["first-owned"],
    },
    ...(draft.dateChoice === "first-owned"
      ? [{ label: "First owned the nisab (Hijri)", value: hijri(draft.firstOwnedDate) }]
      : []),
    { label: "Zakat date (Hijri)", value: hijri(draft.zakatDate) },
    { label: "Gregorian date", value: gregorian ? formatGregorian(gregorian) : "Not available" },
    { label: "Date typed in", value: draft.dateCalendar === "hijri" ? "Hijri" : "Gregorian" },
    { label: "Local date adjustment", value: correction[draft.zakatDate.adjustment] },
    {
      label: "Wealth fell to zero this zakat year",
      // A link on the date step: not choosing it means no.
      value: draft.wealthFellToZero ? "Yes" : "No",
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
            Edit <VisuallyHidden>{inSentence(title)}</VisuallyHidden>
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

export function ReviewScreen() {
  const [draft] = useDraft();
  useRecordVisit("review");
  const router = useRouter();
  const supported = useCalendarSupported();
  const result = toEngineInput(draft);
  const warning = priceDateWarning(draft);
  const rows = priceRows(draft);
  const { prices } = draft;
  // Worked out from the dates as the date step does (section 1, Rule 2.1).
  const summary = dateSummary(draft, todayLocal());

  return (
    <div className={styles.stack}>
      <h1 className={styles.title}>Review</h1>

      <Section title="Zakat date" editHref="/setup?from=review">
        <Rows rows={setupRows(draft, zakatGregorianDate(draft))} />
        {!supported && <p className={styles.note}>{CALENDAR_MISSING}</p>}
        {summary && <NotYetDueNotice summary={summary} />}
      </Section>

      {draft.owned !== null && (
        <Section title="What you own" editHref="/owned?from=review">
          <p>
            {TILES.filter((tile) => draft.owned?.[tile.id])
              .map((tile) => tile.label)
              .join(", ") || "Nothing ticked"}
          </p>
        </Section>
      )}

      {STEPS.map(({ id, topic }) => {
        // Only the forms that were ticked are shown.
        if (id === "prices" || !isOwned(draft, id)) return null;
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
        <PriceSources draft={draft} />
        {warning && <p className={styles.note}>{warning}</p>}
      </Section>

      {!result.ok && (
        <ErrorBox id="missing" alert>
          <h2>Still needed before calculating</h2>
          <p>Calculate works once these are done. Each line opens the form that fixes it.</p>
          <ProblemList problems={result.problems} />
        </ErrorBox>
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
