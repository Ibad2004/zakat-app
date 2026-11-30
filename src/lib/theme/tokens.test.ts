// @vitest-environment node
// Reads the colour tables in the design spec, checks that globals.css uses the
// same values, and checks the contrast of the pairs the spec describes.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";

type Tokens = Record<string, string>;

const spec = readFileSync("docs/zakat-design-spec.md", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");
const section = spec.split("## 1. Colour tokens")[1].split("\n## 2.")[0];
const [lightPart, darkPart] = section.split("### Dark mode");

const tableRows = (text: string) =>
  text
    .split("\n")
    .filter((line) => line.startsWith("|"))
    .slice(2)
    .map((line) => line.split("|").slice(1, -1));

const tokenNames = (cell: string) => [...cell.matchAll(/`(--[a-z-]+)`/g)].map((m) => m[1]);
const colours = (cell: string) =>
  [...cell.matchAll(/`(#[0-9A-Fa-f]{6})`/g)].map((m) => m[1].toLowerCase());

function specLight(): Tokens {
  const tokens: Tokens = {};
  for (const [nameCell, valueCell] of tableRows(lightPart)) {
    const values = colours(valueCell);
    tokenNames(nameCell).forEach((name, i) => (tokens[name] = values[i]));
  }
  // "Result panel background" is listed as a use of --kashi.
  tokens["--result-bg"] = tokens["--kashi"];
  return tokens;
}

function specDark(): Tokens {
  const tokens: Tokens = {};
  for (const [nameCell, valueCell, noteCell] of tableRows(darkPart)) {
    if (nameCell.includes("Result panel background")) {
      tokens["--result-bg"] = colours(valueCell)[0];
      [tokens["--on-kashi"], tokens["--on-kashi-muted"]] = colours(noteCell);
      continue;
    }
    const values = colours(valueCell);
    tokenNames(nameCell).forEach((name, i) => (tokens[name] = values[i]));
    // The primary button row also gives the button text colour.
    if (nameCell.includes("primary button")) tokens["--on-firoza"] = values[1];
  }
  return tokens;
}

function cssBlock(selector: string): Tokens {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`No block for ${selector}`);
  const body = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries(
    [...body.matchAll(/(--[a-z-]+):\s*(#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]),
  );
}

const cssLight = cssBlock(":root");
const cssDarkChanges = cssBlock(':root[data-theme="dark"]');
const themes = { light: cssLight, dark: { ...cssLight, ...cssDarkChanges } };

describe("tokens in globals.css", () => {
  it("has every light colour in the spec", () => {
    expect(Object.keys(specLight()).length).toBe(19);
    expect(cssLight).toMatchObject(specLight());
  });

  it("has every dark colour in the spec", () => {
    expect(Object.keys(specDark()).length).toBe(18);
    expect(cssDarkChanges).toMatchObject(specDark());
  });

  it("adds no colour that the spec does not have", () => {
    const allowed = new Set([
      ...Object.values(specLight()),
      ...Object.values(specDark()),
      // The spec's white, used for the light primary button text.
      "#ffffff",
    ]);
    for (const value of [...Object.values(cssLight), ...Object.values(cssDarkChanges)]) {
      expect(allowed).toContain(value);
    }
  });

  it("uses the same dark values with and without JavaScript", () => {
    expect(cssBlock(":root:not([data-theme])")).toEqual(cssDarkChanges);
  });

  it("writes colours only in globals.css", () => {
    const files = readdirSync("src/components").filter((file) => /\.(css|tsx)$/.test(file));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const source = readFileSync(`src/components/${file}`, "utf8");
      expect(source, file).not.toMatch(/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i);
    }
  });
});

const TEXT = 4.5;
const LARGE_OR_UI = 3;

const PAGE = ["--ground", "--surface"];
const on = (foreground: string, backgrounds: string[], minimum: number) =>
  backgrounds.map((background) => ({ foreground, background, minimum }));

const PAIRS = [
  ...on("--ink", [...PAGE, "--selected-bg"], TEXT),
  ...on("--muted", PAGE, TEXT),
  // Headings and links.
  ...on("--kashi", PAGE, TEXT),
  // Link hover.
  ...on("--kashi-dark", PAGE, TEXT),
  ...on("--gold", PAGE, TEXT),
  ...on("--note-ink", ["--note-bg"], TEXT),
  ...on("--on-kashi", ["--result-bg"], TEXT),
  ...on("--on-kashi-muted", ["--result-bg"], TEXT),
  // Primary button text.
  ...on("--on-firoza", ["--firoza"], TEXT),
  // Primary buttons, progress and the brand mark against the page.
  ...on("--firoza", PAGE, LARGE_OR_UI),
  // The focus ring.
  ...on("--kashi", ["--selected-bg"], LARGE_OR_UI),
  // Input and toggle borders.
  ...on("--input-line", PAGE, LARGE_OR_UI),
];

/**
 * Pairs that fail with the colours in the spec. The colours are left as the
 * spec gives them. This list fails the test if it stops matching, either way.
 */
const KNOWN_FAILURES = [
  "light: --input-line on --ground",
  "light: --input-line on --surface",
  "dark: --input-line on --ground",
  "dark: --input-line on --surface",
];

describe("contrast", () => {
  it("measures black on white as 21 to 1", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
    // A commonly quoted boundary grey.
    expect(contrastRatio("#767676", "#ffffff")).toBeCloseTo(4.54, 2);
  });

  const results = Object.entries(themes).flatMap(([theme, tokens]) =>
    PAIRS.map(({ foreground, background, minimum }) => ({
      name: `${theme}: ${foreground} on ${background}`,
      ratio: contrastRatio(tokens[foreground], tokens[background]),
      minimum,
    })),
  );

  it.each(results.filter((r) => !KNOWN_FAILURES.includes(r.name)))(
    "$name reaches $minimum to 1",
    ({ ratio, minimum }) => {
      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  it("fails only for the known pairs", () => {
    const failed = results.filter((r) => r.ratio < r.minimum);
    for (const f of failed) console.info(`Below ${f.minimum}:1  ${f.name}  ${f.ratio.toFixed(2)}`);
    expect(failed.map((f) => f.name)).toEqual(KNOWN_FAILURES);
  });
});
