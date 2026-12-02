// Where the person has got to, for the Home screen.
import { emptyDraft, type Draft } from "./draft";
import { hasEntries } from "./items";
import { stepHref, STEPS } from "./steps";
import type { AssetStepId } from "./draft";
import { listProblems } from "./toEngineInput";

/** Typed prices alone do not count: they are kept when starting again. */
export function hasEnteredAnything(draft: Draft | null): boolean {
  if (draft === null) return false;
  const answers = (value: Draft) => JSON.stringify({ ...value, prices: null, nextId: 0 });
  return answers(draft) !== answers(emptyDraft());
}

export function hasTypedPrices(draft: Draft): boolean {
  const { gold, silver } = draft.prices;
  return [...Object.values(gold), silver].some((price) => price.trim() !== "");
}

/** The first screen that still needs something, or the review. */
export function continueHref(draft: Draft): string {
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
