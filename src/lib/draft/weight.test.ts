import { describe, expect, it } from "vitest";
import { MILLIGRAMS_PER_MASHA, milligramsToGrams, parseWeight } from "./weight";

const weigh = (tola = "", masha = "", grams = "") => parseWeight({ tola, masha, grams });
const mg = (milligrams: number) => ({ ok: true, milligrams });

describe("tola, masha and grams to milligrams", () => {
  it("uses 1 tola = 11,664 mg and 1 masha = 972 mg", () => {
    expect(MILLIGRAMS_PER_MASHA).toBe(972);
    expect(weigh("1")).toEqual(mg(11_664));
    expect(weigh("", "1")).toEqual(mg(972));
    expect(weigh("", "12")).toEqual(weigh("1"));
  });

  it.each([
    [["10", "", ""], 116_640],
    [["7.5", "", ""], 87_480],
    [["52.5", "", ""], 612_360],
    [["5", "6", ""], 64_152],
    [["1", "1", "1"], 13_636],
    [["", "", "0.001"], 1],
    [["۱۰", "", ""], 116_640],
  ] as const)("adds %j to %i mg", ([tola, masha, grams], milligrams) => {
    expect(weigh(tola, masha, grams)).toEqual(mg(milligrams));
  });

  it("rounds the total once, to the nearest milligram, half up", () => {
    // 0.125 masha is 121.5 mg.
    expect(weigh("", "0.125")).toEqual(mg(122));
    // 0.001 tola is 11.664 mg, and 0.001 masha 0.972 mg: 12.636 together.
    expect(weigh("0.001", "0.001")).toEqual(mg(13));
    // 23.328 mg and 17.496 mg make 41 mg. Rounding each first would give 40.
    expect(weigh("0.002", "0.018")).toEqual(mg(41));
  });

  it("gives the engine grams with at most 3 decimal places", () => {
    expect(milligramsToGrams(116_640)).toBe(116.64);
    expect(milligramsToGrams(64_152)).toBe(64.152);
  });

  it("points at the part that is wrong", () => {
    expect(weigh("1", "-2")).toMatchObject({ ok: false, field: "masha" });
    expect(weigh("x")).toMatchObject({ ok: false, field: "tola" });
    expect(weigh("", "", "1.0005")).toMatchObject({ ok: false, field: "grams" });
  });

  it("needs a weight above zero", () => {
    expect(weigh()).toMatchObject({ ok: false, field: "weight" });
    expect(weigh("0", "0", "0")).toMatchObject({ ok: false, field: "weight" });
  });
});
