// The bank deduction shown both ways, side by side (section 6). The app does
// not decide which applies.
import { formatRupees, roundUpToRupee } from "@/lib/draft/format";
import type { BankDeductionResult, PaymentScenario } from "@/lib/zakat/types";
import { SPEC_COPY } from "./flow-copy";
import { ReportRuleLink as RuleLink } from "./PrintLinks";
import styles from "./result.module.css";

const NO_AMOUNT = "No amount can be given";

function Scenario({ title, scenario }: { title: string; scenario: PaymentScenario }) {
  const { treatedAsPaidPaisas, remainingPaisas, excessPaisas } = scenario;
  return (
    <div className={styles.scenario}>
      <h3>{title}</h3>
      <dl className="tabular-nums">
        <dt>Counted as paid</dt>
        <dd>{formatRupees(treatedAsPaidPaisas)}</dd>
        <dt>Left to pay</dt>
        <dd>
          {remainingPaisas === null ? (
            NO_AMOUNT
          ) : (
            <>
              <strong>{formatRupees(roundUpToRupee(remainingPaisas))}</strong>
              <small>Exact: {formatRupees(remainingPaisas)}</small>
            </>
          )}
        </dd>
        {excessPaisas !== null && excessPaisas > 0 && (
          <>
            <dt>Deducted above the zakat amount</dt>
            <dd>{formatRupees(excessPaisas)}</dd>
          </>
        )}
      </dl>
    </div>
  );
}

/** What the person said about the balances, with the question left for a scholar. */
export function balancesNote(before: boolean | null): string {
  const said =
    before === null
      ? "You did not say whether the bank balances you entered were taken before or after this deduction."
      : `You said the bank balances you entered were taken ${before ? "before" : "after"} this deduction.`;
  return `${said} Scholars to confirm. The calculation is the same either way.`;
}

export function BankDeductionBlock({
  result,
  balancesBefore,
}: {
  result: BankDeductionResult;
  /** Leave out to show no note about the balances. */
  balancesBefore?: boolean | null;
}) {
  if (result.deductedPaisas <= 0) return null;
  const amount = formatRupees(result.deductedPaisas).replace("Rs ", "");

  return (
    <section className={styles.bank}>
      <h2>{SPEC_COPY["result.bank.title"].replace("{x}", amount)}</h2>
      <p>{SPEC_COPY["result.bank.note"]}</p>
      {balancesBefore !== undefined && <p>{balancesNote(balancesBefore)}</p>}
      <div className={styles.scenarios}>
        <Scenario title="If the bank deduction counts" scenario={result.ifCounted} />
        <Scenario title="If it does not" scenario={result.ifNotCounted} />
      </div>
      <p>
        <RuleLink id={result.ruleId} />
      </p>
    </section>
  );
}
