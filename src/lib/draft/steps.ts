// The wizard's screens in order. The step count and the progress bar follow
// this list.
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
  { id: "money-owed", topic: "Money owed to you" },
  { id: "shares", topic: "Shares and prize bonds" },
  { id: "plots", topic: "Plots" },
  { id: "committee", topic: "Committee (BC)" },
  { id: "provident-fund", topic: "Provident fund" },
  { id: "debts", topic: "Debts" },
  { id: "bank-deduction", topic: "Bank deduction" },
  { id: "prices", topic: "Prices" },
];

/**
 * The numbered steps are the spec's twelve. Prices come after them without a
 * number: the spec lists Rates as a screen of its own.
 */
export const NUMBERED_STEPS = STEPS.filter((step) => step.id !== "prices");

/** A topic inside a sentence: "committee (BC)" keeps its capitals. */
export const inSentence = (topic: string) => topic.charAt(0).toLowerCase() + topic.slice(1);

export const findStep = (id: string): Step | undefined => STEPS.find((step) => step.id === id);

export const stepHref = (id: StepId, fromReview = false) =>
  `/wizard/${id}${fromReview ? "?from=review" : ""}`;
