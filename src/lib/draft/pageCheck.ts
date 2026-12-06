// What the Calculate button checks on the Calculate page. These are the checks
// the Review screen used to make before Calculate (toEngineInput, which the
// result also uses), with each problem pointing at the control on the page that
// fixes it, so that the page can mark it and move focus there.
import type { AssetStepId, Draft } from "./draft";
import { isOwned, ownedCount } from "./flow";
import { sectionId, STEPS, type Section } from "./steps";
import { toEngineInput } from "./toEngineInput";
import { DRAFT_MESSAGES, validateSetup, validateStep } from "./validate";
import { todayLocal } from "./zakatYear";

export interface PageProblem {
  /** The id of the control that fixes it, or of its part of the page. */
  field: string;
  message: string;
  section: Section;
}

/**
 * Every list form has an add button. On one page they need ids of their own, so
 * the "add" a check points at becomes the form's own add button.
 */
export const addButtonId = (step: AssetStepId) => `${step}-add`;

const onPage = (step: AssetStepId, field: string) => (field === "add" ? addButtonId(step) : field);

/** The ticked forms, in order. None until a tile is ticked. */
export const pageForms = (draft: Draft): AssetStepId[] =>
  draft.owned === null
    ? []
    : STEPS.flatMap(({ id }) =>
        id !== "prices" && isOwned(draft, id as AssetStepId) ? [id as AssetStepId] : [],
      );

/** Everything that stops Calculate, in the order of the page. Empty when the result can be shown. */
export function pageProblems(draft: Draft, today = todayLocal()): PageProblem[] {
  const problems: PageProblem[] = validateSetup(draft, today).map((error) => ({
    ...error,
    section: "setup",
  }));

  // As on "What do you own?": at least one tick, and then each ticked form is
  // filled in or skipped.
  if (ownedCount(draft) === 0) {
    problems.push({ field: "tiles", message: DRAFT_MESSAGES.chooseOne, section: "owned" });
  } else {
    for (const step of pageForms(draft)) {
      problems.push(
        ...validateStep(draft, step).map((error) => ({
          field: onPage(step, error.field),
          message: error.message,
          section: step,
        })),
      );
    }
  }

  problems.push(
    ...validateStep(draft, "prices").map((error) => ({ ...error, section: "prices" as const })),
  );
  if (problems.length > 0) return problems;

  // The same conversion the result uses, so the result never refuses what
  // Calculate let through. The engine has the last word, for limits such as
  // very large totals; those problems point at their part of the page.
  const converted = toEngineInput(draft);
  return converted.ok
    ? []
    : converted.problems.map((problem) => ({
        field: sectionId(problem.step),
        message: problem.message,
        section: problem.step,
      }));
}
