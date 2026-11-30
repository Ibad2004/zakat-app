// What the person types. Prices are whole paisas in the chosen unit.
import { z } from "zod";
import type { Karat } from "../zakat/types";
import { perTolaToPerGramPaisas } from "./convert";

export const KARATS = [24, 22, 21, 18] as const satisfies readonly Karat[];

export type PriceUnit = "per-gram" | "per-tola";

/**
 * Limits that catch typing mistakes, such as extra or missing zeros. They are
 * deliberately wide, apply to the price of one gram, and are not zakat rules.
 */
export const PER_GRAM_LIMITS_PAISAS = {
  gold: { min: 1_000 * 100, max: 1_000_000 * 100 },
  silver: { min: 10 * 100, max: 100_000 * 100 },
} as const;

export const RATE_MESSAGES = {
  number: "Enter a price",
  negative: "A price can't be less than zero",
  zero: "A price must be more than zero",
  wholePaisas: "Enter a price with no more than 2 decimal places",
  tooLow: "This price is too low. Check the number and whether it is per gram or per tola",
  tooHigh: "This price is too high. Check the number and whether it is per gram or per tola",
  unit: "Choose per gram or per tola",
  kind: "Choose market or buy-back",
  date: "Enter the date you looked up the price, as YYYY-MM-DD",
  unknownField: "This field is not used",
  invalid: "This value is missing or not valid",
} as const;

// Far above any per tola limit, and small enough to convert exactly.
const MAX_TYPED_PAISAS = 1_000_000_000_000;

const price = () =>
  z
    .number({ error: RATE_MESSAGES.number })
    .min(0, { error: RATE_MESSAGES.negative, abort: true })
    .refine((value) => value !== 0, { error: RATE_MESSAGES.zero, abort: true })
    .max(MAX_TYPED_PAISAS, { error: RATE_MESSAGES.tooHigh, abort: true })
    .refine(Number.isInteger, { error: RATE_MESSAGES.wholePaisas, abort: true });

export const typedRatesSchema = z
  .strictObject({
    unit: z.enum(["per-gram", "per-tola"], { error: RATE_MESSAGES.unit }),
    /** Rule 2.5: the market rate is the default. */
    kind: z.enum(["market", "buy-back"], { error: RATE_MESSAGES.kind }).default("market"),
    /** The one day the prices belong to. */
    date: z.iso.date(RATE_MESSAGES.date),
    /** Only the karats typed. A missing karat is never filled in. */
    goldPaisas: z.strictObject({
      24: price().optional(),
      22: price().optional(),
      21: price().optional(),
      18: price().optional(),
    }),
    silverPaisas: price(),
  })
  .superRefine((typed, ctx) => {
    const check = (value: number, metal: "gold" | "silver", path: (string | number)[]) => {
      const perGram = typed.unit === "per-tola" ? perTolaToPerGramPaisas(value) : value;
      const { min, max } = PER_GRAM_LIMITS_PAISAS[metal];
      if (perGram < min) {
        ctx.addIssue({ code: "custom", message: RATE_MESSAGES.tooLow, path });
      } else if (perGram > max) {
        ctx.addIssue({ code: "custom", message: RATE_MESSAGES.tooHigh, path });
      }
    };

    for (const karat of KARATS) {
      const value = typed.goldPaisas[karat];
      if (value !== undefined) check(value, "gold", ["goldPaisas", karat]);
    }
    check(typed.silverPaisas, "silver", ["silverPaisas"]);
  });

export type TypedRates = z.infer<typeof typedRatesSchema>;
