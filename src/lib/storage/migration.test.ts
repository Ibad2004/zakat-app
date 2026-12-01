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

/** A draft in exactly the version 1 shape. */
function oldDraft(from = exampleDraft()) {
  const old: Record<string, unknown> = { ...from, none: OLD_NONE };
  for (const key of Object.keys(emptyLaterAnswers())) delete old[key];
  return old;
}

/** What the upgrade should give: the same answers, and the new steps unanswered. */
const upgraded = () => ({ ...exampleDraft(), none: OLD_NONE });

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

  it("is not rewritten until something changes, and is then saved as version 3", () => {
    const before = raw();
    window.localStorage.setItem(DATA_KEY, before);
    const storage = createAppStorage();
    storage.get();
    expect(saved()).toBe(before);

    storage.update({ draft: { ...storage.get().draft!, bankDeduction: "500" } });
    expect(JSON.parse(saved())).toMatchObject({ version: 3, draft: { bankDeduction: "500" } });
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
    expect(result.ok && result.backup).toMatchObject({ version: 3, lastResult });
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
    expect(result.ok && result.backup.version).toBe(3);
    expect(result.ok && result.backup.draft?.loans[0].frequency).toBeNull();
  });
});
