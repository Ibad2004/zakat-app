// A rule number that links to the rule on the Rules & Sources page.
import Link from "next/link";
import type { RuleId } from "@/lib/zakat/types";
import { rowAnchor, ruleAnchor } from "./rules-markdown";

/** The document's section headings, as the page names them. */
export const SECTION_ANCHORS: Record<string, string> = {
  "1": "1-nisab-the-minimum",
  "2": "2-zakat-date-and-which-price-to-use",
  "3": "3-what-is-counted",
  "4": "4-what-is-not-counted",
  "5": "5-debts-what-may-be-subtracted",
  "6": "6-bank-deduction-on-1st-ramadan",
  "7": "7-the-calculation-step-by-step",
  "8": "8-edge-cases",
  "9": "9-open-points-for-the-scholar",
};

export const ruleName = (id: RuleId) => (id.includes(".") ? `Rule ${id}` : `Section ${id}`);

/** A numbered rule has its own anchor. A section number points at the section. */
export const ruleHref = (id: RuleId) =>
  `/rules#${id.includes(".") ? ruleAnchor(id) : SECTION_ANCHORS[id]}`;

/**
 * A rule a form relies on: a numbered rule, a section, or one row of a
 * section's table (named by the row's first cell, word for word).
 */
export interface RuleRef {
  rule: RuleId;
  row?: string;
}

export const refHref = ({ rule, row }: RuleRef) =>
  row ? `/rules#${rowAnchor(rule, row)}` : ruleHref(rule);

export const refName = ({ rule, row }: RuleRef) =>
  row ? `Section ${rule}: ${row}` : ruleName(rule);

/** A link to one rule, section or table row, as a form's "Why?" note shows it. */
export function RuleRefLink({ refTo, className }: { refTo: RuleRef; className?: string }) {
  return (
    <Link className={className} href={refHref(refTo)}>
      {refName(refTo)}
    </Link>
  );
}

export function RuleLink({ id, className }: { id: RuleId; className?: string }) {
  return (
    <Link className={className} href={ruleHref(id)}>
      {ruleName(id)}
    </Link>
  );
}
