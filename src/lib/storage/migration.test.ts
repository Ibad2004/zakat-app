// Data saved by version 1 must come through the upgrade with nothing lost.
import { beforeEach, describe, expect, it } from "vitest";
import { emptyDraft, emptyLaterAnswers } from "../draft/draft";
import { hasEnteredAnything } from "../draft/progress";
import { exampleDraft } from "../draft/test-helpers";
import { appStorage, createAppStorage, DATA_KEY } from "./appStorage";
import { IMPORT_MESSAGES, parseBackup } from "./backup";
import type { ResultSummary } from "./schema";

const lastResult: ResultSummary = {
  calculatedOn: "2026-11-30",
  status: "due",
  zakatPaisas: 10_500_001,
  priceDate: "2026-11-30",
  zakatDate: { year: 1448, month: 6, day: 20 },
  inputFingerprint: "abcd1234",
};

const OLD_NONE = { silver: true, "business-stock": true };

/** The fields that version 4 added. */
const V4_FIELDS = ["dateCalendar", "gregorianDate", "owned"] as const;

/** A draft in exactly the version 1 shape. */
function oldDraft(from = exampleDraft()) {
  const old: Record<string, unknown> = { ...from, none: OLD_NONE };
  for (const key of Object.keys(emptyLaterAnswers())) delete old[key];
  for (const key of V4_FIELDS) delete old[key];
  return old;
}

/** The tiles the example draft has data for. */
const OWNED = { cash: true, bank: true, gold: true } as const;

/** What the upgrade should give: the same answers, the new steps unanswered, and the tiles with data ticked. */
const upgraded = () => ({ ...exampleDraft(), none: OLD_NONE, owned: OWNED });

const saved = () => window.localStorage.getItem(DATA_KEY)!;

beforeEach(() => {
  window.localStorage.clear();
  appStorage.reload();
});

describe("saved data from version 1", () => {
  const raw = () => JSON.stringify({ version: 1, draft: oldDraft(), lastResult });

  it("keeps every answer and the last result, and leaves the new steps unanswered", () => {
    window.localStorage.setItem(DATA_KEY, raw());
    const storage = createAppStorage();

    expect(storage.status()).toBe("ok");
    expect(storage.get()).toEqual({ draft: upgraded(), lastResult });
  });

  it("is not rewritten until something changes, and is then saved as version 4", () => {
    const before = raw();
    window.localStorage.setItem(DATA_KEY, before);
    const storage = createAppStorage();
    storage.get();
    expect(saved()).toBe(before);

    storage.update({ draft: { ...storage.get().draft!, bankDeduction: "500" } });
    expect(JSON.parse(saved())).toMatchObject({ version: 4, draft: { bankDeduction: "500" } });
    expect(createAppStorage().get().lastResult).toEqual(lastResult);
  });

  it("works when only a result was saved", () => {
    window.localStorage.setItem(DATA_KEY, JSON.stringify({ version: 1, draft: null, lastResult }));
    expect(createAppStorage().get()).toEqual({ draft: null, lastResult });
  });

  it("does not make an untouched old draft look started", () => {
    const old = { ...oldDraft(emptyDraft()), none: {} };
    window.localStorage.setItem(
      DATA_KEY,
      JSON.stringify({ version: 1, draft: old, lastResult: null }),
    );
    expect(hasEnteredAnything(createAppStorage().get().draft)).toBe(false);
  });

  it.each([
    ["a damaged old draft", () => ({ ...oldDraft(), cash: 5 })],
    ["new fields under the old version", () => exampleDraft()],
    ["an id the app could give out again", () => ({ ...oldDraft(), nextId: 1 })],
  ])("leaves %s untouched", (_, draft) => {
    const bad = JSON.stringify({ version: 1, draft: draft(), lastResult: null });
    window.localStorage.setItem(DATA_KEY, bad);
    const storage = createAppStorage();
    expect(storage.status()).toBe("unreadable");
    storage.update({ draft: emptyDraft() });
    expect(saved()).toBe(bad);
  });
});

describe("a backup file from version 1", () => {
  const file = (draft: unknown) =>
    JSON.stringify({
      format: "zakat-backup",
      version: 1,
      appVersion: "0.1.0",
      exportedAt: "2026-11-30T10:20:30.000Z",
      draft,
      lastResult,
    });

  it("can still be imported", () => {
    const result = parseBackup(file(oldDraft()));
    expect(result.ok && result.backup).toMatchObject({ version: 4, lastResult });
    expect(result.ok && result.backup.draft).toEqual(upgraded());
  });

  it("is refused when damaged", () => {
    expect(parseBackup(file({ ...oldDraft(), extra: 1 }))).toEqual({
      ok: false,
      message: IMPORT_MESSAGES.wrongShape,
    });
  });
});

/** A draft in exactly the version 2 shape: instalment debts without a frequency. */
function draftV2(from = exampleDraft()) {
  const old: Record<string, unknown> = {
    ...from,
    loans: [
      { id: 5, name: "House", outstanding: "50,00,000", instalment: "1,00,000", count: "12" },
    ],
    nextId: 9,
  };
  delete old.balancesBeforeDeduction;
  for (const key of V4_FIELDS) delete old[key];
  return old;
}

describe("saved data from version 2", () => {
  const raw = () => JSON.stringify({ version: 2, draft: draftV2(), lastResult });

  it("keeps every answer, gives instalment debts no frequency and leaves the bank question open", () => {
    window.localStorage.setItem(DATA_KEY, raw());
    const storage = createAppStorage();

    expect(storage.status()).toBe("ok");
    expect(storage.get().lastResult).toEqual(lastResult);
    expect(storage.get().draft).toEqual({
      ...exampleDraft(),
      // The instalment debt is data, so its tile is ticked too.
      owned: { ...OWNED, debts: true },
      loans: [
        {
          id: 5,
          name: "House",
          outstanding: "50,00,000",
          instalment: "1,00,000",
          frequency: null,
          count: "12",
        },
      ],
      nextId: 9,
    });
  });

  it("is not rewritten until something changes", () => {
    const before = raw();
    window.localStorage.setItem(DATA_KEY, before);
    createAppStorage().get();
    expect(saved()).toBe(before);
  });

  it("goes through both upgrades from version 1", () => {
    window.localStorage.setItem(
      DATA_KEY,
      JSON.stringify({ version: 1, draft: oldDraft(), lastResult }),
    );
    expect(createAppStorage().get().draft).toEqual(upgraded());
  });

  it.each([
    ["a damaged draft", () => ({ ...draftV2(), cash: 5 })],
    ["a frequency under the old version", () => exampleDraft()],
  ])("leaves %s untouched", (_, draft) => {
    const bad = JSON.stringify({ version: 2, draft: draft(), lastResult: null });
    window.localStorage.setItem(DATA_KEY, bad);
    const storage = createAppStorage();
    expect(storage.status()).toBe("unreadable");
    storage.update({ draft: emptyDraft() });
    expect(saved()).toBe(bad);
  });

  it("can still import a version 2 backup file", () => {
    const file = JSON.stringify({
      format: "zakat-backup",
      version: 2,
      appVersion: "0.1.0",
      exportedAt: "2026-11-30T10:20:30.000Z",
      draft: draftV2(),
      lastResult,
    });
    const result = parseBackup(file);
    expect(result.ok && result.backup.version).toBe(4);
    expect(result.ok && result.backup.draft?.loans[0].frequency).toBeNull();
  });
});

/** A draft in exactly the version 3 shape: nothing about the calendar or the tiles. */
function draftV3(from = exampleDraft()) {
  const old: Record<string, unknown> = { ...from };
  for (const key of V4_FIELDS) delete old[key];
  return old;
}

describe("saved data from version 3", () => {
  const raw = (draft: unknown = draftV3()) =>
    JSON.stringify({ version: 3, draft, lastResult });

  it("ticks the tiles that already have data, and keeps every answer", () => {
    window.localStorage.setItem(DATA_KEY, raw());
    const storage = createAppStorage();

    expect(storage.status()).toBe("ok");
    expect(storage.get().lastResult).toEqual(lastResult);
    expect(storage.get().draft).toEqual({
      ...exampleDraft(),
      dateCalendar: "hijri",
      gregorianDate: { day: "", month: "", year: "" },
      owned: { cash: true, bank: true, gold: true },
    });
  });

  it("ticks money owed, shares and the other steps when they have data", () => {
    const draft = {
      ...draftV3(),
      none: { silver: true, "business-stock": true },
      moneyOwed: [{ id: 3, name: "Brother", amount: "20,000", expectation: "strong" }],
      shares: [{ id: 4, name: "", value: "5,000", purpose: "trade", zakatablePart: "" }],
      deferredMahr: "1,00,000",
      bankDeduction: "500",
      nextId: 5,
    };
    window.localStorage.setItem(DATA_KEY, raw(draft));
    expect(createAppStorage().get().draft?.owned).toEqual({
      cash: true,
      bank: true,
      gold: true,
      "money-owed": true,
      shares: true,
      debts: true,
      "bank-deduction": true,
    });
  });

  it("does not tick a step that was skipped or never answered", () => {
    const draft = {
      ...draftV3(),
      cash: "",
      bankAccounts: [],
      goldItems: [],
      none: { cash: true, bank: true },
    };
    window.localStorage.setItem(DATA_KEY, raw(draft));
    // Nothing has data, so the person is asked on the new screen.
    expect(createAppStorage().get().draft?.owned).toBeNull();
  });

  it("leaves a draft with no data asking the person what they own", () => {
    window.localStorage.setItem(DATA_KEY, raw(draftV3(emptyDraft())));
    const draft = createAppStorage().get().draft!;
    expect(draft.owned).toBeNull();
    expect(hasEnteredAnything(draft)).toBe(false);
  });

  it("is not rewritten until something changes, and is then saved as version 4", () => {
    const before = raw();
    window.localStorage.setItem(DATA_KEY, before);
    const storage = createAppStorage();
    storage.get();
    expect(saved()).toBe(before);

    storage.update({ draft: { ...storage.get().draft!, cash: "70,000" } });
    expect(JSON.parse(saved())).toMatchObject({
      version: 4,
      draft: { cash: "70,000", dateCalendar: "hijri", owned: { cash: true } },
    });
  });

  it("goes through every upgrade from version 1", () => {
    window.localStorage.setItem(
      DATA_KEY,
      JSON.stringify({ version: 1, draft: oldDraft(), lastResult }),
    );
    expect(createAppStorage().get().draft).toEqual(upgraded());
  });

  it.each([
    ["a damaged draft", () => ({ ...draftV3(), cash: 5 })],
    ["new fields under the old version", () => exampleDraft()],
  ])("leaves %s untouched", (_, draft) => {
    const bad = raw(draft());
    window.localStorage.setItem(DATA_KEY, bad);
    const storage = createAppStorage();
    expect(storage.status()).toBe("unreadable");
    storage.update({ draft: emptyDraft() });
    expect(saved()).toBe(bad);
  });

  it("can still import a version 3 backup file", () => {
    const file = JSON.stringify({
      format: "zakat-backup",
      version: 3,
      appVersion: "0.1.0",
      exportedAt: "2026-11-30T10:20:30.000Z",
      draft: draftV3(),
      lastResult,
    });
    const result = parseBackup(file);
    expect(result.ok && result.backup.version).toBe(4);
    expect(result.ok && result.backup.draft?.owned).toEqual({ cash: true, bank: true, gold: true });
  });
});
