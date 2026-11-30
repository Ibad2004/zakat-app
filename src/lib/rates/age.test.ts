// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PRICE_RULE_QUOTES, priceAge } from "./age";

describe("price age", () => {
  it("gives no warning for a price from the zakat date", () => {
    expect(priceAge("2026-11-30", "2026-11-30")).toEqual({
      daysBeforeZakatDate: 0,
      warning: null,
    });
  });

  it("warns about an older price and quotes the rules", () => {
    const age = priceAge("2026-11-27", "2026-11-30");
    expect(age.daysBeforeZakatDate).toBe(3);
    expect(age.warning).toContain("3 days before your zakat date, 2026-11-30");
    expect(age.warning).toContain(`Rule 2.4: "${PRICE_RULE_QUOTES["2.4"]}"`);
    expect(age.warning).toContain(`Rule 2.5: "${PRICE_RULE_QUOTES["2.5"]}"`);
  });

  it("warns about a price from after the zakat date", () => {
    const age = priceAge("2026-12-01", "2026-11-30");
    expect(age.daysBeforeZakatDate).toBe(-1);
    expect(age.warning).toContain("1 day after your zakat date");
  });

  it.each([
    ["2028-02-28", "2028-03-01", 2],
    ["2026-12-31", "2027-01-01", 1],
    ["2025-11-30", "2026-11-30", 365],
  ])("counts whole days from %s to %s", (price, zakat, days) => {
    expect(priceAge(price, zakat).daysBeforeZakatDate).toBe(days);
  });

  it.each(["", "2026-02-30", "30-11-2026"])("refuses the date %j", (date) => {
    expect(() => priceAge(date, "2026-11-30")).toThrow(RangeError);
    expect(() => priceAge("2026-11-30", date)).toThrow(RangeError);
  });

  it("quotes the rules word for word", () => {
    const doc = readFileSync("docs/zakat-rules.md", "utf8");
    for (const quote of Object.values(PRICE_RULE_QUOTES)) expect(doc).toContain(quote);
  });
});

describe("the rates files", () => {
  it.each(["convert.ts", "schema.ts", "build.ts", "age.ts"])("%s uses no network", (file) => {
    const source = readFileSync(`src/lib/rates/${file}`, "utf8");
    expect(source).not.toMatch(/fetch\s*\(|XMLHttpRequest|https?:\/\/|process\.env/);
  });
});
