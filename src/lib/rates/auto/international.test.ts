import { describe, expect, it } from "vitest";
import { internationalPerTolaPaisas, parseDecimal, perGramToPerTolaPaisas } from "./international";

// Worked example. Gold is 2,000 dollars an ounce and a dollar is 280 rupees.
//   2,000 x 280 = Rs 560,000 an ounce
//   560,000 / 31.1035 x 11.664 = Rs 210,003.38 for one tola of 24K
//   22K is 22/24 of that, 21K is 21/24 and 18K is 18/24.
// Silver at 25 dollars an ounce: 25 x 280 / 31.1035 x 11.664 = Rs 2,625.04.
describe("the international estimate for one tola", () => {
  it.each([
    ["24", BigInt(21_000_338)],
    ["22", BigInt(19_250_309)],
    ["21", BigInt(18_375_295)],
    ["18", BigInt(15_750_253)],
  ] as const)("works out %sK from 2,000 dollars an ounce and Rs 280", (key, paisas) => {
    expect(internationalPerTolaPaisas("2000", "280", key)).toBe(paisas);
  });

  it("works out silver with no purity change", () => {
    expect(internationalPerTolaPaisas("25", "280", "silver")).toBe(BigInt(262_504));
  });

  it("works out a price with decimals", () => {
    // 3,664.95 x 276.30 / 31.1035 x 11.664 = Rs 379,740.74
    expect(internationalPerTolaPaisas(3664.95, 276.3, "24")).toBe(BigInt(37_974_074));
  });

  it("gives the same answer for text and for a number", () => {
    expect(internationalPerTolaPaisas("3664.95", "276.30", "22")).toBe(
      internationalPerTolaPaisas(3664.95, 276.3, "22"),
    );
  });

  it("is lower than the Pakistani market price of 30 Nov 2026 (24K Rs 388,836)", () => {
    expect(internationalPerTolaPaisas("3664.95", "276.30", "24")!).toBeLessThan(BigInt(38_883_600));
  });

  it("keeps every digit of a very large number", () => {
    // 10^11 dollars an ounce at one rupee a dollar: 10^11 x 100 x 11.664 / 31.1035, rounded.
    const exact = (BigInt(10) ** BigInt(13) * BigInt(116640)) / BigInt(311035);
    const got = internationalPerTolaPaisas("100000000000", "1", "24")!;
    expect(got > exact - BigInt(2) && got < exact + BigInt(2)).toBe(true);
  });

  it.each([0, -1, "abc", "", null, undefined, NaN, Infinity, "1e5", "12,5"])(
    "refuses %s",
    (bad) => {
      expect(internationalPerTolaPaisas(bad, "280", "24")).toBeNull();
      expect(internationalPerTolaPaisas("2000", bad, "24")).toBeNull();
    },
  );
});

describe("reading a decimal", () => {
  it("keeps every digit", () => {
    expect(parseDecimal("276.30")).toEqual({ units: BigInt(27630), places: 2 });
    expect(parseDecimal(3664.95)).toEqual({ units: BigInt(366495), places: 2 });
  });
});

describe("a price per gram in rupees", () => {
  it("becomes a price per tola of 11.664 grams, scaled by karat, in whole paisas", () => {
    // 36,000 a gram x 11.664 = 4,19,904 a tola.
    expect(perGramToPerTolaPaisas("36000", "24")).toBe(BigInt(41990400));
    expect(perGramToPerTolaPaisas("36000", "22")).toBe(BigInt(38491200));
    expect(perGramToPerTolaPaisas("36000", "21")).toBe(BigInt(36741600));
    expect(perGramToPerTolaPaisas("36000", "18")).toBe(BigInt(31492800));
    expect(perGramToPerTolaPaisas(450, "silver")).toBe(BigInt(524880));
  });

  it("rounds half a paisa up", () => {
    // 0.0125 x 11.664 x 100 = 14.58 paisas, so 15.
    expect(perGramToPerTolaPaisas("0.0125", "24")).toBe(BigInt(15));
  });

  it("refuses what is not a positive number", () => {
    for (const value of ["", "abc", "-1", "0", null, Number.NaN]) {
      expect(perGramToPerTolaPaisas(value, "24")).toBeNull();
    }
  });
});
