// The calculation being filled in, as plain data. Numbers are kept as the text
// the person typed and are converted in toEngineInput.ts.
import type { PriceUnit } from "../rates/schema";
import type { Karat } from "../zakat/types";

export interface HijriFields {
  day: string;
  month: string;
  year: string;
}

export interface WeightFields {
  tola: string;
  masha: string;
  grams: string;
}

export interface BankAccountDraft {
  id: number;
  name: string;
  balance: string;
}

export interface GoldItemDraft {
  id: number;
  name: string;
  karat: Karat | null;
  use: "worn" | "stored";
  weight: WeightFields;
}

export interface StockItemDraft {
  id: number;
  name: string;
  value: string;
}

export interface PricesDraft {
  unit: PriceUnit | null;
  /** Rule 2.5: the market rate is the default. */
  kind: "market" | "buy-back";
  /** YYYY-MM-DD */
  date: string;
  gold: Record<Karat, string>;
  silver: string;
  /** The fingerprint of the prices the person confirmed; see priceFingerprint(). */
  confirmed: string | null;
}

/** The wizard steps that hold assets. Each can be answered with "I have none". */
export type AssetStepId = "cash" | "bank" | "gold" | "silver" | "business-stock";

export interface Draft {
  person: { forWhom: "me" | "family"; name: string };
  zakatDate: HijriFields & {
    /** Days added to the calendar's Gregorian date, for moon sighting. */
    adjustment: -1 | 0 | 1;
  };
  /** Null until answered. */
  wealthFellToZero: boolean | null;
  /** Asked only when wealth fell to zero (Rule 2.2). */
  newStartDate: HijriFields;
  cash: string;
  bankAccounts: BankAccountDraft[];
  goldItems: GoldItemDraft[];
  silver: WeightFields;
  stockItems: StockItemDraft[];
  none: Partial<Record<AssetStepId, boolean>>;
  prices: PricesDraft;
  /** Gives each list item its own id. */
  nextId: number;
}

const emptyDate = (): HijriFields => ({ day: "", month: "", year: "" });
export const emptyWeight = (): WeightFields => ({ tola: "", masha: "", grams: "" });

export function emptyDraft(): Draft {
  return {
    person: { forWhom: "me", name: "" },
    zakatDate: { ...emptyDate(), adjustment: 0 },
    wealthFellToZero: null,
    newStartDate: emptyDate(),
    cash: "",
    bankAccounts: [],
    goldItems: [],
    silver: emptyWeight(),
    stockItems: [],
    none: {},
    prices: {
      unit: null,
      kind: "market",
      date: "",
      gold: { 24: "", 22: "", 21: "", 18: "" },
      silver: "",
      confirmed: null,
    },
    nextId: 1,
  };
}
