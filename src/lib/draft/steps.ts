// The forms in order, then the prices. The Calculate page shows the ticked
// forms in this order.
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

/** A part of the Calculate page: the date, the tiles, one form, or the prices. */
export type Section = "setup" | "owned" | StepId;

/** The id of a part of the Calculate page, for links and for Continue. */
export const sectionId = (section: Section): string =>
  section === "setup"
    ? "your-zakat-date"
    : section === "owned"
      ? "what-you-own"
      : section === "prices"
        ? "prices"
        : `form-${section}`;

export const sectionHref = (section: Section) => `/calculate#${sectionId(section)}`;

/** What a part of the Calculate page is called in a list of problems. */
export const sectionTopic = (section: Section): string =>
  section === "setup" ? "Zakat date" : section === "owned" ? "What you own" : findStep(section)!.topic;
