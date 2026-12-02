import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { exampleDraft } from "../draft/test-helpers";
import { createDraftStore, deviceStorage } from "../draft/store";
import { toEngineInput } from "../draft/toEngineInput";
import { THEME_STORAGE_KEY } from "../theme/theme";
import { appStorage, createAppStorage, DATA_KEY, deleteAllData } from "./appStorage";
import { inputFingerprint, localDate, rememberResult, summarise } from "./result";
import { resultSchema, type ResultSummary } from "./schema";
import { calculateZakat } from "../zakat/calculate";

beforeEach(() => {
  window.localStorage.clear();
  appStorage.reload();
});

afterEach(() => {
  vi.restoreAllMocks();
});

export const SUMMARY: ResultSummary = {
  calculatedOn: "2026-11-30",
  status: "due",
  zakatPaisas: 10_500_001,
  priceDate: "2026-11-30",
  zakatDate: { year: 1448, month: 6, day: 20 },
  inputFingerprint: "abcd1234",
};

const saved = () => window.localStorage.getItem(DATA_KEY);

const failWrites = (name: string) =>
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("no room", name);
  });

describe("saving and reading back", () => {
  it("keeps the draft and last result after a reload, under one key", () => {
    createAppStorage().update({ draft: exampleDraft() });
    createAppStorage().update({ lastResult: SUMMARY });

    const reloaded = createAppStorage();
    expect(reloaded.status()).toBe("ok");
    expect(reloaded.get()).toEqual({ draft: exampleDraft(), lastResult: SUMMARY });
    expect(Object.keys(window.localStorage)).toEqual([DATA_KEY]);
    expect(JSON.parse(saved()!).version).toBe(5);
  });

  it("saves on every change made through the draft store", () => {
    const store = createDraftStore(deviceStorage);
    store.update((draft) => ({ ...draft, cash: "5" }));
    expect(JSON.parse(saved()!).draft.cash).toBe("5");
    store.update((draft) => ({ ...draft, cash: "50" }));
    expect(JSON.parse(saved()!).draft.cash).toBe("50");
  });

  it("returns the same object until something changes", () => {
    const storage = createAppStorage();
    expect(storage.get()).toBe(storage.get());
  });

  it("keeps the price date, and reused prices stay typed by the user", () => {
    createAppStorage().update({ draft: exampleDraft() });
    const draft = createAppStorage().get().draft!;
    expect(draft.prices.date).toBe("2026-11-30");

    const result = toEngineInput(draft);
    expect(result.ok && result.input.rates).toMatchObject({
      source: "user",
      date: "2026-11-30",
    });
  });
});

describe("data that cannot be trusted", () => {
  const badValues: [string, string][] = [
    ["broken JSON", "{not json"],
    ["a number", "5"],
    ["null", "null"],
    ["the wrong shape", JSON.stringify({ version: 1, draft: { cash: 5 }, lastResult: null })],
    ["an extra field", JSON.stringify({ version: 1, draft: null, lastResult: null, extra: 1 })],
    [
      "an amount that does not fit its status",
      JSON.stringify({
        version: 1,
        draft: null,
        lastResult: { ...SUMMARY, status: "year-restarted" },
      }),
    ],
  ];

  it.each(badValues)("leaves %s untouched, starts fresh and saves nothing over it", (_, raw) => {
    window.localStorage.setItem(DATA_KEY, raw);
    const storage = createAppStorage();

    expect(storage.status()).toBe("unreadable");
    expect(storage.get()).toEqual({ draft: null, lastResult: null });

    storage.update({ draft: exampleDraft() });
    expect(storage.get().draft).toEqual(exampleDraft());
    expect(storage.status()).toBe("unreadable");
    expect(saved()).toBe(raw);
  });

  it("does the same with another version of the format", () => {
    const raw = JSON.stringify({ version: 6, draft: null, lastResult: null });
    window.localStorage.setItem(DATA_KEY, raw);
    const storage = createAppStorage();

    expect(storage.status()).toBe("other-version");
    storage.update({ draft: exampleDraft() });
    expect(saved()).toBe(raw);
  });

  it("saves again once the person discards it", () => {
    window.localStorage.setItem(DATA_KEY, "broken");
    const storage = createAppStorage();
    storage.update({ draft: exampleDraft() });
    storage.discardUnreadable();

    expect(storage.status()).toBe("ok");
    expect(JSON.parse(saved()!).draft).toEqual(exampleDraft());
  });

  it("does not discard good data", () => {
    const storage = createAppStorage();
    storage.update({ draft: exampleDraft() });
    storage.discardUnreadable();
    expect(saved()).not.toBeNull();
  });
});

describe("storage that fails", () => {
  it("says storage is full, keeps working in memory and recovers", () => {
    const storage = createAppStorage();
    const failing = failWrites("QuotaExceededError");

    expect(() => storage.update({ draft: exampleDraft() })).not.toThrow();
    expect(storage.status()).toBe("full");
    expect(storage.get().draft).toEqual(exampleDraft());

    failing.mockRestore();
    storage.update({ lastResult: SUMMARY });
    expect(storage.status()).toBe("ok");
    expect(JSON.parse(saved()!).draft).toEqual(exampleDraft());
  });

  it("says saving is unavailable when writing is refused", () => {
    failWrites("SecurityError");
    const storage = createAppStorage();
    storage.update({ draft: exampleDraft() });
    expect(storage.status()).toBe("unavailable");
  });

  it("works in memory when even reading is refused", () => {
    const refuse = () => {
      throw new DOMException("blocked", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(refuse);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(refuse);

    const storage = createAppStorage();
    expect(storage.status()).toBe("unavailable");
    storage.update({ draft: exampleDraft() });
    expect(storage.get().draft).toEqual(exampleDraft());
  });
});

describe("another tab", () => {
  it("reads the new data before it can save over it", () => {
    const here = createAppStorage();
    const stop = here.subscribe(() => {});
    here.update({ draft: exampleDraft() });

    createAppStorage().update({ draft: exampleDraft({ cash: "999" }) });
    window.dispatchEvent(new StorageEvent("storage", { key: DATA_KEY }));

    expect(here.get().draft?.cash).toBe("999");
    stop();
  });
});

describe("deleteAllData", () => {
  it("removes every key the app wrote, and nothing else", () => {
    appStorage.update({ draft: exampleDraft(), lastResult: SUMMARY });
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    window.localStorage.setItem("someone-else", "keep");

    expect(deleteAllData()).toBe(true);
    expect(Object.keys(window.localStorage)).toEqual(["someone-else"]);
    expect(appStorage.get()).toEqual({ draft: null, lastResult: null });
  });

  it("also removes data that could not be read", () => {
    window.localStorage.setItem(DATA_KEY, "broken");
    appStorage.reload();
    deleteAllData();
    expect(saved()).toBeNull();
    expect(appStorage.status()).toBe("ok");
  });

  it("says so when the browser refuses", () => {
    appStorage.update({ draft: exampleDraft() });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    expect(deleteAllData()).toBe(false);
    expect(appStorage.get().draft).not.toBeNull();
  });
});

describe("the last result", () => {
  const converted = toEngineInput(exampleDraft());
  if (!converted.ok) throw new Error("The example must convert");
  const calculated = calculateZakat(converted.input);
  if (!calculated.ok) throw new Error("The example must calculate");

  it("keeps date, status, amount and price date", () => {
    expect(summarise(converted.input, calculated.report, "2026-11-30")).toEqual({
      ...SUMMARY,
      inputFingerprint: inputFingerprint(converted.input),
    });
  });

  it("keeps the first date when the same result is opened again", () => {
    rememberResult(SUMMARY);
    rememberResult({ ...SUMMARY, calculatedOn: "2026-12-05" });
    expect(appStorage.get().lastResult?.calculatedOn).toBe("2026-11-30");

    rememberResult({ ...SUMMARY, calculatedOn: "2026-12-05", inputFingerprint: "other" });
    expect(appStorage.get().lastResult?.calculatedOn).toBe("2026-12-05");
  });

  it("changes its fingerprint when the input changes", () => {
    const changed = { ...converted.input, cashPaisas: converted.input.cashPaisas + 1 };
    expect(inputFingerprint(changed)).not.toBe(inputFingerprint(converted.input));
  });

  it.each([
    ["due", 1, true],
    ["due", 0, false],
    ["due", null, false],
    ["not-due", 0, true],
    ["not-due", null, false],
    ["undetermined", null, true],
    ["undetermined", 0, false],
    ["year-restarted", null, true],
    ["year-restarted", 5, false],
  ] as const)("%s with %s is believed: %s", (status, zakatPaisas, believed) => {
    expect(resultSchema.safeParse({ ...SUMMARY, status, zakatPaisas }).success).toBe(believed);
  });

  it("uses the device's own date", () => {
    expect(localDate(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});
