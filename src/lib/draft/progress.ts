// Where the person has got to, for the Home screen.
import { emptyDraft, type Draft } from "./draft";
import { flowSteps, numberedFlow } from "./flow";
import { hasEntries } from "./items";
import { stepHref, STEPS } from "./steps";
import type { AssetStepId } from "./draft";
import { listProblems } from "./toEngineInput";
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
 * The page the person was last on, when it still applies. A form that is no
 * longer ticked does not, and nor does the review while something is unfinished.
 */
function lastPageHref(draft: Draft): string | null {
  const last = draft.lastStep;
  if (last === null) return null;
  if (last === "setup") return "/setup";
  if (last === "owned") return "/owned";
  if (last === "review") return listProblems(draft).length === 0 ? "/review" : null;
  return flowSteps(draft).some((step) => step.id === last) ? stepHref(last) : null;
}

/** Where Continue goes: the last page visited, or else the first screen that still needs something, or the review. */
export function continueHref(draft: Draft): string {
  const last = lastPageHref(draft);
  if (last !== null) return last;
  const [first] = listProblems(draft);
  if (!first) return "/review";
  if (first.step === "setup") return "/setup";
  // The date is done, but the person has not yet said what they own.
  if (draft.owned === null && !hasAnyAnswer(draft)) return "/owned";
  return stepHref(first.step);
}

function hasAnyAnswer(draft: Draft): boolean {
  return STEPS.some(
    ({ id }) =>
      id !== "prices" && (hasEntries(draft, id as AssetStepId) || draft.none[id as AssetStepId]),
  );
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
