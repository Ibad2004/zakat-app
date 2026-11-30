// Debts that may be subtracted (section 5). Rule 5.5 (unpaid zakat from past
// years) is outside the first release, so there is no input for it.
import type { Committee, DebtLine, LongTermDebt, LongTermDebtMethod, ZakatInput } from "./types";

/** Rule 5.1 */
export function dueNowDebts(input: ZakatInput): DebtLine[] {
  return input.debts.shortTerm.map((debt) => ({
    label: debt.label ?? "Debt due now",
    ruleId: "5.1",
    owedPaisas: debt.amountPaisas,
    subtractedPaisas: debt.amountPaisas,
    reason: "Due now, so subtracted in full.",
  }));
}

const LONG_TERM_REASON: Record<LongTermDebtMethod, string> = {
  "one-year": "Only the instalments due in the coming Islamic year are subtracted.",
  "next-instalment":
    "Setting for an open point: only the next single instalment is subtracted.",
  "full-outstanding":
    "Setting for an open point: the full outstanding debt is subtracted.",
};

/** Never more than is still owed, whichever method is chosen. */
export function longTermSubtraction(debt: LongTermDebt, method: LongTermDebtMethod): number {
  const wanted = {
    "one-year": debt.instalmentPaisas * debt.instalmentsDueInComingYear,
    "next-instalment": debt.instalmentPaisas,
    "full-outstanding": debt.outstandingPaisas,
  }[method];
  return Math.min(wanted, debt.outstandingPaisas);
}

/** Rule 5.2 */
export function longTermDebts(input: ZakatInput, method: LongTermDebtMethod): DebtLine[] {
  return input.debts.longTerm.map((debt) => ({
    label: debt.label ?? "Debt paid in instalments",
    ruleId: "5.2",
    owedPaisas: debt.outstandingPaisas,
    subtractedPaisas: longTermSubtraction(debt, method),
    reason: LONG_TERM_REASON[method],
  }));
}

export const committeeExcessPaisas = (committee: Committee) =>
  Math.max(committee.receivedPaisas - committee.paidInPaisas, 0);

/** Rule 5.3 */
export function committeeDebts(input: ZakatInput): DebtLine[] {
  return input.committees
    .filter((committee) => committeeExcessPaisas(committee) > 0)
    .map((committee) => {
      const owed = committeeExcessPaisas(committee);
      const withinYear = committee.excessRepaidWithinComingYear === true;
      return {
        label: committee.label ?? "Committee (BC) received early",
        ruleId: "5.3",
        owedPaisas: owed,
        subtractedPaisas: withinYear ? owed : 0,
        reason: withinYear
          ? "Received more than paid in, and the difference will be paid back within the coming Islamic year."
          : "Not subtracted: the difference will not be paid back within the coming Islamic year.",
      };
    });
}

/** Rule 5.4: listed so that it is visible, never subtracted. */
export function deferredMahr(input: ZakatInput): DebtLine[] {
  const owed = input.debts.deferredMahrPaisas;
  if (owed === 0) return [];
  return [
    {
      label: "Deferred mahr",
      ruleId: "5.4",
      owedPaisas: owed,
      subtractedPaisas: 0,
      reason: "The app does not subtract deferred mahr. Ask a scholar.",
    },
  ];
}

export function listDebts(input: ZakatInput, method: LongTermDebtMethod): DebtLine[] {
  return [
    ...dueNowDebts(input),
    ...longTermDebts(input, method),
    ...committeeDebts(input),
    ...deferredMahr(input),
  ];
}
