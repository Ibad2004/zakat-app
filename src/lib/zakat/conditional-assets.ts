// Assets that count only in some cases, and the exclusions (sections 3 and 4).
import type { Classified } from "./assets";
import type { ExcludedItemKind, ZakatInput } from "./types";

/** Counted only with a firm intention to resell, at current market value. */
export function classifyPlots(input: ZakatInput): Classified {
  const result: Classified = { counted: [], notCounted: [] };
  for (const plot of input.plots) {
    const label = plot.label ?? "Plot or property";
    if (plot.firmResaleIntention) {
      result.counted.push({
        category: "plot",
        label,
        ruleId: "3",
        valuation: "Current market value of property held with a firm intention to resell",
        amountPaisas: plot.currentMarketValuePaisas,
      });
    } else {
      result.notCounted.push({
        category: "plot",
        label,
        ruleId: "4",
        reason:
          "No firm intention to resell: to live in, to build on, to rent out, to keep, or not yet decided. Rent or sale money you hold is counted as cash.",
        amountPaisas: plot.currentMarketValuePaisas,
      });
    }
  }
  return result;
}

/**
 * Paid in and not yet received: counted. Received more than paid in: the debt
 * side is handled in debts.ts (Rule 5.3). Validation rejects the case the doc
 * does not cover (some received, but less than was paid in).
 */
export function classifyCommittees(input: ZakatInput): Classified {
  const result: Classified = { counted: [], notCounted: [] };
  for (const committee of input.committees) {
    if (committee.receivedPaisas === 0 && committee.paidInPaisas > 0) {
      result.counted.push({
        category: "committee",
        label: committee.label ?? "Committee (BC)",
        ruleId: "3",
        valuation: "Total paid in so far, not yet received",
        amountPaisas: committee.paidInPaisas,
      });
    }
  }
  return result;
}

/** Compulsory and not received: not counted. A chosen deduction is counted. */
export function classifyProvidentFunds(input: ZakatInput): Classified {
  const result: Classified = { counted: [], notCounted: [] };
  for (const fund of input.providentFunds) {
    const label = fund.label ?? "Provident fund";
    if (fund.contribution === "compulsory" && !fund.received) {
      result.notCounted.push({
        category: "provident-fund",
        label,
        ruleId: "4",
        reason: "Deducted compulsorily and not yet received. It is not counted until received.",
        amountPaisas: fund.amountPaisas,
      });
    } else if (fund.amountPaisas > 0) {
      result.counted.push({
        category: "provident-fund",
        label,
        // Section 4's provident fund row also says when it is counted.
        ruleId: "4",
        valuation: fund.received
          ? "Received amount still held and not entered anywhere else"
          : "The part you chose to have deducted, counted every year",
        amountPaisas: fund.amountPaisas,
      });
    }
  }
  return result;
}

const PERSONAL_USE = "Personal-use item.";
const EQUIPMENT = "Personal equipment is not counted, however expensive.";
const STONES = "Not counted unless bought to trade.";

const EXCLUDED: Record<ExcludedItemKind, { label: string; reason: string }> = {
  home: { label: "The house you live in", reason: PERSONAL_USE },
  car: { label: "Your car", reason: PERSONAL_USE },
  clothes: { label: "Clothes", reason: PERSONAL_USE },
  furniture: { label: "Furniture", reason: PERSONAL_USE },
  utensils: { label: "Utensils", reason: PERSONAL_USE },
  appliances: { label: "Household appliances", reason: PERSONAL_USE },
  "personal-electronics": { label: "Phone, laptop, TV and similar", reason: EQUIPMENT },
  "precious-stones": { label: "Diamonds and precious stones", reason: STONES },
  platinum: { label: "Platinum", reason: STONES },
};

export function classifyOtherItems(input: ZakatInput): Classified {
  const result: Classified = { counted: [], notCounted: [] };
  for (const item of input.otherItems) {
    const label = item.label ?? EXCLUDED[item.kind].label;
    if (item.boughtToTrade) {
      result.counted.push({
        category: "other-item",
        label,
        ruleId: "4",
        valuation: "Bought to trade, at the market value you entered",
        // Validation requires a value for an item bought to trade.
        amountPaisas: item.valuePaisas!,
      });
    } else {
      result.notCounted.push({
        category: "other-item",
        label,
        ruleId: "4",
        reason: EXCLUDED[item.kind].reason,
        amountPaisas: item.valuePaisas ?? null,
      });
    }
  }
  return result;
}
