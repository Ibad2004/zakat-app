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

export interface MoneyOwedDraft {
  id: number;
  /** Who owes the money. */
  name: string;
  amount: string;
  /** The engine's terms. Null until answered. */
  expectation: "strong" | "doubtful" | null;
}

export interface ShareDraft {
  id: number;
  name: string;
  value: string;
  purpose: "trade" | "long-term" | null;
  /** Optional, and used for long-term shares only. */
  zakatablePart: string;
}

export interface PrizeBondDraft {
  id: number;
  name: string;
  value: string;
}

/** Only "resell" is a firm intention to resell. */
export type PlotIntention = "resell" | "live-in" | "build" | "rent-out" | "keep" | "unclear";

export interface PlotDraft {
  id: number;
  name: string;
  /** Current market value, never the purchase price. */
  value: string;
  intention: PlotIntention | null;
}

export interface CommitteeDraft {
  id: number;
  name: string;
  paidIn: string;
  received: string;
  /** Asked only when more was received than paid in (Rule 5.3). */
  repaidWithinYear: boolean | null;
}

export interface ProvidentFundDraft {
  id: number;
  name: string;
  contribution: "compulsory" | "voluntary" | null;
  received: boolean | null;
  amount: string;
}

export interface DueDebtDraft {
  id: number;
  name: string;
  amount: string;
}

/** How often an instalment is paid, and so how many can fall in one year. */
export const FREQUENCIES = {
  monthly: { label: "Monthly", perYear: 12 },
  quarterly: { label: "Quarterly", perYear: 4 },
  "half-yearly": { label: "Half-yearly", perYear: 2 },
  yearly: { label: "Yearly", perYear: 1 },
} as const;

export type Frequency = keyof typeof FREQUENCIES;

export interface LoanDraft {
  id: number;
  name: string;
  outstanding: string;
  instalment: string;
  /** Null until chosen. A saved debt from before this was asked has none. */
  frequency: Frequency | null;
  /** How many instalments fall in the coming Islamic year, at most the cap for the frequency. */
  count: string;
}

/**
 * Where a price came from. "user" is a price the person typed, or one they edited.
 * An automatic price keeps the name of its source and the time it was fetched.
 */
export interface PriceOrigin {
  /** "user", or the name shown to the person, such as the website. */
  source: string;
  kind: "user" | "pakistan-market" | "international-estimate";
  /** An ISO time. Null for a typed price. */
  fetchedAt: string | null;
}

export const userOrigin = (): PriceOrigin => ({ source: "user", kind: "user", fetchedAt: null });

export interface PricesDraft {
  unit: PriceUnit | null;
  /** Rule 2.5: the market rate is the default. */
  kind: "market" | "buy-back";
  /** YYYY-MM-DD */
  date: string;
  gold: Record<Karat, string>;
  silver: string;
  /** Where each price came from. A price that was typed or edited has source "user". */
  origins: { gold: Record<Karat, PriceOrigin>; silver: PriceOrigin };
  /** The fingerprint of the prices the person confirmed; see priceFingerprint(). */
  confirmed: string | null;
}

/**
 * The part of the Calculate page last worked in, which Continue opens: the date
 * ("setup"), the tiles ("owned"), a form, or the prices.
 */
export type LastStep = AssetStepId | "prices" | "setup" | "owned";

/** The wizard steps that hold answers. Each can be answered with "I have none". */
export type AssetStepId =
  | "cash"
  | "bank"
  | "gold"
  | "silver"
  | "business-stock"
  | "money-owed"
  | "shares"
  | "plots"
  | "committee"
  | "provident-fund"
  | "debts"
  | "bank-deduction";

/** The answers added in version 2 of the saved data. */
export interface LaterAnswers {
  moneyOwed: MoneyOwedDraft[];
  shares: ShareDraft[];
  prizeBonds: PrizeBondDraft[];
  plots: PlotDraft[];
  committees: CommitteeDraft[];
  providentFunds: ProvidentFundDraft[];
  dueDebts: DueDebtDraft[];
  loans: LoanDraft[];
  deferredMahr: string;
  bankDeduction: string;
  /** Whether the bank balances entered were taken before the deduction. Null until answered. */
  balancesBeforeDeduction: boolean | null;
}

/** The calendar the zakat date is typed in. The zakat year is tracked in Hijri either way. */
export type DateCalendar = "hijri" | "gregorian";

/**
 * How the person gave their zakat date: the date itself ("know"), or the day
 * they first owned the nisab ("first-owned"), from which the zakat date is
 * worked out (Rule 2.1).
 */
export type DateChoice = "know" | "first-owned";

/**
 * The answers of one form whose tile was unticked, kept so that ticking it
 * again brings them back. They are not part of the calculation.
 */
export type ParkedAnswers = Partial<
  Pick<
    Draft,
    | "cash"
    | "bankAccounts"
    | "goldItems"
    | "silver"
    | "stockItems"
    | "moneyOwed"
    | "shares"
    | "prizeBonds"
    | "plots"
    | "committees"
    | "providentFunds"
    | "dueDebts"
    | "loans"
    | "deferredMahr"
    | "bankDeduction"
    | "balancesBeforeDeduction"
  >
> & {
  /** The form had been skipped ("I have none"). */
  skipped?: boolean;
};

export interface Draft extends LaterAnswers {
  person: { forWhom: "me" | "family"; name: string };
  /**
   * The zakat date in Hijri. When it is typed in Gregorian, the Hijri fields are
   * worked out from it (see calendar.ts).
   */
  zakatDate: HijriFields & {
    /** Days added to the calendar's Gregorian date, when the local date differs. */
    adjustment: -1 | 0 | 1;
  };
  dateCalendar: DateCalendar;
  /** What was typed, when dateCalendar is "gregorian". */
  gregorianDate: HijriFields;
  /**
   * The tiles ticked on "What do you own?". Null until the person has chosen,
   * and then every form is shown.
   */
  owned: Partial<Record<AssetStepId, true>> | null;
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
  /** The page the person was last on, so that Continue can open it. Null until one is visited. */
  lastStep: LastStep | null;
  /** When the entries were last changed, as an ISO time. Null for a draft saved before this was kept. */
  lastChanged: string | null;
  /** How the zakat date was given. A draft saved before this was asked is "know". */
  dateChoice: DateChoice;
  /** The day the person first owned the nisab, in Hijri, when dateChoice is "first-owned". */
  firstOwnedDate: HijriFields;
  /** What was typed for that day, when dateCalendar is "gregorian". */
  firstOwnedGregorian: HijriFields;
  /** What was typed for the new start date, when dateCalendar is "gregorian". */
  newStartGregorian: HijriFields;
  /** The answers of unticked tiles, kept for when they are ticked again. */
  parked: Partial<Record<AssetStepId, ParkedAnswers>>;
  /** Whether "More situations" was opened, so that the rarer tiles were seen. */
  moreShown: boolean;
}

const emptyDate = (): HijriFields => ({ day: "", month: "", year: "" });
export const emptyWeight = (): WeightFields => ({ tola: "", masha: "", grams: "" });

export const emptyLaterAnswers = (): LaterAnswers => ({
  moneyOwed: [],
  shares: [],
  prizeBonds: [],
  plots: [],
  committees: [],
  providentFunds: [],
  dueDebts: [],
  loans: [],
  deferredMahr: "",
  bankDeduction: "",
  balancesBeforeDeduction: null,
});

export const emptyOrigins = (): PricesDraft["origins"] => ({
  gold: { 24: userOrigin(), 22: userOrigin(), 21: userOrigin(), 18: userOrigin() },
  silver: userOrigin(),
});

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
      origins: emptyOrigins(),
      confirmed: null,
    },
    nextId: 1,
    // Last, in the order of the saved shape, so that two drafts can be compared.
    ...emptyLaterAnswers(),
    dateCalendar: "hijri",
    gregorianDate: emptyDate(),
    owned: null,
    lastStep: null,
    lastChanged: null,
    dateChoice: "know",
    firstOwnedDate: emptyDate(),
    firstOwnedGregorian: emptyDate(),
    newStartGregorian: emptyDate(),
    parked: {},
    moreShown: false,
  };
}
