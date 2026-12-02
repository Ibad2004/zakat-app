// @vitest-environment node
// The route, with every network call mocked. No test uses a real key.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fakeFetch,
  goldPage,
  html,
  json,
  providerBody,
  ROBOTS_CLOSED,
  ROBOTS_OPEN,
  silverPage,
} from "@/lib/rates/auto/fixtures";
import type { PricesResponse } from "@/lib/rates/auto/types";

const KEY = "test-key-not-real-0000";
const PROVIDER = "https://goldpricez.com/api/rates/currency/pkr/measure/gram/metal/all";
const SITE = "https://hamariweb.com";

type Pages = Parameters<typeof fakeFetch>[0];
const sarafa: Pages = {
  [`${SITE}/robots.txt`]: () => html(ROBOTS_OPEN),
  [`${SITE}/finance/gold_rate/`]: () => html(goldPage()),
  [`${SITE}/finance/silver_rate/`]: () => html(silverPage()),
};
const provider: Pages = { [PROVIDER]: () => json(providerBody()) };

async function ask(pages: Pages, env: Record<string, string> = {}) {
  vi.resetModules();
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  const { fetcher, calls } = fakeFetch(pages);
  vi.stubGlobal("fetch", fetcher);
  const { GET } = await import("./route");
  const response = await GET();
  return {
    response,
    body: (await response.clone().json()) as PricesResponse,
    text: await response.text(),
    calls,
  };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-30T09:00:00Z"));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("GET /api/prices", () => {
  it("gives the Pakistani market rate for every price, with its source, kind and time", async () => {
    const { body, response } = await ask(sarafa, { PK_RATE_SOURCES: "" });
    expect(response.status).toBe(200);
    expect(body.status).toBe("ok");
    expect(body.prices["24"]).toEqual({
      perTolaPaisas: "38883600",
      source: "hamariweb.com (Sarafa Association rate)",
      kind: "pakistan-market",
      fetchedAt: "2026-11-30T09:00:00.000Z",
    });
    expect(body.prices["22"]?.perTolaPaisas).toBe("35642500");
    expect(body.prices.silver?.perTolaPaisas).toBe("487800");
    expect(response.headers.get("cache-control")).toBe("public, s-maxage=60");
  });

  it("gives an international estimate when the Pakistani source is switched off", async () => {
    const { body, calls } = await ask(provider, {
      PK_RATE_SOURCES: "none",
      GOLD_API_PROVIDER: "goldpricez",
      GOLD_API_KEY: KEY,
    });
    expect(body.status).toBe("ok");
    expect(Object.values(body.prices).every((entry) => entry.kind === "international-estimate")).toBe(true);
    expect(body.prices["24"]?.source).toBe("GoldPriceZ.com");
    expect(calls).toHaveLength(1);
  });

  it("falls back to the estimate when the Pakistani site is down", async () => {
    const { body } = await ask(provider, { GOLD_API_PROVIDER: "goldpricez", GOLD_API_KEY: KEY });
    expect(body.status).toBe("ok");
    expect(body.prices["24"]?.kind).toBe("international-estimate");
    expect(body.problems).toContain("The Pakistani rate site could not be reached.");
  });

  it("does not read a Pakistani page that robots.txt disallows", async () => {
    const { body, calls } = await ask({
      ...sarafa,
      [`${SITE}/robots.txt`]: () => html(ROBOTS_CLOSED),
    });
    expect(body.status).toBe("unavailable");
    expect(calls.map((call) => call.url)).toEqual([`${SITE}/robots.txt`]);
  });

  it("says the prices are unavailable when every source fails", async () => {
    const { body, response } = await ask({}, { GOLD_API_PROVIDER: "goldpricez", GOLD_API_KEY: KEY });
    expect(body.status).toBe("unavailable");
    expect(body.prices).toEqual({});
    expect(body.lastGood).toBeNull();
    expect(body.problems.length).toBeGreaterThan(0);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("says the prices are unavailable when no provider is set up and the Pakistani site is down", async () => {
    const { body } = await ask({});
    expect(body.status).toBe("unavailable");
    expect(body.problems).toContain("The international price service is not set up.");
  });

  it("does not use a provider it does not know", async () => {
    const { body, calls } = await ask(provider, {
      PK_RATE_SOURCES: "none",
      GOLD_API_PROVIDER: "someone-else",
      GOLD_API_KEY: KEY,
    });
    expect(body.status).toBe("unavailable");
    expect(calls).toHaveLength(0);
  });

  it.each([
    ["429", () => json({ error: true }, 429)],
    ["a rejected key", () => json({ error: true }, 401)],
    ["a server error", () => json({ error: true }, 503)],
    ["an answer that is not JSON", () => html("<html>oops</html>")],
    ["an answer with no prices", () => json({ hello: "world" })],
    ["a price far outside the range", () => json(providerBody({ ounce_price_usd: "99999999" }))],
  ])("says the prices are unavailable after %s from the provider", async (_name, answer) => {
    const { body } = await ask(
      { [PROVIDER]: answer },
      { PK_RATE_SOURCES: "none", GOLD_API_PROVIDER: "goldpricez", GOLD_API_KEY: KEY },
    );
    expect(body.status === "unavailable" || body.status === "partial").toBe(true);
    expect(body.prices["24"]).toBeUndefined();
  });

  it("never sends the key to the browser, in the answer, the problems or the address", async () => {
    const { text, calls } = await ask(
      { [PROVIDER]: () => json({ error: true, echo: KEY }, 401) },
      { PK_RATE_SOURCES: "none", GOLD_API_PROVIDER: "goldpricez", GOLD_API_KEY: KEY },
    );
    expect(text).not.toContain(KEY);
    expect(calls.every((call) => !call.url.includes(KEY))).toBe(true);
  });
});

describe("the key", () => {
  /** Every source file except the tests. */
  function sources(directory: string): string[] {
    return readdirSync(directory).flatMap((name) => {
      const path = join(directory, name);
      if (statSync(path).isDirectory()) return sources(path);
      return /\.(ts|tsx)$/.test(name) && !/\.test\./.test(name) && name !== "fixtures.ts" ? [path] : [];
    });
  }

  it("is read in one file only, and that file is not used by any page or component", () => {
    const root = join(process.cwd(), "src");
    const readers = sources(root).filter((file) => readFileSync(file, "utf8").includes("GOLD_API_KEY"));
    expect(readers.map((file) => file.replace(root, "").replace(/\\/g, "/"))).toEqual([
      "/lib/rates/auto/env.ts",
    ]);

    const users = sources(root).filter((file) => {
      const text = readFileSync(file, "utf8");
      return text.includes("rates/auto/env") || text.includes('from "./env"');
    });
    expect(users.map((file) => file.replace(root, "").replace(/\\/g, "/"))).toEqual([
      "/app/api/prices/route.ts",
    ]);
  });
});
