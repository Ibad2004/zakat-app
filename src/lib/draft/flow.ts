// What was ticked on "What do you own?", and so which forms the person sees.
// Until the person has chosen (owned is null) every form counts as asked, so
// nothing can be calculated yet; the Calculate page shows no form and asks for
// a tick.
import type { AssetStepId, Draft } from "./draft";
import { emptyWeight } from "./draft";
import { hasEntries } from "./items";
import { STEPS, type Step, type StepId } from "./steps";

export interface Tile {
  id: AssetStepId;
  label: string;
}

export interface TileGroup {
  id: string;
  title: string;
  tiles: Tile[];
}

/** The tiles in their groups. Each tile opens the form with the same id. */
export const TILE_GROUPS: readonly TileGroup[] = [
  {
    id: "money",
    title: "Money",
    tiles: [
      { id: "cash", label: "Cash in hand" },
      { id: "bank", label: "Bank accounts" },
      { id: "gold", label: "Gold" },
      { id: "silver", label: "Silver" },
    ],
  },
  {
    id: "investments",
    title: "Investments",
    tiles: [
      { id: "business-stock", label: "Goods to sell" },
      { id: "shares", label: "Shares and prize bonds" },
      { id: "plots", label: "Plots to resell" },
      { id: "committee", label: "Committee (BC)" },
    ],
  },
  {
    id: "owed-to-you",
    title: "Owed to you",
    tiles: [
      { id: "money-owed", label: "Money others owe me" },
      { id: "provident-fund", label: "Provident fund" },
    ],
  },
  {
    id: "what-you-owe",
    title: "What you owe",
    tiles: [
      { id: "debts", label: "Debts and instalments" },
      { id: "bank-deduction", label: "Bank took zakat" },
    ],
  },
];

export const TILES: readonly Tile[] = TILE_GROUPS.flatMap((group) => group.tiles);

export interface FormGroup {
  title: string;
  /** The forms of the group, in the order of STEPS. */
  steps: AssetStepId[];
}

/**
 * The groups of forms under "Your details" on the Calculate page. Each holds the
 * forms of one or two tile groups, so a form sits under the same heading as its
 * tile. Within a group the forms keep the order of STEPS.
 */
export const FORM_GROUPS: readonly FormGroup[] = [
  { title: "Money", tileGroups: ["money"] },
  { title: "Investments and business", tileGroups: ["investments"] },
  { title: "Owed and owing", tileGroups: ["owed-to-you", "what-you-owe"] },
].map(({ title, tileGroups }) => {
  const inGroup = new Set(
    TILE_GROUPS.filter((group) => tileGroups.includes(group.id)).flatMap((group) =>
      group.tiles.map((tile) => tile.id),
    ),
  );
  return {
    title,
    steps: STEPS.map((step) => step.id).filter((id): id is AssetStepId =>
      inGroup.has(id as AssetStepId),
    ),
  };
});

export const tileLabel = (id: AssetStepId) => TILES.find((tile) => tile.id === id)!.label;

/** Whether a form is part of the flow. Everything is, until the person has chosen. */
export const isOwned = (draft: Draft, step: AssetStepId): boolean =>
  draft.owned === null || draft.owned[step] === true;

/**
 * Whether a form counts as nothing entered: it was skipped, or it is not ticked on
 * "What do you own?".
 */
export const saidNone = (draft: Draft, step: AssetStepId) =>
  !hasEntries(draft, step) && (draft.none[step] === true || !isOwned(draft, step));

export const ownedCount = (draft: Draft): number =>
  draft.owned === null ? 0 : Object.values(draft.owned).filter(Boolean).length;

/**
 * The screens after "What do you own?", in order: the ticked forms, then prices.
 * The step being shown is kept even when it is not ticked, so that a link to it
 * still has a place to go back and forward from.
 */
export function flowSteps(draft: Draft, current?: StepId): Step[] {
  return STEPS.filter(
    (step) =>
      step.id === "prices" ||
      step.id === current ||
      isOwned(draft, step.id as AssetStepId),
  );
}

/** The forms that have a number in "Step N of M". */
export const numberedFlow = (draft: Draft, current?: StepId): Step[] =>
  flowSteps(draft, current).filter((step) => step.id !== "prices");

/** The ticked tiles that already hold entries. */
export const ticksWithEntries = (draft: Draft, steps: readonly AssetStepId[]): AssetStepId[] =>
  steps.filter((step) => hasEntries(draft, step));

/** Empties a form, as if nothing had been entered or skipped there. */
export function clearStepData(draft: Draft, step: AssetStepId): Draft {
  const none = { ...draft.none };
  delete none[step];
  const cleared: Draft = { ...draft, none };
  switch (step) {
    case "cash":
      return { ...cleared, cash: "" };
    case "bank":
      return { ...cleared, bankAccounts: [] };
    case "gold":
      return { ...cleared, goldItems: [] };
    case "silver":
      return { ...cleared, silver: emptyWeight() };
    case "business-stock":
      return { ...cleared, stockItems: [] };
    case "money-owed":
      return { ...cleared, moneyOwed: [] };
    case "shares":
      return { ...cleared, shares: [], prizeBonds: [] };
    case "plots":
      return { ...cleared, plots: [] };
    case "committee":
      return { ...cleared, committees: [] };
    case "provident-fund":
      return { ...cleared, providentFunds: [] };
    case "debts":
      return { ...cleared, dueDebts: [], loans: [], deferredMahr: "" };
    case "bank-deduction":
      return { ...cleared, bankDeduction: "", balancesBeforeDeduction: null };
  }
}

/** Ticks or unticks a tile. Unticking does not remove entries: see clearStepData. */
export function setTile(draft: Draft, step: AssetStepId, on: boolean): Draft {
  const owned = { ...(draft.owned ?? {}) };
  if (on) owned[step] = true;
  else delete owned[step];
  return { ...draft, owned };
}
