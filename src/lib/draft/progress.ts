// Where the person has got to, for the Home screen.
import { emptyDraft, type Draft } from "./draft";
import { numberedFlow } from "./flow";
import { pageForms, pageProblems } from "./pageCheck";
import { sectionHref, type Section } from "./steps";
import { validateStep } from "./validate";

/** Typed prices alone do not count: they are kept when starting again. */
export function hasEnteredAnything(draft: Draft | null): boolean {
  if (draft === null) return false;
  const answers = (value: Draft) => JSON.stringify({ ...value, prices: null, nextId: 0, lastStep: null, lastChanged: null });
  return answers(draft) !== answers(emptyDraft());
}

export function hasTypedPrices(draft: Draft): boolean {
  const { gold, silver } = draft.prices;
  return [...Object.values(gold), silver].some((price) => price.trim() !== "");
}

/**
 * The part of the Calculate page the person last worked in, when it is still
 * on the page: a form that is no longer ticked is not.
 */
function lastSection(draft: Draft): Section | null {
  const last = draft.lastStep;
  if (last === null) return null;
  if (last === "setup" || last === "owned" || last === "prices") return last;
  return pageForms(draft).includes(last) ? last : null;
}

/**
 * Where Continue goes: the Calculate page, at the part last worked in, or else
 * at the first part that still needs something.
 */
export function continueHref(draft: Draft): string {
  const last = lastSection(draft);
  if (last !== null) return sectionHref(last);
  const [first] = pageProblems(draft);
  return first ? sectionHref(first.section) : "/calculate";
}

/** Clears the answers. Typed prices are kept, but must be confirmed again. */
export function freshDraftKeepingPrices(old: Draft): Draft {
  return { ...emptyDraft(), prices: { ...old.prices, confirmed: null } };
}

/** How many of the forms in the flow are done: filled in correctly, or skipped. */
export function formsDone(draft: Draft): { done: number; total: number } {
  const forms = numberedFlow(draft);
  return {
    done: forms.filter((form) => validateStep(draft, form.id).length === 0).length,
    total: forms.length,
  };
}
