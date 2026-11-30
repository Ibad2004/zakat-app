// Input and output types for one person's zakat calculation.
// Rules: docs/zakat-rules.md. All money is a whole number of paisas.

/**
 * A reference into docs/zakat-rules.md: either a section number ("3") or a
 * numbered rule ("5.2").
 */
export type RuleId =
  | "1" | "1.1" | "1.2" | "1.3" | "1.4"
  | "2.1" | "2.2" | "2.3" | "2.4" | "2.5" | "2.6"
  | "3"
  | "4"
  | "5" | "5.1" | "5.2" | "5.3" | "5.4"
  | "6"
  | "7"
  | "8"
  | "9";

export type Paisas = number;

export type Karat = 24 | 22 | 21 | 18;

export interface HijriDate {
  year: number;
  month: number;
  day: number;
}

export interface Rates {
  /** Price per gram for each karat held. A karat price is never derived from another. */
  goldPerGramPaisas: Partial<Record<Karat, Paisas>>;
  silverPerGramPaisas: Paisas;
  /** Rule 2.5: the market rate is the default; the buy-back rate is the user's choice. */
  kind: "market" | "buy-back";
  /** Where the rate came from, so the result can show which rate was used. */
  source: "current" | "last-saved" | "user";
  /** The single day the prices belong to, as YYYY-MM-DD. Never an average. */
  date: string;
}

export interface GoldHolding {
  label?: string;
  karat: Karat;
  /** Weight of the gold only, without stones. At most 3 decimal places. */
  grams: number;
  use: "worn" | "stored";
}

export interface NamedAmount {
  label?: string;
  amountPaisas: Paisas;
}

export interface BusinessStock {
  label?: string;
  marketValuePaisas: Paisas;
}

export interface MoneyOwed extends NamedAmount {
  /** "strong": expected to come back. "doubtful": not expected back. */
  expectation: "strong" | "doubtful";
}

export interface ShareHolding {
  label?: string;
  purpose: "trade" | "long-term";
  marketValuePaisas: Paisas;
  /** Long-term shares only: the zakatable part, when the user knows it. */
  zakatablePartPaisas?: Paisas;
}

export interface PrizeBond {
  label?: string;
  faceValuePaisas: Paisas;
}

export interface Plot {
  label?: string;
  currentMarketValuePaisas: Paisas;
  /** The intention held now. A plot whose intention changed to keeping it is false. */
  firmResaleIntention: boolean;
}

export interface Committee {
  label?: string;
  paidInPaisas: Paisas;
  receivedPaisas: Paisas;
  /** Required when more has been received than paid in (Rule 5.3). */
  excessRepaidWithinComingYear?: boolean;
}

export interface ProvidentFund {
  label?: string;
  contribution: "compulsory" | "voluntary";
  received: boolean;
  /** Not received: the amount in the fund. Received: the part still held and not entered elsewhere. */
  amountPaisas: Paisas;
}

export type ExcludedItemKind =
  | "home"
  | "car"
  | "clothes"
  | "furniture"
  | "utensils"
  | "appliances"
  | "personal-electronics"
  | "precious-stones"
  | "platinum";

export interface OtherItem {
  label?: string;
  kind: ExcludedItemKind;
  valuePaisas?: Paisas;
  /** Only for precious stones (including diamonds) and platinum. */
  boughtToTrade?: boolean;
}

export interface LongTermDebt {
  label?: string;
  outstandingPaisas: Paisas;
  instalmentPaisas: Paisas;
  instalmentsDueInComingYear: number;
}

export interface Debts {
  /** Debts due now (Rule 5.1). */
  shortTerm: NamedAmount[];
  /** Debts paid in instalments (Rule 5.2). */
  longTerm: LongTermDebt[];
  deferredMahrPaisas: Paisas;
}

/** Section 9, long-term debts. The default is the one-year rule (Rule 5.2). */
export type LongTermDebtMethod = "one-year" | "next-instalment" | "full-outstanding";

export interface Options {
  longTermDebtMethod: LongTermDebtMethod;
}

/** One person's holdings. Each family member is calculated separately. */
export interface ZakatInput {
  zakatDate: HijriDate;
  /** Rule 2.2: net wealth reaching zero restarts the year. */
  wealthFellToZeroSinceYearStart: boolean;
  rates: Rates;
  cashPaisas: Paisas;
  bankBalances: NamedAmount[];
  gold: GoldHolding[];
  silverGrams: number;
  businessStock: BusinessStock[];
  moneyOwedToThem: MoneyOwed[];
  shares: ShareHolding[];
  prizeBonds: PrizeBond[];
  plots: Plot[];
  committees: Committee[];
  providentFunds: ProvidentFund[];
  otherItems: OtherItem[];
  debts: Debts;
  /** What the bank already deducted on 1st Ramadan. Zero if nothing. */
  bankDeductionPaisas: Paisas;
  options?: Partial<Options>;
}

export type Category =
  | "cash"
  | "bank"
  | "gold"
  | "silver"
  | "business-stock"
  | "money-owed"
  | "shares"
  | "prize-bond"
  | "plot"
  | "committee"
  | "provident-fund"
  | "other-item";

export interface CountedLine {
  category: Category;
  label: string;
  ruleId: RuleId;
  /** How the amount was valued. */
  valuation: string;
  amountPaisas: Paisas;
  /** Set on gold and silver lines. */
  weight?: { totalMilligrams: number; wornMilligrams?: number; storedMilligrams?: number };
}

export interface NotCountedLine {
  category: Category;
  label: string;
  ruleId: RuleId;
  reason: string;
  /** Null when no value was given. */
  amountPaisas: Paisas | null;
}

export interface DebtLine {
  label: string;
  ruleId: RuleId;
  owedPaisas: Paisas;
  subtractedPaisas: Paisas;
  reason: string;
}

export interface NisabResult {
  metal: "gold" | "silver";
  ruleId: RuleId;
  reason: string;
  milligrams: number;
  /** "weight": gold weight is compared. "value": net wealth is compared. */
  comparedBy: "weight" | "value";
  /** The nisab in money. Null when the doc does not say which karat price to use. */
  valuePaisas: Paisas | null;
}

export type Status =
  | "due"
  | "not-due"
  /** Rule 2.2: a new start date is needed before anything can be decided. */
  | "year-restarted"
  /** The rules document does not decide this case. */
  | "undetermined";

export interface PaymentScenario {
  treatedAsPaidPaisas: Paisas;
  /** Null when the zakat amount is not decided. */
  remainingPaisas: Paisas | null;
  /** Deducted above the zakat amount. Null when the zakat amount is not decided. */
  excessPaisas: Paisas | null;
}

export interface BankDeductionResult {
  ruleId: RuleId;
  deductedPaisas: Paisas;
  ifCounted: PaymentScenario;
  ifNotCounted: PaymentScenario;
  note: string;
}

export interface Note {
  ruleId: RuleId;
  message: string;
}

export type OpenPointId =
  | "bank-deduction"
  | "price-day"
  | "long-term-debts"
  | "deferred-mahr"
  | "long-term-shares"
  | "money-lent"
  | "committee"
  | "prize-bonds"
  | "overall-review";

export interface OpenPoint {
  id: OpenPointId;
  ruleId: RuleId;
  question: string;
  /** What this calculation did. */
  applied: string;
  /** True when something the person entered depends on this point. */
  affectsThisResult: boolean;
}

export interface ZakatReport {
  fiqh: "hanafi";
  zakatDate: HijriDate;
  ratesUsed: Rates;
  options: Options;
  counted: CountedLine[];
  notCounted: NotCountedLine[];
  debts: DebtLine[];
  totalCountedPaisas: Paisas;
  totalDebtsSubtractedPaisas: Paisas;
  /** Counted minus subtracted debts. Zero or below means no zakat. */
  netWealthPaisas: number;
  nisab: NisabResult;
  status: Status;
  /** Null when the status is "year-restarted" or "undetermined". */
  due: boolean | null;
  zakatPaisas: Paisas | null;
  zakatRuleId: RuleId;
  explanation: Note;
  bankDeduction: BankDeductionResult;
  notes: Note[];
  openPoints: OpenPoint[];
}

export interface InputError {
  /** Dotted path to the field, such as "bankBalances.0.amountPaisas". */
  path: string;
  message: string;
}

export type ZakatResult =
  | { ok: true; report: ZakatReport }
  | { ok: false; errors: InputError[] };
