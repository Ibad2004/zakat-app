// The shape of saved data. Anything read from the device or from a backup file
// is checked against it before it is used.
import { z } from "zod";
import type { Draft } from "../draft/draft";
import type { Status } from "../zakat/types";

export const DATA_VERSION = 1;

// Far above anything the screens can produce. Text inputs stop at 200.
const text = () => z.string().max(1000);
const list = <Item extends z.ZodType>(item: Item) => z.array(item).max(1000);
const id = () => z.number().int().min(1);

const hijriFields = { day: text(), month: text(), year: text() };
const weight = z.strictObject({ tola: text(), masha: text(), grams: text() });

const draftShape = z.strictObject({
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

/** Two items with one id would be edited together. */
export const draftSchema: z.ZodType<Draft> = draftShape.refine((draft) => {
  const ids = [...draft.bankAccounts, ...draft.goldItems, ...draft.stockItems].map((i) => i.id);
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

/** True when the value says it was written by another version of the format. */
export function isOtherVersion(value: unknown): boolean {
  if (typeof value !== "object" || value === null || !("version" in value)) return false;
  return typeof value.version === "number" && value.version !== DATA_VERSION;
}
