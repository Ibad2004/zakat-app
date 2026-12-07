// Data saved by version 1 must come through the upgrade with nothing lost.
import { beforeEach, describe, expect, it } from "vitest";
import { emptyDraft, emptyLaterAnswers } from "../draft/draft";
import { setTile } from "../draft/flow";
import { hasEnteredAnything } from "../draft/progress";
import { pricesConfirmed } from "../draft/validate";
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
/** The fields that version 5 added, besides the origin of each price. */
const V5_FIELDS = ["lastStep", "lastChanged"] as const;

/** The fields that version 6 added: the date choice and the other dates. */
const V6_FIELDS = ["dateChoice", "firstOwnedDate", "firstOwnedGregorian", "newStartGregorian"] as const;

/** The fields that version 8 added: answers kept aside, and "More situations". */
const V8_FIELDS = ["parked", "moreShown"] as const;

/** Takes a draft back to the shape before version 8. */
function withoutV8(draft: object): Record<string, unknown> {
  const old: Record<string, unknown> = { ...draft };
  for (const key of V8_FIELDS) delete old[key];
  return old;
}

/** Takes a draft back to the shape before version 6. */
function withoutV6(draft: object): Record<string, unknown> {
  const old: Record<string, unknown> = withoutV8(draft);
  for (const key of V6_FIELDS) delete old[key];
  return old;
}

/** Takes a draft back to the shape before version 5. */
function withoutV5(draft: Record<string, unknown>): Record<string, unknown> {
  const old = withoutV6(draft);
  for (const key of V5_FIELDS) delete old[key];
  const { origins: _origins, ...prices } = old.prices as Record<string, unknown>;
  void _origins;
  return { ...old, prices };
}

/** A draft in exactly the version 1 shape. */
function oldDraft(from = exampleDraft()) {
  const old: Record<string, unknown> = { ...from, none: OLD_NONE };
  for (const key of Object.keys(emptyLaterAnswers())) delete old[key];
  for (const key of V4_FIELDS) delete old[key];
  return withoutV5(old);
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

  it("is not rewritten until something changes, and is then saved as version 8", () => {
    const before = raw();
    window.localStorage.setItem(DATA_KEY, before);
    const storage = createAppStorage();
    storage.get();
    expect(saved()).toBe(before);

    storage.update({ draft: { ...storage.get().draft!, bankDeduction: "500" } });
    expect(JSON.parse(saved())).toMatchObject({ version: 8, draft: { bankDeduction: "500" } });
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
    expect(result.ok && result.backup).toMatchObject({ version: 8, lastResult });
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
  return withoutV5(old);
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
    expect(result.ok && result.backup.version).toBe(8);
    expect(result.ok && result.backup.draft?.loans[0].frequency).toBeNull();
  });
});

/** A draft in exactly the version 3 shape: nothing about the calendar or the tiles. */
function draftV3(from = exampleDraft()) {
  const old: Record<string, unknown> = { ...from };
  for (const key of V4_FIELDS) delete old[key];
  return withoutV5(old);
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

  it("is not rewritten until something changes, and is then saved as version 8", () => {
    const before = raw();
    window.localStorage.setItem(DATA_KEY, before);
    const storage = createAppStorage();
    storage.get();
    expect(saved()).toBe(before);

    storage.update({ draft: { ...storage.get().draft!, cash: "70,000" } });
    expect(JSON.parse(saved())).toMatchObject({
      version: 8,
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
    expect(result.ok && result.backup.version).toBe(8);
    expect(result.ok && result.backup.draft?.owned).toEqual({ cash: true, bank: true, gold: true });
  });
});

/** A draft in exactly the version 4 shape: no origin for the prices, no last page, no last change. */
function draftV4(from = exampleDraft()) {
  return withoutV5({ ...from });
}

describe("saved data from version 4", () => {
  const raw = (draft: unknown = draftV4(), result: unknown = lastResult) =>
    JSON.stringify({ version: 4, draft, lastResult: result });

  it("keeps every answer and every typed price, and gives each price the source user", () => {
    window.localStorage.setItem(DATA_KEY, raw());
    const storage = createAppStorage();

    expect(storage.status()).toBe("ok");
    expect(storage.get().lastResult).toEqual(lastResult);
    const draft = storage.get().draft!;
    // From version 7 the tiles with data are ticked.
    expect(draft).toEqual({ ...exampleDraft(), owned: OWNED });
    expect(draft.prices.gold[22]).toBe("4,00,000");
    expect(draft.prices.silver).toBe("4,500");
    expect(draft.prices.unit).toBe("per-tola");
    for (const origin of [...Object.values(draft.prices.origins.gold), draft.prices.origins.silver]) {
      expect(origin).toEqual({ source: "user", kind: "user", fetchedAt: null });
    }
  });

  it("keeps the confirmation of the typed prices", () => {
    window.localStorage.setItem(DATA_KEY, raw());
    const draft = createAppStorage().get().draft!;
    expect(draft.prices.confirmed).not.toBeNull();
    expect(pricesConfirmed(draft)).toBe(true);
  });

  it("knows no last page and no last change time yet", () => {
    window.localStorage.setItem(DATA_KEY, raw());
    const draft = createAppStorage().get().draft!;
    expect(draft.lastStep).toBeNull();
    expect(draft.lastChanged).toBeNull();
  });

  it("is not rewritten until something changes, and is then saved as version 8", () => {
    const before = raw();
    window.localStorage.setItem(DATA_KEY, before);
    const storage = createAppStorage();
    storage.get();
    expect(saved()).toBe(before);

    storage.update({ draft: { ...storage.get().draft!, cash: "70,000" } });
    const written = JSON.parse(saved());
    expect(written.version).toBe(8);
    expect(written.draft.prices.origins.silver).toEqual({ source: "user", kind: "user", fetchedAt: null });
    expect(createAppStorage().get().draft?.cash).toBe("70,000");
  });

  it("works when only a result was saved", () => {
    window.localStorage.setItem(DATA_KEY, JSON.stringify({ version: 4, draft: null, lastResult }));
    expect(createAppStorage().get()).toEqual({ draft: null, lastResult });
  });

  it("goes through every upgrade from version 1, 2 and 3", () => {
    for (const [version, draft] of [
      [1, oldDraft()],
      [2, draftV2()],
      [3, draftV3()],
    ] as const) {
      window.localStorage.setItem(DATA_KEY, JSON.stringify({ version, draft, lastResult }));
      const upgradedDraft = createAppStorage().get().draft!;
      expect(upgradedDraft.lastStep).toBeNull();
      expect(upgradedDraft.prices.origins.gold[22].source).toBe("user");
    }
  });

  it.each([
    ["a damaged draft", () => ({ ...draftV4(), cash: 5 })],
    ["new fields under the old version", () => exampleDraft()],
    ["a last page under the old version", () => ({ ...draftV4(), lastStep: "gold" })],
  ])("leaves %s untouched", (_, draft) => {
    const bad = raw(draft(), null);
    window.localStorage.setItem(DATA_KEY, bad);
    const storage = createAppStorage();
    expect(storage.status()).toBe("unreadable");
    storage.update({ draft: emptyDraft() });
    expect(saved()).toBe(bad);
  });

  it("can still import a version 4 backup file", () => {
    const file = JSON.stringify({
      format: "zakat-backup",
      version: 4,
      appVersion: "0.1.0",
      exportedAt: "2026-11-30T10:20:30.000Z",
      draft: draftV4(),
      lastResult,
    });
    const result = parseBackup(file);
    expect(result.ok && result.backup.version).toBe(8);
    expect(result.ok && result.backup.draft?.prices.gold[22]).toBe("4,00,000");
    expect(result.ok && result.backup.draft?.prices.origins.silver.source).toBe("user");
  });
});

describe("saved data from version 5", () => {
  it("keeps an automatic price with its source, kind and fetch time", () => {
    const draft = exampleDraft();
    draft.prices.origins.gold[22] = {
      source: "hamariweb.com (Sarafa Association rate)",
      kind: "pakistan-market",
      fetchedAt: "2026-11-30T09:00:00.000Z",
    };
    draft.lastStep = "gold";
    draft.lastChanged = "2026-11-30T09:05:00.000Z";
    window.localStorage.setItem(
      DATA_KEY,
      JSON.stringify({ version: 5, draft: withoutV6(draft), lastResult }),
    );
    const storage = createAppStorage();
    expect(storage.status()).toBe("ok");
    // From version 7 the tiles with data are ticked.
    expect(storage.get().draft).toEqual({ ...draft, owned: OWNED });
  });

  it.each([
    ["an unknown kind", { source: "x", kind: "guess", fetchedAt: null }],
    ["a time that is not a time", { source: "x", kind: "pakistan-market", fetchedAt: "yesterday" }],
    ["an extra field", { source: "x", kind: "user", fetchedAt: null, key: "no" }],
  ])("refuses %s in a price origin", (_, origin) => {
    const draft = exampleDraft();
    (draft.prices.origins.gold as Record<number, unknown>)[22] = origin;
    window.localStorage.setItem(
      DATA_KEY,
      JSON.stringify({ version: 5, draft: withoutV6(draft), lastResult: null }),
    );
    expect(createAppStorage().status()).toBe("unreadable");
  });
});

describe("saved data from version 5, before the date choice", () => {
  const raw = (draft: unknown = withoutV6(exampleDraft())) =>
    JSON.stringify({ version: 5, draft, lastResult });

  it("keeps every answer, and says the person knows their zakat date", () => {
    window.localStorage.setItem(DATA_KEY, raw());
    const storage = createAppStorage();
    expect(storage.status()).toBe("ok");
    const draft = storage.get().draft!;
    // From version 7 the tiles with data are ticked.
    expect(draft).toEqual({ ...exampleDraft(), owned: OWNED });
    expect(draft.dateChoice).toBe("know");
    expect(draft.zakatDate).toEqual({ day: "20", month: "6", year: "1448", adjustment: 0 });
    expect(draft.firstOwnedDate).toEqual({ day: "", month: "", year: "" });
  });

  it("is not rewritten until something changes, and is then saved as version 8", () => {
    const before = raw();
    window.localStorage.setItem(DATA_KEY, before);
    const storage = createAppStorage();
    storage.get();
    expect(saved()).toBe(before);

    storage.update({ draft: { ...storage.get().draft!, cash: "70,000" } });
    expect(JSON.parse(saved())).toMatchObject({
      version: 8,
      draft: { cash: "70,000", dateChoice: "know" },
    });
  });

  it("can still import a version 5 backup file", () => {
    const file = JSON.stringify({
      format: "zakat-backup",
      version: 5,
      appVersion: "0.1.0",
      exportedAt: "2026-11-30T10:20:30.000Z",
      draft: withoutV6(exampleDraft()),
      lastResult,
    });
    const result = parseBackup(file);
    expect(result.ok && result.backup.version).toBe(8);
    expect(result.ok && result.backup.draft?.dateChoice).toBe("know");
  });

  it("leaves the new fields under the old version untouched", () => {
    const bad = raw(exampleDraft());
    window.localStorage.setItem(DATA_KEY, bad);
    const storage = createAppStorage();
    expect(storage.status()).toBe("unreadable");
    storage.update({ draft: emptyDraft() });
    expect(saved()).toBe(bad);
  });
});

describe("saved data from version 6", () => {
  it("keeps the first-owned choice and its date", () => {
    const draft = exampleDraft({
      dateChoice: "first-owned",
      firstOwnedDate: { day: "10", month: "3", year: "1446" },
      firstOwnedGregorian: { day: "13", month: "9", year: "2024" },
    });
    window.localStorage.setItem(
      DATA_KEY,
      JSON.stringify({ version: 6, draft: withoutV8(draft), lastResult }),
    );
    const storage = createAppStorage();
    expect(storage.status()).toBe("ok");
    // From version 7 the tiles with data are ticked.
    expect(storage.get().draft).toEqual({ ...draft, owned: OWNED });
  });

  it("refuses a choice it does not know", () => {
    const draft = { ...withoutV8(exampleDraft()), dateChoice: "guess" };
    window.localStorage.setItem(DATA_KEY, JSON.stringify({ version: 6, draft, lastResult }));
    expect(createAppStorage().status()).toBe("unreadable");
  });
});

describe("saved data from version 6, before the Calculate page", () => {
  const load = (draft: object) => {
    window.localStorage.setItem(
      DATA_KEY,
      JSON.stringify({ version: 6, draft: withoutV8(draft), lastResult }),
    );
    return createAppStorage();
  };

  it("ticks the tiles that have entries when none were ticked, so the page shows those forms", () => {
    const storage = load(exampleDraft());
    expect(storage.status()).toBe("ok");
    expect(storage.get().draft).toEqual({ ...exampleDraft(), owned: OWNED });
  });

  it("keeps the ticks the person chose, and keeps aside the entries of a tile not ticked", () => {
    const draft = exampleDraft({ owned: { cash: true, gold: true, plots: true } });
    const upgradedDraft = load(draft).get().draft!;
    // Bank is not ticked, so its balance is kept aside, out of the calculation.
    expect(upgradedDraft).toEqual({
      ...draft,
      bankAccounts: [],
      parked: { bank: { bankAccounts: draft.bankAccounts } },
    });
    // Nothing is lost: ticking Bank brings the balance back.
    expect(setTile(upgradedDraft, "bank", true).bankAccounts).toEqual(draft.bankAccounts);
  });

  it("leaves a draft with no entries asking what the person owns", () => {
    expect(load(emptyDraft()).get().draft!.owned).toBeNull();
  });

  it("forgets Review as the last page, and keeps any other", () => {
    expect(load({ ...exampleDraft(), lastStep: "review" }).get().draft!.lastStep).toBeNull();
    expect(load({ ...exampleDraft(), lastStep: "gold" }).get().draft!.lastStep).toBe("gold");
  });

  it("is saved as version 8 once something changes", () => {
    const storage = load(exampleDraft());
    storage.update({ draft: { ...storage.get().draft!, cash: "70,000" } });
    expect(JSON.parse(saved())).toMatchObject({
      version: 8,
      draft: { cash: "70,000", owned: OWNED },
    });
  });

  it("can still import a version 6 backup file", () => {
    const file = JSON.stringify({
      format: "zakat-backup",
      version: 6,
      appVersion: "0.1.0",
      exportedAt: "2026-11-30T10:20:30.000Z",
      draft: { ...withoutV8(exampleDraft()), lastStep: "review" },
      lastResult,
    });
    const result = parseBackup(file);
    expect(result.ok && result.backup.version).toBe(8);
    expect(result.ok && result.backup.draft).toEqual({ ...exampleDraft(), owned: OWNED });
  });

  it("refuses Review as the last page in version 7 data", () => {
    window.localStorage.setItem(
      DATA_KEY,
      JSON.stringify({
        version: 7,
        draft: { ...withoutV8(exampleDraft()), lastStep: "review" },
        lastResult,
      }),
    );
    expect(createAppStorage().status()).toBe("unreadable");
  });
});

describe("saved data from version 7, before answers were kept aside", () => {
  const load = (draft: object) => {
    window.localStorage.setItem(
      DATA_KEY,
      JSON.stringify({ version: 7, draft: withoutV8(draft), lastResult }),
    );
    return createAppStorage();
  };

  it("keeps every answer, with More situations not opened", () => {
    const draft = exampleDraft({ owned: OWNED });
    const storage = load(draft);
    expect(storage.status()).toBe("ok");
    expect(storage.get().draft).toEqual({ ...draft, parked: {}, moreShown: false });
    expect(storage.get().lastResult).toEqual(lastResult);
  });

  it("keeps aside the entries of a tile that is not ticked, so they are not counted, and brings them back on a tick", () => {
    // Version 7 could keep a balance under a tile that was later unticked.
    const draft = exampleDraft({ owned: { cash: true, gold: true } });
    const upgradedDraft = load(draft).get().draft!;
    expect(upgradedDraft).toEqual({
      ...draft,
      bankAccounts: [],
      parked: { bank: { bankAccounts: draft.bankAccounts } },
      moreShown: false,
    });
    expect(setTile(upgradedDraft, "bank", true)).toEqual({
      ...draft,
      owned: { cash: true, gold: true, bank: true },
      parked: {},
      moreShown: false,
    });
  });

  it("is saved as version 8 once something changes", () => {
    const storage = load(exampleDraft({ owned: { cash: true } }));
    storage.update({ draft: { ...storage.get().draft!, cash: "70,000" } });
    expect(JSON.parse(saved())).toMatchObject({
      version: 8,
      draft: { cash: "70,000", parked: {}, moreShown: false },
    });
  });

  it("can still import a version 7 backup file", () => {
    const file = JSON.stringify({
      format: "zakat-backup",
      version: 7,
      appVersion: "0.1.0",
      exportedAt: "2026-11-30T10:20:30.000Z",
      draft: withoutV8(exampleDraft({ owned: OWNED })),
      lastResult,
    });
    const result = parseBackup(file);
    expect(result.ok && result.backup.version).toBe(8);
    expect(result.ok && result.backup.draft).toEqual(exampleDraft({ owned: OWNED }));
  });

  it("refuses version 8 data without the new fields", () => {
    window.localStorage.setItem(
      DATA_KEY,
      JSON.stringify({ version: 8, draft: withoutV8(exampleDraft()), lastResult }),
    );
    expect(createAppStorage().status()).toBe("unreadable");
  });
});
