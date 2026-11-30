// Input validation. Empty, negative and non-number values are rejected and
// never counted (section 8). Unknown fields are rejected too.
import { z } from "zod";
import { gramsToMilligrams, isWholeMilligrams, sumPaisas } from "./money";
import type { InputError, ZakatInput } from "./types";

export const MESSAGES = {
  number: "Enter a number, like 2 or 2.5",
  negative: "This can't be less than zero",
  wholePaisas: "Enter a whole number of paisas",
  wholeCount: "Enter a whole number",
  decimals: "Enter grams with no more than 3 decimal places",
  tooLarge: "This number is too large to calculate exactly",
  rate: "A rate must be more than zero",
  missingGoldRate: "Enter the rate for this karat",
  unknownField: "This field is not used in the calculation",
  invalid: "This value is missing or not valid",
  date: "Enter the date as YYYY-MM-DD",
  hijriDate: "Enter a valid Hijri date",
  zakatablePart:
    "The zakatable part is only for long-term shares and cannot be more than the market value",
  committeePartial:
    "The rules do not cover a committee where some money was received but less than was paid in. Ask a scholar",
  committeeRepayment: "Say whether the extra amount will be paid back within the coming Islamic year",
  boughtToTrade: "Bought to trade applies only to precious stones and platinum",
  tradeValue: "Enter the market value of an item bought to trade",
} as const;

const MAX_PAISAS = 1_000_000_000_000_000; // 10^15, below 2^53
const MAX_GRAMS = 1_000_000_000;

const number = () => z.number({ error: MESSAGES.number });

const paisas = () =>
  number()
    .min(0, MESSAGES.negative)
    .max(MAX_PAISAS, MESSAGES.tooLarge)
    .refine(Number.isInteger, MESSAGES.wholePaisas);

const price = () =>
  number()
    .positive(MESSAGES.rate)
    .max(MAX_PAISAS, MESSAGES.tooLarge)
    .refine(Number.isInteger, MESSAGES.wholePaisas);

const grams = () =>
  number()
    .min(0, MESSAGES.negative)
    .max(MAX_GRAMS, MESSAGES.tooLarge)
    .refine(isWholeMilligrams, MESSAGES.decimals);

const label = z.string().optional();

const namedAmount = z.strictObject({ label, amountPaisas: paisas() });

const hijriPart = (max: number) =>
  number()
    .min(1, MESSAGES.hijriDate)
    .max(max, MESSAGES.hijriDate)
    .refine(Number.isInteger, MESSAGES.hijriDate);

const share = z
  .strictObject({
    label,
    purpose: z.enum(["trade", "long-term"]),
    marketValuePaisas: paisas(),
    zakatablePartPaisas: paisas().optional(),
  })
  .refine(
    (s) =>
      s.zakatablePartPaisas === undefined ||
      (s.purpose === "long-term" && s.zakatablePartPaisas <= s.marketValuePaisas),
    { error: MESSAGES.zakatablePart, path: ["zakatablePartPaisas"] },
  );

const committee = z
  .strictObject({
    label,
    paidInPaisas: paisas(),
    receivedPaisas: paisas(),
    excessRepaidWithinComingYear: z.boolean().optional(),
  })
  .superRefine((c, ctx) => {
    if (c.receivedPaisas > 0 && c.receivedPaisas < c.paidInPaisas) {
      ctx.addIssue({ code: "custom", message: MESSAGES.committeePartial, path: ["receivedPaisas"] });
    }
    if (c.receivedPaisas > c.paidInPaisas && c.excessRepaidWithinComingYear === undefined) {
      ctx.addIssue({
        code: "custom",
        message: MESSAGES.committeeRepayment,
        path: ["excessRepaidWithinComingYear"],
      });
    }
  });

const otherItem = z
  .strictObject({
    label,
    kind: z.enum([
      "home",
      "car",
      "clothes",
      "furniture",
      "utensils",
      "appliances",
      "personal-electronics",
      "precious-stones",
      "platinum",
    ]),
    valuePaisas: paisas().optional(),
    boughtToTrade: z.boolean().optional(),
  })
  .superRefine((item, ctx) => {
    if (!item.boughtToTrade) return;
    if (item.kind !== "precious-stones" && item.kind !== "platinum") {
      ctx.addIssue({ code: "custom", message: MESSAGES.boughtToTrade, path: ["boughtToTrade"] });
    } else if (item.valuePaisas === undefined) {
      ctx.addIssue({ code: "custom", message: MESSAGES.tradeValue, path: ["valuePaisas"] });
    }
  });

export const zakatInputSchema = z
  .strictObject({
    zakatDate: z.strictObject({
      year: hijriPart(9999),
      month: hijriPart(12),
      day: hijriPart(30),
    }),
    wealthFellToZeroSinceYearStart: z.boolean(),
    rates: z.strictObject({
      goldPerGramPaisas: z.strictObject({
        24: price().optional(),
        22: price().optional(),
        21: price().optional(),
        18: price().optional(),
      }),
      silverPerGramPaisas: price(),
      kind: z.enum(["market", "buy-back"]),
      source: z.enum(["current", "last-saved", "user"]),
      date: z.iso.date(MESSAGES.date),
    }),
    cashPaisas: paisas(),
    bankBalances: z.array(namedAmount),
    gold: z.array(
      z.strictObject({
        label,
        karat: z.union([z.literal(24), z.literal(22), z.literal(21), z.literal(18)]),
        grams: grams(),
        use: z.enum(["worn", "stored"]),
      }),
    ),
    silverGrams: grams(),
    businessStock: z.array(z.strictObject({ label, marketValuePaisas: paisas() })),
    moneyOwedToThem: z.array(
      z.strictObject({
        label,
        amountPaisas: paisas(),
        expectation: z.enum(["strong", "doubtful"]),
      }),
    ),
    shares: z.array(share),
    prizeBonds: z.array(z.strictObject({ label, faceValuePaisas: paisas() })),
    plots: z.array(
      z.strictObject({
        label,
        currentMarketValuePaisas: paisas(),
        firmResaleIntention: z.boolean(),
      }),
    ),
    committees: z.array(committee),
    providentFunds: z.array(
      z.strictObject({
        label,
        contribution: z.enum(["compulsory", "voluntary"]),
        received: z.boolean(),
        amountPaisas: paisas(),
      }),
    ),
    otherItems: z.array(otherItem),
    debts: z.strictObject({
      shortTerm: z.array(namedAmount),
      longTerm: z.array(
        z.strictObject({
          label,
          outstandingPaisas: paisas(),
          instalmentPaisas: paisas(),
          instalmentsDueInComingYear: number()
            .min(0, MESSAGES.negative)
            .max(1000, MESSAGES.tooLarge)
            .refine(Number.isInteger, MESSAGES.wholeCount),
        }),
      ),
      deferredMahrPaisas: paisas(),
    }),
    bankDeductionPaisas: paisas(),
    options: z
      .strictObject({
        longTermDebtMethod: z
          .enum(["one-year", "next-instalment", "full-outstanding"])
          .optional(),
      })
      .optional(),
  })
  .superRefine((input, ctx) => {
    input.gold.forEach((item) => {
      if (item.grams > 0 && input.rates.goldPerGramPaisas[item.karat] === undefined) {
        ctx.addIssue({
          code: "custom",
          message: MESSAGES.missingGoldRate,
          path: ["rates", "goldPerGramPaisas", item.karat],
        });
      }
    });
  });

/** Totals must stay exact, so what is entered has an overall limit. */
function isTooLargeToTotal(input: ZakatInput): boolean {
  const metals =
    input.gold.reduce(
      (total, item) =>
        total +
        (gramsToMilligrams(item.grams) / 1000) * (input.rates.goldPerGramPaisas[item.karat] ?? 0),
      0,
    ) +
    input.silverGrams * input.rates.silverPerGramPaisas;

  const assets = sumPaisas([
    input.cashPaisas,
    ...input.bankBalances.map((b) => b.amountPaisas),
    ...input.businessStock.map((s) => s.marketValuePaisas),
    ...input.moneyOwedToThem.map((m) => m.amountPaisas),
    ...input.shares.map((s) => s.marketValuePaisas),
    ...input.prizeBonds.map((b) => b.faceValuePaisas),
    ...input.plots.map((p) => p.currentMarketValuePaisas),
    ...input.committees.map((c) => c.paidInPaisas),
    ...input.providentFunds.map((f) => f.amountPaisas),
    ...input.otherItems.map((i) => i.valuePaisas ?? 0),
  ]);

  const debts = sumPaisas([
    ...input.debts.shortTerm.map((d) => d.amountPaisas),
    ...input.debts.longTerm.map((d) => d.outstandingPaisas),
    ...input.committees.map((c) => c.receivedPaisas),
  ]);

  // The silver nisab is also valued from the silver price (612.36 g).
  const nisab = 612.36 * input.rates.silverPerGramPaisas;

  return [metals + assets, debts, nisab].some((value) => value > Number.MAX_SAFE_INTEGER / 2);
}

export type ParsedInput =
  | { ok: true; input: ZakatInput }
  | { ok: false; errors: InputError[] };

export function parseInput(raw: unknown): ParsedInput {
  const parsed = zakatInputSchema.safeParse(raw);

  if (!parsed.success) {
    const known: string[] = Object.values(MESSAGES);
    const errors = parsed.error.issues.flatMap((issue): InputError[] => {
      if (issue.code === "unrecognized_keys") {
        return issue.keys.map((key) => ({
          path: [...issue.path, key].join("."),
          message: MESSAGES.unknownField,
        }));
      }
      return [
        {
          path: issue.path.join("."),
          message: known.includes(issue.message) ? issue.message : MESSAGES.invalid,
        },
      ];
    });
    return { ok: false, errors };
  }

  const input: ZakatInput = parsed.data;
  if (isTooLargeToTotal(input)) {
    return { ok: false, errors: [{ path: "", message: MESSAGES.tooLarge }] };
  }
  return { ok: true, input };
}
