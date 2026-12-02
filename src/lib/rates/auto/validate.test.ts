import { describe, expect, it } from "vitest";
import type { PriceKey, SourceReading } from "./types";
import {
  agree,
  checkReading,
  isInSaneRange,
  PROBLEM,
  ratioHolds,
  SANE_PRICE_RANGE_RUPEES_PER_TOLA,
} from "./validate";

const NOW = new Date("2026-11-30T09:00:00Z");
const rupees = (value: number) => BigInt(Math.round(value * 100));

// The Sarafa rate on 30 Nov 2026, used only as test values: 24K Rs 388,836 and
// 22K Rs 356,425 per tola, silver Rs 4,878. The 10 gram prices are the tola
// prices divided by 1.1664.
function reading(changes: Partial<SourceReading> = {}): SourceReading {
  return {
    source: "Test source",
    kind: "pakistan-market",
    fetchedAt: NOW.toISOString(),
    sourceTime: "2026-11-30T01:10:00Z",
    perTola: { "24": rupees(388_836), "22": rupees(356_425), silver: rupees(4_878) },
    perTenGram: { "24": rupees(333_366), "22": rupees(305_582), silver: rupees(4_182) },
    ...changes,
  };
}

describe("the price range", () => {
  it("is set in one named constant", () => {
    expect(SANE_PRICE_RANGE_RUPEES_PER_TOLA).toEqual({
      gold: { min: 50_000, max: 2_000_000 },
      silver: { min: 500, max: 50_000 },
    });
  });

  it.each<[PriceKey, number, boolean]>([
    ["24", 388_836, true],
    ["24", 49_999, false],
    ["24", 2_000_001, false],
    ["22", 356_425, true],
    ["18", 291_627, true],
    // A price of 18K is checked as 24K: Rs 30,000 is Rs 40,000 as 24K, which is too low.
    ["18", 30_000, false],
    ["silver", 4_878, true],
    ["silver", 499, false],
    ["silver", 50_001, false],
    ["silver", 4_878_000, false],
  ])("%s at Rs %d is %s", (key, price, expected) => {
    expect(isInSaneRange(key, rupees(price))).toBe(expected);
  });

  it("leaves out a price outside the range and says so", () => {
    const { reading: kept, problems } = checkReading(
      reading({ perTola: { "24": rupees(3_888_360), "22": rupees(356_425) }, perTenGram: {} }),
      NOW,
    );
    expect(kept.perTola["24"]).toBeUndefined();
    expect(kept.perTola["22"]).toBe(rupees(356_425));
    expect(problems).toEqual([PROBLEM.range("24")]);
  });
});

describe("the ratio of one tola to ten grams", () => {
  it("holds for the published prices", () => {
    expect(ratioHolds(rupees(388_836), rupees(333_366))).toBe(true);
    expect(ratioHolds(rupees(4_878), rupees(4_182))).toBe(true);
  });

  it("fails when a price was read per gram or per 10 grams by mistake", () => {
    expect(ratioHolds(rupees(388_836), rupees(388_836))).toBe(false);
    expect(ratioHolds(rupees(388_836), rupees(333_366 * 1.01))).toBe(false);
  });

  it("is not asked for when only one of the two is published", () => {
    const { reading: kept, problems } = checkReading(reading({ perTenGram: {} }), NOW);
    expect(Object.keys(kept.perTola).sort()).toEqual(["22", "24", "silver"]);
    expect(problems).toEqual([]);
  });

  it("leaves out a price whose two figures do not match", () => {
    const { reading: kept, problems } = checkReading(
      reading({ perTenGram: { "24": rupees(388_836), "22": rupees(305_582) } }),
      NOW,
    );
    expect(kept.perTola["24"]).toBeUndefined();
    expect(kept.perTola["22"]).toBe(rupees(356_425));
    expect(problems).toEqual([PROBLEM.ratio("24")]);
  });
});

describe("karat order", () => {
  it("leaves out every gold price when a lower karat costs as much as a higher one", () => {
    const { reading: kept, problems } = checkReading(
      reading({
        perTola: { "24": rupees(356_425), "22": rupees(388_836), silver: rupees(4_878) },
        perTenGram: {},
      }),
      NOW,
    );
    expect(kept.perTola).toEqual({ silver: rupees(4_878) });
    expect(problems).toEqual([PROBLEM.order]);
  });
});

describe("the age of a rate", () => {
  it("accepts a rate set today or yesterday", () => {
    expect(checkReading(reading({ sourceTime: "2026-11-29T12:00:00Z" }), NOW).problems).toEqual([]);
  });

  it("refuses a rate older than two days", () => {
    const { reading: kept, problems } = checkReading(
      reading({ sourceTime: "2026-11-27T12:00:00Z" }),
      NOW,
    );
    expect(kept.perTola).toEqual({});
    expect(problems).toEqual([PROBLEM.old]);
  });

  it("refuses a rate dated in the future", () => {
    expect(checkReading(reading({ sourceTime: "2026-12-05T00:00:00Z" }), NOW).problems).toEqual([
      PROBLEM.future,
    ]);
  });

  it("does not ask for a date when the source gives none", () => {
    expect(checkReading(reading({ sourceTime: null }), NOW).problems).toEqual([]);
  });
});

describe("two Pakistani sources", () => {
  it("agree within 2 percent", () => {
    const other = reading({
      perTola: { "24": rupees(388_836 * 1.019), "22": rupees(356_425 * 0.981), silver: rupees(4_878) },
    });
    expect(agree(reading(), other)).toBe(true);
  });

  it("do not agree beyond 2 percent on one price", () => {
    const other = reading({ perTola: { "24": rupees(388_836 * 1.03) } });
    expect(agree(reading(), other)).toBe(false);
  });

  it("are compared only on the prices both have", () => {
    expect(agree(reading(), reading({ perTola: { "18": rupees(291_627) } }))).toBe(true);
  });
});
