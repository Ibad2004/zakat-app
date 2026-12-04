// Every date is typed with DateField. The browser's own date picker cannot
// follow the app's colours or its Hijri calendar, so none may come back.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "..");
const THIS_FILE = relative(SRC, __filename);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(tsx?|jsx?)$/.test(name) ? [path] : [];
  });
}

/** type="date", type: "date", and the other browser pickers for dates and times. */
const PICKER = /type\s*[=:]\s*\{?\s*["'`](date|datetime-local|month|week|time)["'`]/;

describe("date inputs", () => {
  const files = sourceFiles(SRC).filter((path) => relative(SRC, path) !== THIS_FILE);

  it("looks at the app's source", () => {
    expect(files.some((path) => path.endsWith("DateField.tsx"))).toBe(true);
  });

  it("finds no browser date picker anywhere in the app", () => {
    const found = files.filter((path) => PICKER.test(readFileSync(path, "utf8")));
    expect(found.map((path) => relative(SRC, path))).toEqual([]);
  });

  it("would catch one", () => {
    for (const text of ['<input type="date" />', "type: 'date'", "type={`date`}", 'type = "datetime-local"']) {
      expect(PICKER.test(text)).toBe(true);
    }
    expect(PICKER.test('type="text"')).toBe(false);
  });
});
