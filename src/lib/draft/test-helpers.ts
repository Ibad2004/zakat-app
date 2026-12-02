import { emptyDraft, emptyOrigins, type Draft } from "./draft";
import { priceFingerprint } from "./validate";

/** Marks the prices as checked, as ticking the box does. */
export function confirmPrices(draft: Draft): Draft {
  return { ...draft, prices: { ...draft.prices, confirmed: priceFingerprint(draft) } };
}

/** "I have none" for the steps after business stock. */
export const NO_LATER_ITEMS = {
  "money-owed": true,
  shares: true,
  plots: true,
  committee: true,
  "provident-fund": true,
  debts: true,
  "bank-deduction": true,
} as const;

/**
 * Cash, one bank account and 10 tola of 22K gold. 20 Jumada II 1448 is
 * 30 November 2026. The prices are made-up round figures, not market rates.
 */
export function exampleDraft(changes: Partial<Draft> = {}): Draft {
  const draft: Draft = {
    ...emptyDraft(),
    zakatDate: { day: "20", month: "6", year: "1448", adjustment: 0 },
    wealthFellToZero: false,
    cash: "50,000",
    bankAccounts: [{ id: 1, name: "Savings", balance: "1,50,000.50" }],
    goldItems: [
      {
        id: 2,
        name: "Bangles",
        karat: 22,
        use: "worn",
        weight: { tola: "10", masha: "", grams: "" },
      },
    ],
    none: { silver: true, "business-stock": true, ...NO_LATER_ITEMS },
    prices: {
      unit: "per-tola",
      kind: "market",
      date: "2026-11-30",
      gold: { 24: "", 22: "4,00,000", 21: "", 18: "" },
      silver: "4,500",
      origins: emptyOrigins(),
      confirmed: null,
    },
    nextId: 3,
    ...changes,
  };
  return confirmPrices(draft);
}
