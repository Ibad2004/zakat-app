// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { debts, report } from "./test-helpers";
import type { ZakatReport } from "./types";

const everything = () =>
  report({
    cashPaisas: 100,
    bankBalances: [{ amountPaisas: 100 }],
    gold: [{ karat: 24, grams: 100, use: "worn" }],
    silverGrams: 10,
    businessStock: [{ marketValuePaisas: 100 }],
    moneyOwedToThem: [
      { amountPaisas: 100, expectation: "strong" },
      { amountPaisas: 100, expectation: "doubtful" },
    ],
    shares: [{ purpose: "long-term", marketValuePaisas: 100, zakatablePartPaisas: 40 }],
    prizeBonds: [{ faceValuePaisas: 100 }],
    plots: [
      { currentMarketValuePaisas: 100, firmResaleIntention: true },
      { currentMarketValuePaisas: 100, firmResaleIntention: false },
    ],
    committees: [
      { paidInPaisas: 100, receivedPaisas: 0 },
      { paidInPaisas: 0, receivedPaisas: 100, excessRepaidWithinComingYear: true },
    ],
    providentFunds: [
      { contribution: "voluntary", received: false, amountPaisas: 100 },
      { contribution: "compulsory", received: false, amountPaisas: 100 },
    ],
    otherItems: [{ kind: "car" }],
    debts: debts({
      shortTerm: [{ amountPaisas: 100 }],
      longTerm: [{ outstandingPaisas: 100, instalmentPaisas: 10, instalmentsDueInComingYear: 2 }],
      deferredMahrPaisas: 100,
    }),
    bankDeductionPaisas: 100,
  });

const ruleIds = (result: ZakatReport) => [
  ...[...result.counted, ...result.notCounted, ...result.debts].map((line) => line.ruleId),
  ...result.notes.map((note) => note.ruleId),
  ...result.openPoints.map((point) => point.ruleId),
  result.nisab.ruleId,
  result.zakatRuleId,
  result.explanation.ruleId,
  result.bankDeduction.ruleId,
];

describe("the report", () => {
  it("uses only rule ids that match a section or rule in the doc", () => {
    const doc = readFileSync("docs/zakat-rules.md", "utf8");
    const inDoc = new Set([
      ...[...doc.matchAll(/^## (\d+)\./gm)].map((match) => match[1]),
      ...[...doc.matchAll(/\*\*Rule (\d+\.\d+)/g)].map((match) => match[1]),
    ]);

    for (const id of ruleIds(everything())) expect(inDoc).toContain(id);
  });

  it("adds up line by line", () => {
    const result = everything();
    const counted = result.counted.reduce((total, line) => total + line.amountPaisas, 0);
    const subtracted = result.debts.reduce((total, line) => total + line.subtractedPaisas, 0);

    expect(result.totalCountedPaisas).toBe(counted);
    expect(result.totalDebtsSubtractedPaisas).toBe(subtracted);
    expect(result.netWealthPaisas).toBe(counted - subtracted);
  });

  it("gives every line that is not counted a reason", () => {
    expect(everything().notCounted.every((line) => line.reason.length > 0)).toBe(true);
  });
});

describe("the engine stays pure", () => {
  const folder = "src/lib/zakat";
  const sources = readdirSync(folder).filter(
    (file) => !file.endsWith(".test.ts") && file !== "test-helpers.ts",
  );

  it.each(sources)("%s imports only zod and its own files", (file) => {
    const source = readFileSync(`${folder}/${file}`, "utf8");
    const imports = [...source.matchAll(/from\s+"([^"]+)"/g)].map((match) => match[1]);

    for (const name of imports) expect(name).toMatch(/^(zod$|\.\/)/);
    expect(source).not.toMatch(/\b(window|document|localStorage|fetch)\s*[.(]/);
  });
});
