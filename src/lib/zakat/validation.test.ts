import { describe, expect, it } from "vitest";
import { calculateZakat } from "./calculate";
import { MESSAGES } from "./schema";
import { errorsFor, makeInput } from "./test-helpers";

const withCash = (cashPaisas: unknown) => ({ ...makeInput(), cashPaisas });

describe("input validation", () => {
  it.each<[string, unknown, string]>([
    ["empty text", "", MESSAGES.number],
    ["missing", undefined, MESSAGES.number],
    ["null", null, MESSAGES.number],
    ["text", "500", MESSAGES.number],
    ["not a number", Number.NaN, MESSAGES.number],
    ["infinite", Number.POSITIVE_INFINITY, MESSAGES.number],
    ["negative", -1, MESSAGES.negative],
    ["part of a paisa", 10.5, MESSAGES.wholePaisas],
    ["too large", 2e15, MESSAGES.tooLarge],
  ])("rejects an amount that is %s", (_name, value, message) => {
    expect(errorsFor(withCash(value))).toContainEqual({ path: "cashPaisas", message });
  });

  it("returns no report at all for invalid input", () => {
    expect(calculateZakat(withCash(-1))).not.toHaveProperty("report");
  });

  it.each([undefined, null, "", {}])("rejects an empty input: %j", (value) => {
    expect(calculateZakat(value).ok).toBe(false);
  });

  it("rejects a missing holding instead of treating it as zero", () => {
    const input: Record<string, unknown> = { ...makeInput() };
    delete input.bankBalances;
    expect(errorsFor(input)[0].path).toBe("bankBalances");
  });

  it("reports the path of a bad value inside a list", () => {
    const input = makeInput({ bankBalances: [{ amountPaisas: 1 }, { amountPaisas: -5 }] });
    expect(errorsFor(input)).toEqual([
      { path: "bankBalances.1.amountPaisas", message: MESSAGES.negative },
    ]);
  });

  it.each([
    [-1, MESSAGES.negative],
    [1.0005, MESSAGES.decimals],
  ])("rejects a weight of %d grams", (grams, message) => {
    expect(errorsFor(makeInput({ silverGrams: grams }))).toEqual([
      { path: "silverGrams", message },
    ]);
  });

  it.each([0, -100])("rejects a rate of %i", (silverPerGramPaisas) => {
    const input = makeInput();
    input.rates.silverPerGramPaisas = silverPerGramPaisas;
    expect(errorsFor(input)[0].message).toBe(MESSAGES.rate);
  });

  it.each([
    { year: 1448, month: 13, day: 1 },
    { year: 1448, month: 0, day: 1 },
    { year: 1448, month: 9, day: 31 },
    { year: 1448, month: 9, day: 1.5 },
  ])("rejects the Hijri date %j", (zakatDate) => {
    expect(errorsFor(makeInput({ zakatDate }))[0].message).toBe(MESSAGES.hijriDate);
  });

  it.each([100, 500])("limits a zakatable part for the wrong purpose or above value", (part) => {
    const shares = [
      {
        purpose: part === 100 ? ("trade" as const) : ("long-term" as const),
        marketValuePaisas: 200,
        zakatablePartPaisas: part,
      },
    ];
    expect(errorsFor(makeInput({ shares }))[0].message).toBe(MESSAGES.zakatablePart);
  });

  it("rejects totals too large to add exactly", () => {
    const bankBalances = Array.from({ length: 10 }, () => ({ amountPaisas: 1e15 }));
    expect(errorsFor(makeInput({ bankBalances }))).toEqual([
      { path: "", message: MESSAGES.tooLarge },
    ]);
  });
});
