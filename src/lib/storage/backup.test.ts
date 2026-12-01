// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { exampleDraft } from "../draft/test-helpers";
import {
  backupFileName,
  buildBackup,
  IMPORT_MESSAGES,
  MAX_BACKUP_BYTES,
  parseBackup,
  readBackupFile,
} from "./backup";
import type { AppData, ResultSummary } from "./schema";

const result: ResultSummary = {
  calculatedOn: "2026-11-30",
  status: "due",
  zakatPaisas: 10_500_001,
  priceDate: "2026-11-30",
  zakatDate: { year: 1448, month: 6, day: 20 },
  inputFingerprint: "abcd1234",
};
const data: AppData = { draft: exampleDraft(), lastResult: result };
const text = buildBackup(data, new Date("2026-11-30T10:20:30.000Z"));
const parsed = () => JSON.parse(text);

const refused = (value: unknown) =>
  parseBackup(typeof value === "string" ? value : JSON.stringify(value));

describe("the backup file", () => {
  it("holds the draft with its prices, the last result, the app version and the date", () => {
    const version = JSON.parse(readFileSync("package.json", "utf8")).version;
    expect(parsed()).toEqual({
      format: "zakat-backup",
      version: 3,
      appVersion: version,
      exportedAt: "2026-11-30T10:20:30.000Z",
      draft: exampleDraft(),
      lastResult: result,
    });
    expect(parsed().draft.prices).toMatchObject({ date: "2026-11-30", silver: "4,500" });
    expect(backupFileName("2026-11-30")).toBe("zakat-backup-2026-11-30.json");
  });

  it("gives back the same data when imported", () => {
    const imported = parseBackup(text);
    expect(imported.ok && { draft: imported.backup.draft, lastResult: imported.backup.lastResult })
      .toEqual(data);
  });

  it("reads a chosen file", async () => {
    const file = { size: text.length, text: () => Promise.resolve(text) };
    expect((await readBackupFile(file)).ok).toBe(true);
  });
});

describe("files that are refused", () => {
  it("does not read a file over the size limit", async () => {
    const read = vi.fn(() => Promise.resolve(text));
    const outcome = await readBackupFile({ size: MAX_BACKUP_BYTES + 1, text: read });
    expect(outcome).toEqual({ ok: false, message: IMPORT_MESSAGES.tooBig });
    expect(read).not.toHaveBeenCalled();
  });

  it("copes with a file that cannot be read", async () => {
    const file = { size: 1, text: () => Promise.reject(new Error("gone")) };
    expect(await readBackupFile(file)).toEqual({
      ok: false,
      message: IMPORT_MESSAGES.unreadable,
    });
  });

  it.each(["", "{oops", text.slice(0, -5), "alert(1)", "(() => 1)()"])(
    "refuses malformed JSON: %j",
    (value) => {
      expect(refused(value)).toEqual({ ok: false, message: IMPORT_MESSAGES.notJson });
    },
  );

  it.each<[string, () => unknown]>([
    ["a list", () => []],
    ["an empty object", () => ({})],
    ["another app's file", () => ({ ...parsed(), format: "something-else" })],
    ["a missing draft", () => ({ ...parsed(), draft: undefined })],
    ["a number where text belongs", () => ({ ...parsed(), draft: { ...exampleDraft(), cash: 5 } })],
    ["an unknown field", () => ({ ...parsed(), script: "alert(1)" })],
    ["a very long text", () => ({ ...parsed(), draft: exampleDraft({ cash: "1".repeat(1001) }) })],
    [
      "two items with one id",
      () => ({
        ...parsed(),
        draft: exampleDraft({
          bankAccounts: [
            { id: 1, name: "", balance: "1" },
            { id: 1, name: "", balance: "2" },
          ],
        }),
      }),
    ],
    ["an id the app could give out again", () => ({ ...parsed(), draft: exampleDraft({ nextId: 1 }) })],
    ["a false result", () => ({ ...parsed(), lastResult: { ...result, zakatPaisas: null } })],
  ])("refuses %s", (_, make) => {
    expect(refused(make())).toEqual({ ok: false, message: IMPORT_MESSAGES.wrongShape });
  });

  it("refuses a __proto__ field and changes nothing shared", () => {
    const sneaky = text.replace('"format"', '"__proto__": { "polluted": true }, "format"');
    expect(refused(sneaky).ok).toBe(false);
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
  });

  it("says when the version is different", () => {
    expect(refused({ ...parsed(), version: 4 })).toEqual({
      ok: false,
      message: IMPORT_MESSAGES.otherVersion,
    });
  });
});

describe("the storage code", () => {
  const files = readdirSync("src/lib/storage").filter((f) => !f.endsWith(".test.ts"));

  it.each(files)("%s runs nothing from data and uses no network", (file) => {
    const source = readFileSync(`src/lib/storage/${file}`, "utf8");
    expect(source).not.toMatch(/\beval\s*\(|new Function|\bfetch\s*\(|XMLHttpRequest|sendBeacon/);
  });
});
