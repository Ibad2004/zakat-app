// The outside source links of each rule and section, read from the rules
// document's own links, so that a printed result can show where each rule
// comes from. Nothing here is a copy: it is worked out from the document.
import type { RuleId, ZakatReport } from "@/lib/zakat/types";
import { linksIn, type Block } from "./rules-markdown";

export interface SourceLink {
  text: string;
  href: string;
}

/** Rule or section number, such as "2.4" or "3", to its source links, in order. */
export type RuleSources = Record<string, SourceLink[]>;

export function sourcesByRule(blocks: Block[]): RuleSources {
  const found: RuleSources = {};
  let section: string | undefined;
  const add = (key: string, block: Block) => {
    const links = linksIn([block]);
    const list = (found[key] ??= []);
    for (const link of links) {
      if (!list.some((known) => known.href === link.href)) list.push(link);
    }
  };
  for (const block of blocks) {
    if (block.type === "heading" && block.level === 2) {
      section = /^(\d+)\./.exec(block.text)?.[1];
      continue;
    }
    if (!section) continue;
    // A section's links include those of its numbered rules.
    add(section, block);
    if (block.type === "paragraph" && block.ruleId) add(block.ruleId, block);
  }
  return found;
}

/** Every rule and section the report names, in the document's order. */
export function rulesInReport(report: ZakatReport): RuleId[] {
  const ids = new Set<RuleId>([
    ...report.counted.map((line) => line.ruleId),
    // The result always reminds that things you use yourself are not counted.
    "4",
    ...report.notCounted.map((line) => line.ruleId),
    ...report.debts.map((line) => line.ruleId),
    report.nisab.ruleId,
    report.zakatRuleId,
    report.explanation.ruleId,
    report.bankDeduction.ruleId,
    ...report.notes.map((note) => note.ruleId),
    ...report.openPoints.map((point) => point.ruleId),
  ]);
  const order = (id: string) => id.split(".").map(Number);
  return [...ids].sort((a, b) => {
    const [a1, a2 = 0] = order(a);
    const [b1, b2 = 0] = order(b);
    return a1 - b1 || a2 - b2;
  });
}

/**
 * The full address of a page of the app, for a printed copy. The address the
 * page was opened at is used when it is https; otherwise the app's public
 * address, which the server knows. A PDF needs a full address: a link written
 * as "/rules#rule-2-4" has no site to go to once it is saved.
 */
export function absoluteAddress(path: string, pageOrigin: string | null, siteAddress: string): string {
  const https = (address: string | null | undefined) => address?.startsWith("https://");
  const base = [pageOrigin, siteAddress].find(https) ?? (siteAddress || pageOrigin);
  if (!base || !/^https?:\/\//.test(base)) return path;
  return new URL(path, `${base.replace(/\/+$/, "")}/`).href;
}
