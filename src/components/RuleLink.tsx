// A rule number that links to the rules document, until the app has its own
// Rules & Sources page (issue #16).
import type { RuleId } from "@/lib/zakat/types";

export const RULES_URL = "https://github.com/Ibad2004/zakat-app/blob/main/docs/zakat-rules.md";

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

export const ruleHref = (id: RuleId) => `${RULES_URL}#${SECTION_ANCHORS[id.split(".")[0]]}`;

export function RuleLink({ id, className }: { id: RuleId; className?: string }) {
  return (
    <a className={className} href={ruleHref(id)} target="_blank" rel="noreferrer">
      {ruleName(id)}
    </a>
  );
}
