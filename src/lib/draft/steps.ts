// The wizard's steps in order. Issues #11 and #12 add more; the step count and
// the progress bar follow this list.
import type { AssetStepId } from "./draft";

export type StepId = AssetStepId | "prices";

export interface Step {
  id: StepId;
  /** Used in "Step N of M: topic" and "Next: topic". */
  topic: string;
}

export const STEPS: readonly Step[] = [
  { id: "cash", topic: "Cash" },
  { id: "bank", topic: "Bank balances" },
  { id: "gold", topic: "Gold" },
  { id: "silver", topic: "Silver" },
  { id: "business-stock", topic: "Business stock" },
  { id: "prices", topic: "Prices" },
];

export const findStep = (id: string): Step | undefined => STEPS.find((step) => step.id === id);

export const stepHref = (id: StepId, fromReview = false) =>
  `/wizard/${id}${fromReview ? "?from=review" : ""}`;
