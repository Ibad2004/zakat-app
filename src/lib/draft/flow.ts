// What was ticked on "What do you own?", and so which forms the person sees.
// Until the person has chosen (owned is null) every form counts as asked, so
// nothing can be calculated yet; the Calculate page shows no form and asks for
// a tick.
import type { AssetStepId, Draft, ParkedAnswers } from "./draft";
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
      { id: "cash", label: "Cash" },
      { id: "bank", label: "Bank" },
      { id: "gold", label: "Gold" },
      { id: "silver", label: "Silver" },
    ],
  },
  {
    id: "investments",
    title: "Investments",
    tiles: [
      { id: "business-stock", label: "Business goods" },
      { id: "shares", label: "Shares" },
      { id: "plots", label: "Plots" },
      { id: "committee", label: "Committee (BC)" },
    ],
  },
  {
    id: "owed-to-you",
    title: "Owed to you",
    tiles: [
      { id: "money-owed", label: "Money owed to you" },
      { id: "provident-fund", label: "Provident fund" },
    ],
  },
  {
    id: "what-you-owe",
    title: "What you owe",
    tiles: [
      { id: "debts", label: "Debts" },
      { id: "bank-deduction", label: "Bank took zakat" },
    ],
  },
];

export const TILES: readonly Tile[] = TILE_GROUPS.flatMap((group) => group.tiles);

/** The tiles most people need, shown first, in this order. */
export const COMMON_TILES: readonly AssetStepId[] = [
  "cash",
  "bank",
  "gold",
  "silver",
  "business-stock",
  "shares",
  "plots",
  "money-owed",
  "debts",
];

/** Rarer situations, under "More situations" unless Settings shows all options. */
export const RARE_TILES: readonly AssetStepId[] = ["committee", "provident-fund", "bank-deduction"];

/** The order of the tiles on the page, and so of the forms. */
export const TILE_ORDER: readonly AssetStepId[] = [...COMMON_TILES, ...RARE_TILES];

/**
 * The rarer tiles the person was never shown: "More situations" was not opened,
 * Settings does not show all options, and none of them is ticked.
 */
export function notAsked(draft: Draft, showAll: boolean): AssetStepId[] {
  if (showAll || draft.moreShown) return [];
  return RARE_TILES.some((step) => draft.owned?.[step] === true) ? [] : [...RARE_TILES];
}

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

/** The parts of the draft that hold the answers of each form. */
export const STEP_FIELDS = {
  cash: ["cash"],
  bank: ["bankAccounts"],
  gold: ["goldItems"],
  silver: ["silver"],
  "business-stock": ["stockItems"],
  "money-owed": ["moneyOwed"],
  shares: ["shares", "prizeBonds"],
  plots: ["plots"],
  committee: ["committees"],
  "provident-fund": ["providentFunds"],
  debts: ["dueDebts", "loans", "deferredMahr"],
  "bank-deduction": ["bankDeduction", "balancesBeforeDeduction"],
} as const satisfies Record<AssetStepId, readonly (keyof ParkedAnswers)[]>;

/**
 * Unticking a tile moves its answers aside, so that its form and its numbers
 * leave the page and the calculation. Ticking it again brings them back.
 */
function park(draft: Draft, step: AssetStepId): Draft {
  const skipped = draft.none[step] === true;
  const parked = { ...draft.parked };
  if (hasEntries(draft, step) || skipped) {
    const answers: ParkedAnswers = skipped ? { skipped } : {};
    for (const field of STEP_FIELDS[step]) Object.assign(answers, { [field]: draft[field] });
    parked[step] = answers;
  }
  return { ...clearStepData(draft, step), parked };
}

function restore(draft: Draft, step: AssetStepId): Draft {
  const answers = draft.parked[step];
  if (!answers) return draft;
  const parked = { ...draft.parked };
  delete parked[step];
  const { skipped, ...fields } = answers;
  return {
    ...draft,
    ...fields,
    none: skipped ? { ...draft.none, [step]: true } : draft.none,
    parked,
  };
}

/**
 * Keeps aside the entries of every tile that is not ticked, as unticking does,
 * so that a form that is not on the page is not in the calculation either.
 * Older versions kept them in the draft. Nothing is lost: ticking the tile
 * again brings them back. A draft with no choice yet (owned null) is unchanged.
 */
export function parkUnticked(draft: Draft): Draft {
  if (draft.owned === null) return draft;
  return TILE_ORDER.filter(
    (step) => draft.owned?.[step] !== true && hasEntries(draft, step),
  ).reduce(
    (value, step) => park(value, step),
    draft,
  );
}

/** Ticks or unticks a tile. Unticking keeps the answers aside, and ticking again brings them back. */
export function setTile(draft: Draft, step: AssetStepId, on: boolean): Draft {
  const owned = { ...(draft.owned ?? {}) };
  const wasOn = owned[step] === true;
  if (on) owned[step] = true;
  else delete owned[step];
  if (on && !wasOn) return { ...restore(draft, step), owned };
  if (!on && wasOn) return { ...park(draft, step), owned };
  return { ...draft, owned };
}
