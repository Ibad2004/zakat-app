import { describe, expect, it } from "vitest";
import { perGramToPerTolaPaisas, perTolaToPerGramPaisas } from "./convert";

describe("tola and gram prices", () => {
  it("converts using 1 tola = 11.664 g", () => {
    // Rs 11,664 per tola is Rs 1,000 per gram.
    expect(perTolaToPerGramPaisas(1_166_400)).toBe(100_000);
    expect(perGramToPerTolaPaisas(100_000)).toBe(1_166_400);
  });

  it("rounds per gram to the nearest paisa", () => {
    // 5 / 11.664 = 0.43, 6 / 11.664 = 0.51, 100 / 11.664 = 8.57
    expect(perTolaToPerGramPaisas(5)).toBe(0);
    expect(perTolaToPerGramPaisas(6)).toBe(1);
    expect(perTolaToPerGramPaisas(100)).toBe(9);
  });

  it("rounds exactly half a paisa up", () => {
    // 5,832 / 11.664 = 500 exactly
    expect(perTolaToPerGramPaisas(5_832)).toBe(500);
    // 729 / 11.664 = 62.5 exactly
    expect(perTolaToPerGramPaisas(729)).toBe(63);
    expect(perTolaToPerGramPaisas(728)).toBe(62);
    // 125 x 11.664 = 1,458 exactly
    expect(perGramToPerTolaPaisas(125)).toBe(1_458);
  });

  it("rounds per tola to the nearest paisa", () => {
    // 1 x 11.664 = 11.664, 3 x 11.664 = 34.992, 2 x 11.664 = 23.328
    expect(perGramToPerTolaPaisas(1)).toBe(12);
    expect(perGramToPerTolaPaisas(2)).toBe(23);
    expect(perGramToPerTolaPaisas(3)).toBe(35);
  });

  it("keeps a per gram price through a round trip", () => {
    for (const perGram of [1, 999, 38_281, 3_233_257, 100_000_000]) {
      expect(perTolaToPerGramPaisas(perGramToPerTolaPaisas(perGram))).toBe(perGram);
    }
  });

  it("can differ by a few paisas for a per tola round trip", () => {
    const perTola = 40_000_000; // Rs 4,00,000
    const back = perGramToPerTolaPaisas(perTolaToPerGramPaisas(perTola));
    expect(back).not.toBe(perTola);
    expect(Math.abs(back - perTola)).toBeLessThanOrEqual(6);
  });

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])("refuses %d", (value) => {
    expect(() => perTolaToPerGramPaisas(value)).toThrow(RangeError);
    expect(() => perGramToPerTolaPaisas(value)).toThrow(RangeError);
  });
});
