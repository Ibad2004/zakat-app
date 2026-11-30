// Turns typed prices into the Rates that the zakat engine takes.
//
// Rule 2.6: each karat is valued at the local price for its own karat. A karat
// price is therefore never worked out from another one. A karat that is held
// and has no typed price is an error.
import type { GoldHolding, InputError, Karat, Rates } from "../zakat/types";
import { perTolaToPerGramPaisas } from "./convert";
import { KARATS, RATE_MESSAGES, typedRatesSchema, type TypedRates } from "./schema";

export const priceNeededMessage = (karat: Karat) => `Price needed for ${karat}K`;

/** The karats that have some weight, which are the ones that need a price. */
export function karatsHeld(gold: readonly Pick<GoldHolding, "karat" | "grams">[]): Karat[] {
  return KARATS.filter((karat) => gold.some((item) => item.karat === karat && item.grams > 0));
}

export type RatesResult = { ok: true; rates: Rates } | { ok: false; errors: InputError[] };

function parseTyped(
  raw: unknown,
): { ok: true; typed: TypedRates } | { ok: false; errors: InputError[] } {
  const parsed = typedRatesSchema.safeParse(raw);
  if (parsed.success) return { ok: true, typed: parsed.data };

  const known: string[] = Object.values(RATE_MESSAGES);
  const errors = parsed.error.issues.flatMap((issue): InputError[] => {
    if (issue.code === "unrecognized_keys") {
      return issue.keys.map((key) => ({
        path: [...issue.path, key].join("."),
        message: RATE_MESSAGES.unknownField,
      }));
    }
    return [
      {
        path: issue.path.join("."),
        message: known.includes(issue.message) ? issue.message : RATE_MESSAGES.invalid,
      },
    ];
  });
  return { ok: false, errors };
}

export function buildRates(raw: unknown, heldKarats: readonly Karat[]): RatesResult {
  const parsed = parseTyped(raw);
  if (!parsed.ok) return parsed;
  const { typed } = parsed;

  const missing = KARATS.filter(
    (karat) => heldKarats.includes(karat) && typed.goldPaisas[karat] === undefined,
  );
  if (missing.length > 0) {
    return {
      ok: false,
      errors: missing.map((karat) => ({
        path: `goldPaisas.${karat}`,
        message: priceNeededMessage(karat),
      })),
    };
  }

  const toPerGram = (value: number) =>
    typed.unit === "per-tola" ? perTolaToPerGramPaisas(value) : value;

  const goldPerGramPaisas: Rates["goldPerGramPaisas"] = {};
  for (const karat of KARATS) {
    const value = typed.goldPaisas[karat];
    if (value !== undefined) goldPerGramPaisas[karat] = toPerGram(value);
  }

  return {
    ok: true,
    rates: {
      goldPerGramPaisas,
      silverPerGramPaisas: toPerGram(typed.silverPaisas),
      kind: typed.kind,
      source: "user",
      date: typed.date,
    },
  };
}
