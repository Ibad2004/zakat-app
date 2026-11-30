// Bank deduction on 1st Ramadan (section 6). Scholars differ, so both results
// are always returned and neither is chosen. The government figure that decides
// whether a bank deducts is not the Shariah nisab and is not used here or
// anywhere in the calculation.
import type { BankDeductionResult, PaymentScenario } from "./types";

function scenario(zakatPaisas: number | null, paidPaisas: number): PaymentScenario {
  return {
    treatedAsPaidPaisas: paidPaisas,
    remainingPaisas: zakatPaisas === null ? null : Math.max(zakatPaisas - paidPaisas, 0),
    excessPaisas: zakatPaisas === null ? null : Math.max(paidPaisas - zakatPaisas, 0),
  };
}

export function bankDeductionBothWays(
  zakatPaisas: number | null,
  deductedPaisas: number,
): BankDeductionResult {
  return {
    ruleId: "6",
    deductedPaisas,
    ifCounted: scenario(zakatPaisas, deductedPaisas),
    ifNotCounted: scenario(zakatPaisas, 0),
    note: "Scholars differ on whether the bank's deduction counts as zakat paid. The app does not decide. Ask your scholar which result applies to you.",
  };
}
