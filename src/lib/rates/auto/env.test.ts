// @vitest-environment node
import { describe, expect, it } from "vitest";
import { adaptersFromEnvironment, NOT_SET_UP } from "./env";

// Made-up keys. No test uses a real key.
const GOLDPRICEZ = "gp-test-not-real";
const METALCHARTS = "mc_test_not_real";

const international = (env: Record<string, string>) =>
  adaptersFromEnvironment({ PK_RATE_SOURCES: "none", ...env });

describe("choosing the international provider", () => {
  it("uses MetalCharts when its key is set and nothing is chosen", () => {
    const { adapters } = international({ METALCHARTS_API_KEY: METALCHARTS, GOLD_API_KEY: GOLDPRICEZ });
    expect(adapters.map((adapter) => adapter.id)).toEqual(["metalcharts"]);
  });

  it("uses goldpricez when only its key is set", () => {
    const { adapters } = international({ GOLD_API_KEY: GOLDPRICEZ });
    expect(adapters.map((adapter) => adapter.id)).toEqual(["goldpricez"]);
  });

  it("follows GOLD_API_PROVIDER when it is set, in any case", () => {
    const both = { METALCHARTS_API_KEY: METALCHARTS, GOLD_API_KEY: GOLDPRICEZ };
    expect(international({ ...both, GOLD_API_PROVIDER: "goldpricez" }).adapters[0].id).toBe("goldpricez");
    expect(international({ ...both, GOLD_API_PROVIDER: " MetalCharts " }).adapters[0].id).toBe("metalcharts");
  });

  it("uses none, and says so, without a key for the chosen provider", () => {
    const cases: Record<string, string>[] = [
      {},
      { GOLD_API_PROVIDER: "metalcharts", GOLD_API_KEY: GOLDPRICEZ },
      { GOLD_API_PROVIDER: "goldpricez", METALCHARTS_API_KEY: METALCHARTS },
      { GOLD_API_PROVIDER: "other", METALCHARTS_API_KEY: METALCHARTS },
      { METALCHARTS_API_KEY: "   " },
    ];
    for (const env of cases) {
      const { adapters, notes } = international(env);
      expect(adapters).toEqual([]);
      expect(notes).toEqual([NOT_SET_UP]);
    }
  });

  it("keeps the Pakistani reader first", () => {
    const { adapters } = adaptersFromEnvironment({ METALCHARTS_API_KEY: METALCHARTS });
    expect(adapters.map((adapter) => adapter.id)).toEqual(["hamariweb", "metalcharts"]);
  });

  it("puts no key in anything it returns", () => {
    const result = international({ METALCHARTS_API_KEY: METALCHARTS });
    expect(JSON.stringify(result)).not.toContain(METALCHARTS);
  });
});
