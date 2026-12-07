// "Start again" on the result: the money answers and the prices are cleared, and
// the zakat date is kept, so that next year's calculation starts from it. The
// reminder settings are kept on their own (see prefs.ts) and are not touched.
import { emptyDraft, type Draft } from "./draft";

/** The parts of the draft that give the zakat date, which Start again keeps. */
export const DATE_FIELDS = [
  "zakatDate",
  "dateCalendar",
  "gregorianDate",
  "dateChoice",
  "firstOwnedDate",
  "firstOwnedGregorian",
  "wealthFellToZero",
  "newStartDate",
  "newStartGregorian",
] as const satisfies readonly (keyof Draft)[];

/**
 * A new draft with the same zakat date and the same person, and nothing else:
 * no tiles ticked, no amounts, no skipped forms, nothing kept aside, no prices.
 */
export function startAgain(draft: Draft, now = new Date()): Draft {
  const fresh = emptyDraft();
  const kept = Object.fromEntries(DATE_FIELDS.map((field) => [field, draft[field]]));
  return {
    ...fresh,
    ...kept,
    person: draft.person,
    // New items keep getting new ids.
    nextId: draft.nextId,
    lastChanged: now.toISOString(),
  };
}
