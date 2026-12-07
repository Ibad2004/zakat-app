// The shape of saved data. Anything read from the device or from a backup file
// is checked against it before it is used.
import { z } from "zod";
import type { AssetStepId, Draft } from "../draft/draft";
import { parkUnticked, STEP_FIELDS } from "../draft/flow";
import { hasEntries } from "../draft/items";
import type { Status } from "../zakat/types";

export const DATA_VERSION = 8;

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

/** Version 2: with the steps after business stock. */
const draftShapeV2 = draftShapeV1.extend({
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

/** Version 3: instalment debts have a frequency, and the bank deduction has its question. */
const draftShapeV3 = draftShapeV2.extend({
  loans: list(
    z.strictObject({
      ...named,
      outstanding: text(),
      instalment: text(),
      frequency: z.enum(["monthly", "quarterly", "half-yearly", "yearly"]).nullable(),
      count: text(),
    }),
  ),
  balancesBeforeDeduction: yesNo(),
});

const tick = z.literal(true).optional();

/**
 * Version 4: the calendar the zakat date was typed in, and the tiles ticked on
 * "What do you own?". Null means the person has not chosen yet.
 */
const draftShapeV4 = draftShapeV3.extend({
  dateCalendar: z.enum(["hijri", "gregorian"]),
  gregorianDate: z.strictObject(hijriFields),
  owned: z
    .strictObject({
      cash: tick,
      bank: tick,
      gold: tick,
      silver: tick,
      "business-stock": tick,
      "money-owed": tick,
      shares: tick,
      plots: tick,
      committee: tick,
      "provident-fund": tick,
      debts: tick,
      "bank-deduction": tick,
    })
    .nullable(),
});

const priceOrigin = z.strictObject({
  source: z.string().max(200),
  kind: z.enum(["user", "pakistan-market", "international-estimate"]),
  fetchedAt: z.iso.datetime({ offset: true }).nullable(),
});

const lastStepsV5 = [
  "cash",
  "bank",
  "gold",
  "silver",
  "business-stock",
  "money-owed",
  "shares",
  "plots",
  "committee",
  "provident-fund",
  "debts",
  "bank-deduction",
  "prices",
  "setup",
  "owned",
  "review",
] as const;

/**
 * Version 5: where each price came from (its source, kind and fetch time), the
 * page the person was last on, and when the entries were last changed.
 */
const draftShapeV5 = draftShapeV4.extend({
  prices: draftShapeV1.shape.prices.extend({
    origins: z.strictObject({
      gold: z.strictObject({ 24: priceOrigin, 22: priceOrigin, 21: priceOrigin, 18: priceOrigin }),
      silver: priceOrigin,
    }),
  }),
  lastStep: z.enum(lastStepsV5).nullable(),
  lastChanged: z.iso.datetime({ offset: true }).nullable(),
});

/**
 * Version 6: how the zakat date was given (the date itself, or the day the
 * nisab was first owned), that day, and the Gregorian dates typed for it and
 * for the new start date.
 */
const draftShapeV6 = draftShapeV5.extend({
  dateChoice: z.enum(["know", "first-owned"]),
  firstOwnedDate: z.strictObject(hijriFields),
  firstOwnedGregorian: z.strictObject(hijriFields),
  newStartGregorian: z.strictObject(hijriFields),
});

/**
 * Version 7: one Calculate page. The last part worked in is a part of that
 * page, so Review is no longer one of them.
 */
const draftShapeV7 = draftShapeV6.extend({
  lastStep: z.enum(lastStepsV5.filter((step) => step !== "review")).nullable(),
});

/** The answers of one unticked tile: the same fields as in the draft, each optional. */
const parkedAnswers = <Fields extends readonly (keyof typeof draftShapeV7.shape)[]>(fields: Fields) =>
  z.strictObject({
    ...Object.fromEntries(fields.map((field) => [field, draftShapeV7.shape[field].optional()])),
    skipped: z.boolean().optional(),
  });

/**
 * Version 8: the answers of unticked tiles, kept aside for when they are ticked
 * again, and whether "More situations" was opened.
 */
const draftShape = draftShapeV7.extend({
  parked: z
    .strictObject(
      Object.fromEntries(
        Object.entries(STEP_FIELDS).map(([step, fields]) => [step, parkedAnswers(fields).optional()]),
      ),
    ),
  moreShown: z.boolean(),
});

/** Two items with one id would be edited together. */
export const draftSchema = (draftShape as unknown as z.ZodType<Draft>).refine((draft) => {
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
  /**
   * Given only when it was calculated before a full Hijri year had passed since
   * the nisab was first owned (section 1, Rule 2.1), with the first zakat date
   * as YYYY-MM-DD (null without the calendar). The zakat date is then that date
   * in Hijri. Older saved results do not have it.
   */
  notYetDue?: { firstDue: string | null };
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
    notYetDue: z.strictObject({ firstDue: z.iso.date().nullable() }).optional(),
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

/** The answers that version 2 added, all still empty. */
const laterAnswersV2 = () => ({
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
});

/** Changes the draft of a saved value or backup, if it is a sound draft of the old shape. */
function withDraft(
  value: unknown,
  version: number,
  schema: z.ZodType<unknown>,
  change: (draft: Record<string, unknown>) => Record<string, unknown>,
): unknown {
  const old = value as Record<string, unknown>;
  const draft = schema.nullable().safeParse(old.draft);
  if (!draft.success) return value;
  return {
    ...old,
    version,
    draft: draft.data && change(draft.data as Record<string, unknown>),
  };
}

/**
 * Brings saved data or a backup from an older version to the current one. Every
 * answer is kept. From version 7 the answers of tiles that are not ticked are
 * kept aside, as unticking does, and "More situations" counts as not opened. From version 6 a draft with entries and no tiles ticked has
 * the tiles with data ticked, and a last page of Review is forgotten. From
 * version 5 the zakat date counts as given directly, with no first-owned day.
 * From version 4 every saved price has source "user", and no last page or last
 * change time is known. From version 3 the tiles that already have
 * data are ticked. From version 1 the new steps are left unanswered. From version
 * 2 an instalment debt has no frequency yet, and the bank question is unanswered.
 * A value that is not a sound older version is returned as it is, so that the
 * checks that follow refuse it.
 */
export function upgrade(value: unknown): unknown {
  let current = value;
  if (versionOf(current) === 1) {
    current = withDraft(current, 2, draftShapeV1, (draft) => ({ ...draft, ...laterAnswersV2() }));
  }
  if (versionOf(current) === 2) {
    current = withDraft(current, 3, draftShapeV2, (draft) => ({
      ...draft,
      loans: (draft.loans as Record<string, unknown>[]).map((loan) => ({
        id: loan.id,
        name: loan.name,
        outstanding: loan.outstanding,
        instalment: loan.instalment,
        frequency: null,
        count: loan.count,
      })),
      balancesBeforeDeduction: null,
    }));
  }
  if (versionOf(current) === 3) {
    current = withDraft(current, 4, draftShapeV3, (draft) => ({
      ...draft,
      dateCalendar: "hijri",
      gregorianDate: { day: "", month: "", year: "" },
      owned: tilesWithData(draft),
    }));
  }
  if (versionOf(current) === 4) {
    // Every price already saved was typed by the person, so its source is "user".
    const typed = { source: "user", kind: "user", fetchedAt: null };
    current = withDraft(current, 5, draftShapeV4, (draft) => ({
      ...draft,
      prices: {
        ...(draft.prices as Record<string, unknown>),
        origins: {
          gold: { 24: { ...typed }, 22: { ...typed }, 21: { ...typed }, 18: { ...typed } },
          silver: { ...typed },
        },
      },
      lastStep: null,
      lastChanged: null,
    }));
  }
  if (versionOf(current) === 5) {
    // A saved draft has its zakat date already, so it was given as the date itself.
    const empty = () => ({ day: "", month: "", year: "" });
    current = withDraft(current, 6, draftShapeV5, (draft) => ({
      ...draft,
      dateChoice: "know",
      firstOwnedDate: empty(),
      firstOwnedGregorian: empty(),
      newStartGregorian: empty(),
    }));
  }
  if (versionOf(current) === 6) {
    // The Calculate page shows only the ticked forms, so a draft with entries and
    // no ticks has the tiles with data ticked, as from version 3. Review is no
    // longer a page to come back to.
    current = withDraft(current, 7, draftShapeV6, (draft) => ({
      ...draft,
      owned: draft.owned ?? tilesWithData(draft),
      lastStep: draft.lastStep === "review" ? null : draft.lastStep,
    }));
  }
  if (versionOf(current) === 7) {
    // "More situations" has not been opened. Answers of tiles that are not
    // ticked are kept aside, as unticking now does, so that they stay out of
    // the calculation while their form is not on the page.
    current = withDraft(
      current,
      DATA_VERSION,
      draftShapeV7,
      (draft) =>
        parkUnticked({ ...draft, parked: {}, moreShown: false } as unknown as Draft) as unknown as Record<
          string,
          unknown
        >,
    );
  }
  return current;
}

const TILE_STEPS: readonly AssetStepId[] = [
  "cash",
  "bank",
  "gold",
  "silver",
  "business-stock",
  "money-owed",
  "shares",
  "plots",
  "committee",
  "provident-fund",
  "debts",
  "bank-deduction",
];

/**
 * The tiles to tick for a draft saved before "What do you own?": the ones that
 * already have data. Null when none has, so the person is asked.
 */
function tilesWithData(draft: Record<string, unknown>): Record<string, true> | null {
  const owned: Record<string, true> = {};
  for (const step of TILE_STEPS) {
    if (hasEntries(draft as unknown as Draft, step)) owned[step] = true;
  }
  return Object.keys(owned).length > 0 ? owned : null;
}

/** True when the value says it was written by a version this app cannot read. */
export function isOtherVersion(value: unknown): boolean {
  const version = versionOf(value);
  return version !== null && version > DATA_VERSION;
}
