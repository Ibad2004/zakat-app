// What is counted (section 3). One function for each kind of asset.
import { gramsToMilligrams, metalValuePaisas } from "./money";
import type { GoldWeight } from "./nisab";
import type { CountedLine, Karat, NotCountedLine, ZakatInput } from "./types";

export interface Classified {
  counted: CountedLine[];
  notCounted: NotCountedLine[];
}

export function combine(...parts: Classified[]): Classified {
  return {
    counted: parts.flatMap((p) => p.counted),
    notCounted: parts.flatMap((p) => p.notCounted),
  };
}

const onlyCounted = (counted: CountedLine[]): Classified => ({
  counted: counted.filter((line) => line.amountPaisas > 0),
  notCounted: [],
});

export function countCash(input: ZakatInput): Classified {
  return onlyCounted([
    {
      category: "cash",
      label: "Cash at home",
      ruleId: "3",
      valuation: "Amount held",
      amountPaisas: input.cashPaisas,
    },
  ]);
}

/** All accounts, including money received during the year (Rule 2.3). */
export function countBankBalances(input: ZakatInput): Classified {
  return onlyCounted(
    input.bankBalances.map((account) => ({
      category: "bank",
      label: account.label ?? "Bank account",
      ruleId: "3",
      valuation: "Balance on the calculation day",
      amountPaisas: account.amountPaisas,
    })),
  );
}

const KARATS: readonly Karat[] = [24, 22, 21, 18];

export function goldWeights(input: ZakatInput): GoldWeight[] {
  return KARATS.map((karat) => ({
    karat,
    milligrams: input.gold
      .filter((item) => item.karat === karat)
      .reduce((total, item) => total + gramsToMilligrams(item.grams), 0),
  })).filter((weight) => weight.milligrams > 0);
}

/** Worn and stored gold are both counted, each karat at its own price (Rule 2.6). */
export function countGold(input: ZakatInput): Classified {
  return onlyCounted(
    goldWeights(input).map(({ karat, milligrams }) => {
      const worn = input.gold
        .filter((item) => item.karat === karat && item.use === "worn")
        .reduce((total, item) => total + gramsToMilligrams(item.grams), 0);
      return {
        category: "gold",
        label: `Gold ${karat}K`,
        ruleId: "3",
        valuation: `Weight of gold only, at the ${karat}K price per gram (Rules 2.5, 2.6). Worn jewellery is included`,
        // Validation guarantees a price for every karat that has weight.
        amountPaisas: metalValuePaisas(milligrams, input.rates.goldPerGramPaisas[karat]!),
        weight: {
          totalMilligrams: milligrams,
          wornMilligrams: worn,
          storedMilligrams: milligrams - worn,
        },
      };
    }),
  );
}

export function countSilver(input: ZakatInput): Classified {
  const milligrams = gramsToMilligrams(input.silverGrams);
  return onlyCounted([
    {
      category: "silver",
      label: "Silver",
      ruleId: "3",
      valuation: "Weight of silver only, at the silver price per gram (Rule 2.5)",
      amountPaisas: metalValuePaisas(milligrams, input.rates.silverPerGramPaisas),
      weight: { totalMilligrams: milligrams },
    },
  ]);
}

export function countBusinessStock(input: ZakatInput): Classified {
  return onlyCounted(
    input.businessStock.map((stock) => ({
      category: "business-stock",
      label: stock.label ?? "Business stock",
      ruleId: "3",
      valuation: "Market value on the calculation day",
      amountPaisas: stock.marketValuePaisas,
    })),
  );
}

/** Expected back: counted. Not expected back: not counted (section 4). */
export function countMoneyOwed(input: ZakatInput): Classified {
  const result: Classified = { counted: [], notCounted: [] };
  for (const loan of input.moneyOwedToThem) {
    const label = loan.label ?? "Money owed to you";
    if (loan.expectation === "strong") {
      result.counted.push({
        category: "money-owed",
        label,
        ruleId: "3",
        valuation: "Amount owed",
        amountPaisas: loan.amountPaisas,
      });
    } else {
      result.notCounted.push({
        category: "money-owed",
        label,
        ruleId: "4",
        reason: "Not expected back. Nothing is owed on it unless it is repaid.",
        amountPaisas: loan.amountPaisas,
      });
    }
  }
  return result;
}

export function countShares(input: ZakatInput): Classified {
  const result: Classified = { counted: [], notCounted: [] };
  for (const share of input.shares) {
    const label = share.label ?? "Shares";
    const part = share.zakatablePartPaisas;
    result.counted.push({
      category: "shares",
      label,
      ruleId: "3",
      valuation:
        share.purpose === "trade"
          ? "Shares bought to trade, at market value"
          : part === undefined
            ? "Long-term shares at full market value, because no zakatable part was entered"
            : "Long-term shares: the zakatable part you entered",
      amountPaisas: part ?? share.marketValuePaisas,
    });
    if (part !== undefined && part < share.marketValuePaisas) {
      result.notCounted.push({
        category: "shares",
        label,
        ruleId: "3",
        reason: "Outside the zakatable part of the company that you entered.",
        amountPaisas: share.marketValuePaisas - part,
      });
    }
  }
  return result;
}

export function countPrizeBonds(input: ZakatInput): Classified {
  return onlyCounted(
    input.prizeBonds.map((bond) => ({
      category: "prize-bond",
      label: bond.label ?? "Prize bonds",
      ruleId: "3",
      valuation: "Face value",
      amountPaisas: bond.faceValuePaisas,
    })),
  );
}
