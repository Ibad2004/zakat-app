// The calculation for one person, following the steps of section 7.
import {
  combine,
  countBankBalances,
  countBusinessStock,
  countCash,
  countGold,
  countMoneyOwed,
  countPrizeBonds,
  countShares,
  countSilver,
  goldWeights,
  type Classified,
} from "./assets";
import { bankDeductionBothWays } from "./bank-deduction";
import {
  classifyCommittees,
  classifyOtherItems,
  classifyPlots,
  classifyProvidentFunds,
} from "./conditional-assets";
import { listDebts } from "./debts";
import { sumPaisas, zakatOnPaisas } from "./money";
import { goldNisabCheck, isGoldOnly, silverNisabCheck, type NisabCheck } from "./nisab";
import { listNotes, listOpenPoints } from "./open-points";
import { parseInput } from "./schema";
import type { Note, Options, Status, ZakatInput, ZakatReport, ZakatResult } from "./types";

export const DEFAULT_OPTIONS: Options = { longTermDebtMethod: "one-year" };

/** Step 1 */
export function classifyAssets(input: ZakatInput): Classified {
  return combine(
    countCash(input),
    countBankBalances(input),
    countGold(input),
    countSilver(input),
    countBusinessStock(input),
    countMoneyOwed(input),
    countShares(input),
    countPrizeBonds(input),
    classifyPlots(input),
    classifyCommittees(input),
    classifyProvidentFunds(input),
    classifyOtherItems(input),
  );
}

/** Step 3 */
function checkNisab(
  input: ZakatInput,
  assets: Classified,
  netWealthPaisas: number,
  debtsPaisas: number,
): NisabCheck {
  if (isGoldOnly(assets.counted)) {
    return goldNisabCheck(netWealthPaisas, debtsPaisas, goldWeights(input), input.rates);
  }
  const owned = assets.counted.filter((line) => line.amountPaisas > 0);
  const onlySilver = owned.length > 0 && owned.every((line) => line.category === "silver");
  return silverNisabCheck(netWealthPaisas, input.rates, onlySilver);
}

interface Decision {
  status: Status;
  due: boolean | null;
  zakatPaisas: number | null;
  explanation: Note;
}

/** Steps 4 and 5 */
function decide(input: ZakatInput, netWealthPaisas: number, check: NisabCheck): Decision {
  if (input.wealthFellToZeroSinceYearStart) {
    return {
      status: "year-restarted",
      due: null,
      zakatPaisas: null,
      explanation: {
        ruleId: "2.2",
        message:
          "Your net wealth fell to zero during the year, so the year restarts. Enter the new start date.",
      },
    };
  }
  if (netWealthPaisas <= 0) {
    return {
      status: "not-due",
      due: false,
      zakatPaisas: 0,
      explanation: {
        ruleId: "5",
        message: "No zakat due. After debts, your net wealth is zero or less.",
      },
    };
  }
  if (check.meets === null) {
    return {
      status: "undetermined",
      due: null,
      zakatPaisas: null,
      explanation: {
        ruleId: "1.2",
        message:
          "You own only gold, of more than one karat, and have debts. The rules do not say which karat's price values the gold nisab, and the answer depends on it. Ask a scholar.",
      },
    };
  }
  if (!check.meets) {
    return {
      status: "not-due",
      due: false,
      zakatPaisas: 0,
      explanation: {
        ruleId: "7",
        message: "No zakat due. Your net wealth is below the nisab.",
      },
    };
  }
  return {
    status: "due",
    due: true,
    zakatPaisas: zakatOnPaisas(netWealthPaisas),
    explanation: {
      ruleId: "1.4",
      message: "Zakat is 2.5% of your whole net wealth, not only the part above the nisab.",
    },
  };
}

function buildReport(input: ZakatInput): ZakatReport {
  const options: Options = {
    longTermDebtMethod:
      input.options?.longTermDebtMethod ?? DEFAULT_OPTIONS.longTermDebtMethod,
  };

  const assets = classifyAssets(input);
  const debts = listDebts(input, options.longTermDebtMethod);

  const totalCountedPaisas = sumPaisas(assets.counted.map((line) => line.amountPaisas));
  const totalDebtsSubtractedPaisas = sumPaisas(debts.map((line) => line.subtractedPaisas));
  // Step 2
  const netWealthPaisas = totalCountedPaisas - totalDebtsSubtractedPaisas;

  const check = checkNisab(input, assets, netWealthPaisas, totalDebtsSubtractedPaisas);
  const decision = decide(input, netWealthPaisas, check);

  return {
    fiqh: "hanafi",
    zakatDate: input.zakatDate,
    ratesUsed: input.rates,
    options,
    counted: assets.counted,
    notCounted: assets.notCounted,
    debts,
    totalCountedPaisas,
    totalDebtsSubtractedPaisas,
    netWealthPaisas,
    nisab: check.nisab,
    ...decision,
    zakatRuleId: "1.4",
    // Step 6
    bankDeduction: bankDeductionBothWays(decision.zakatPaisas, input.bankDeductionPaisas),
    notes: listNotes(input),
    openPoints: listOpenPoints(input, options),
  };
}

/** Takes unchecked input. Invalid input is rejected and nothing is calculated. */
export function calculateZakat(raw: unknown): ZakatResult {
  const parsed = parseInput(raw);
  if (!parsed.ok) return { ok: false, errors: parsed.errors };
  return { ok: true, report: buildReport(parsed.input) };
}
