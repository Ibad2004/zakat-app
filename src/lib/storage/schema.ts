// The shape of saved data. Anything read from the device or from a backup file
// is checked against it before it is used.
import { z } from "zod";
import { emptyLaterAnswers, type Draft } from "../draft/draft";
import type { Status } from "../zakat/types";

export const DATA_VERSION = 2;

// Far above anything the screens can produce. Text inputs stop at 200.
const text = () => z.string().max(1000);
const list = <Item extends z.ZodType>(item: Item) => z.array(item).max(1000);
const id = () => z.number().int().min(1);

const hijriFields = { day: text(), month: text(), year: text() };
const weight = z.strictObject({ tola: text(), masha: text(), grams: text() });

/** Version 1: before the steps after business stock. */
const draftShapeV1 = z.strictObject({
  person: z.strictObject({ forWhom: z.enum(["me", "family"]), name: text() }),
  zakatDate: z.strictObject({
    ...hijriFields,
    adjustment: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
  }),
  wealthFellToZero: z.boolean().nullable(),
  newStartDate: z.strictObject(hijriFields),
  cash: text(),
  bankAccounts: list(z.strictObject({ id: id(), name: text(), balance: text() })),
  goldItems: list(
    z.strictObject({
      id: id(),
      name: text(),
      karat: z.union([z.literal(24), z.literal(22), z.literal(21), z.literal(18)]).nullable(),
      use: z.enum(["worn", "stored"]),
      weight,
    }),
  ),
  silver: weight,
  stockItems: list(z.strictObject({ id: id(), name: text(), value: text() })),
  none: z.strictObject({
    cash: z.boolean().optional(),
    bank: z.boolean().optional(),
    gold: z.boolean().optional(),
    silver: z.boolean().optional(),
    "business-stock": z.boolean().optional(),
  }),
  prices: z.strictObject({
    unit: z.enum(["per-gram", "per-tola"]).nullable(),
    kind: z.enum(["market", "buy-back"]),
    date: text(),
    gold: z.strictObject({ 24: text(), 22: text(), 21: text(), 18: text() }),
    silver: text(),
    // Holds all the prices together, so it can be longer than one field.
    confirmed: z.string().max(10_000).nullable(),
  }),
  nextId: id(),
});

const yesNo = () => z.boolean().nullable();
const named = { id: id(), name: text() };

const draftShape = draftShapeV1.extend({
  none: draftShapeV1.shape.none.extend({
    "money-owed": z.boolean().optional(),
    shares: z.boolean().optional(),
    plots: z.boolean().optional(),
    committee: z.boolean().optional(),
    "provident-fund": z.boolean().optional(),
    debts: z.boolean().optional(),
    "bank-deduction": z.boolean().optional(),
  }),
  moneyOwed: list(
    z.strictObject({
      ...named,
      amount: text(),
      expectation: z.enum(["strong", "doubtful"]).nullable(),
    }),
  ),
  shares: list(
    z.strictObject({
      ...named,
      value: text(),
      purpose: z.enum(["trade", "long-term"]).nullable(),
      zakatablePart: text(),
    }),
  ),
  prizeBonds: list(z.strictObject({ ...named, value: text() })),
  plots: list(
    z.strictObject({
      ...named,
      value: text(),
      intention: z.enum(["resell", "live-in", "build", "rent-out", "keep", "unclear"]).nullable(),
    }),
  ),
  committees: list(
    z.strictObject({ ...named, paidIn: text(), received: text(), repaidWithinYear: yesNo() }),
  ),
  providentFunds: list(
    z.strictObject({
      ...named,
      contribution: z.enum(["compulsory", "voluntary"]).nullable(),
      received: yesNo(),
      amount: text(),
    }),
  ),
  dueDebts: list(z.strictObject({ ...named, amount: text() })),
  loans: list(
    z.strictObject({ ...named, outstanding: text(), instalment: text(), count: text() }),
  ),
  deferredMahr: text(),
  bankDeduction: text(),
});

/** Two items with one id would be edited together. */
export const draftSchema: z.ZodType<Draft> = draftShape.refine((draft) => {
  const ids = [
    draft.bankAccounts,
    draft.goldItems,
    draft.stockItems,
    draft.moneyOwed,
    draft.shares,
    draft.prizeBonds,
    draft.plots,
    draft.committees,
    draft.providentFunds,
    draft.dueDebts,
    draft.loans,
  ].flatMap((items) => items.map((item) => item.id));
  return new Set(ids).size === ids.length && ids.every((value) => value < draft.nextId);
});

/** What Home shows about the last calculation. */
export interface ResultSummary {
  /** The day it was calculated, YYYY-MM-DD. */
  calculatedOn: string;
  status: Status;
  /** Null when the status gives no amount. */
  zakatPaisas: number | null;
  priceDate: string;
  zakatDate: { year: number; month: number; day: number };
  /** Tells whether the entries are still the ones that were calculated. */
  inputFingerprint: string;
}

export const resultSchema: z.ZodType<ResultSummary> = z
  .strictObject({
    calculatedOn: z.iso.date(),
    status: z.enum(["due", "not-due", "undetermined", "year-restarted"]),
    zakatPaisas: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).nullable(),
    priceDate: z.iso.date(),
    zakatDate: z.strictObject({
      year: z.number().int().min(1).max(9999),
      month: z.number().int().min(1).max(12),
      day: z.number().int().min(1).max(30),
    }),
    inputFingerprint: z.string().max(100),
  })
  // An amount that does not fit the status is not believed.
  .refine((result) => {
    if (result.status === "due") return result.zakatPaisas !== null && result.zakatPaisas > 0;
    if (result.status === "not-due") return result.zakatPaisas === 0;
    return result.zakatPaisas === null;
  });

export interface AppData {
  draft: Draft | null;
  lastResult: ResultSummary | null;
}

export const dataShape = {
  version: z.literal(DATA_VERSION),
  draft: draftSchema.nullable(),
  lastResult: resultSchema.nullable(),
};

export const storedSchema = z.strictObject(dataShape);

const versionOf = (value: unknown): number | null =>
  typeof value === "object" &&
  value !== null &&
  "version" in value &&
  typeof value.version === "number"
    ? value.version
    : null;

/**
 * Brings saved data or a backup from version 1 to the current version. Every
 * answer is kept, and the new steps are left unanswered. A value that is not a
 * sound version 1 is returned as it is, so that the checks that follow refuse it.
 */
export function upgrade(value: unknown): unknown {
  if (versionOf(value) !== 1) return value;
  const old = value as Record<string, unknown>;
  const draft = draftShapeV1.nullable().safeParse(old.draft);
  if (!draft.success) return value;
  return {
    ...old,
    version: DATA_VERSION,
    draft: draft.data && { ...draft.data, ...emptyLaterAnswers() },
  };
}

/** True when the value says it was written by a version this app cannot read. */
export function isOtherVersion(value: unknown): boolean {
  const version = versionOf(value);
  return version !== null && version !== 1 && version !== DATA_VERSION;
}
