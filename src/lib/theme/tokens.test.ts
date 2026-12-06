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

/** One token per row: | `--token` | `#hex` | use |. */
function readTable(text: string): Tokens {
  const tokens: Tokens = {};
  for (const [nameCell, valueCell] of tableRows(text)) {
    const name = /`(--[a-z-]+)`/.exec(nameCell)?.[1];
    const value = /`(#[0-9A-Fa-f]{6})`/.exec(valueCell)?.[1];
    if (!name || !value) throw new Error(`Not a colour row: ${nameCell}`);
    tokens[name] = value.toLowerCase();
  }
  return tokens;
}

const specLight = () => readTable(lightPart);
const specDark = () => readTable(darkPart);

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
    expect(Object.keys(specLight()).length).toBe(35);
    expect(cssLight).toMatchObject(specLight());
  });

  it("has every dark colour in the spec", () => {
    // Dark lists every token, so both themes can be read side by side.
    expect(Object.keys(specDark())).toEqual(Object.keys(specLight()));
    expect(cssDarkChanges).toMatchObject(specDark());
  });

  it("adds no colour that the spec does not have", () => {
    const allowed = new Set([...Object.values(specLight()), ...Object.values(specDark())]);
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

const FIELD = ["--input-bg"];

const PAIRS = [
  // Body text on the page, cards, inputs and the note boxes.
  ...on("--ink", [...PAGE, ...FIELD, "--note-bg"], TEXT),
  ...on("--muted", [...PAGE, ...FIELD], TEXT),
  // Headings and links, and the link hover.
  ...on("--accent", PAGE, TEXT),
  ...on("--accent-hover", PAGE, TEXT),
  // Gold used as text.
  ...on("--gold-text", [...PAGE, "--note-bg"], TEXT),
  ...on("--note-ink", ["--note-bg"], TEXT),
  // The selected tile, option and chip: the text, and the green tick and border.
  ...on("--on-selected", ["--selected-bg"], TEXT),
  ...on("--selected-line", ["--selected-bg", ...PAGE], LARGE_OR_UI),
  // The result panel.
  ...on("--on-panel", ["--panel-bg"], TEXT),
  ...on("--on-panel-muted", ["--panel-bg"], TEXT),
  ...on("--tile", ["--panel-bg"], LARGE_OR_UI),
  ...on("--bar-third", ["--panel-bg"], LARGE_OR_UI),
  // Deep green bands: the Home hero and the page headers.
  ...on("--on-panel", ["--deep"], TEXT),
  ...on("--on-panel-muted", ["--deep"], TEXT),
  ...on("--gold", ["--deep"], LARGE_OR_UI),
  // The gold Start and Calculate buttons: the text, and the button on the page and on deep green.
  ...on("--on-cta", ["--cta"], TEXT),
  // Buttons: the text, and the button against the page.
  ...on("--on-button", ["--button"], TEXT),
  ...on("--button", PAGE, LARGE_OR_UI),
  // Text on a gold bar.
  ...on("--on-bar", ["--bar"], TEXT),
  // The keyboard focus ring, on the page and on a card.
  ...on("--focus", PAGE, LARGE_OR_UI),
  // Input and toggle borders, against the page, a card and the input itself.
  ...on("--input-line", [...PAGE, ...FIELD], LARGE_OR_UI),
  // Card borders are decoration, but must still be seen.
  ...on("--line", ["--ground"], 1.2),
  // Errors: the red text, border and icon, on the page, a card, an input and
  // the error background itself.
  ...on("--error-text", [...PAGE, ...FIELD, "--error-bg"], TEXT),
  ...on("--error-line", [...PAGE, ...FIELD, "--error-bg"], LARGE_OR_UI),
  ...on("--error-icon", [...PAGE, ...FIELD, "--error-bg"], LARGE_OR_UI),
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

  it.each(results)("$name reaches $minimum to 1", ({ ratio, minimum }) => {
    expect(ratio).toBeGreaterThanOrEqual(minimum);
  });
});

describe("sizes and states", () => {
  const components = () =>
    readdirSync("src/components").filter((name) => /\.(css|tsx)$/.test(name));
  const read = (name: string) => readFileSync(`src/components/${name}`, "utf8");

  it("keeps the touch target at 44 px or more and the focus ring at 2 px or more", () => {
    expect(css).toMatch(/--touch-target:\s*44px/);
    const ring = /--focus-width:\s*(\d+)px/.exec(css);
    expect(Number(ring?.[1])).toBeGreaterThanOrEqual(2);
    expect(css).toMatch(/:focus-visible\s*{[^}]*outline:\s*var\(--focus-width\) solid var\(--focus\)/);
  });

  it("turns animation off for people who ask for less motion", () => {
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*transition-duration: 0\.01ms/);
  });

  it("uses only transitions of 200 ms or less", () => {
    for (const file of components().filter((name) => name.endsWith(".css"))) {
      for (const [, time] of read(file).matchAll(/transition[^;]*?\s(\d+)ms/g)) {
        expect(Number(time), file).toBeLessThanOrEqual(200);
      }
    }
  });

  it("gives buttons, tiles, chips and inputs hover and pressed states", () => {
    const form = read("form.module.css");
    const buttons = read("Button.module.css");
    const tiles = read("tiles.module.css");
    for (const source of [form, buttons, tiles]) expect(source).toMatch(/:hover/);
    expect(buttons).toMatch(/\.button:active/);
    expect(form).toMatch(/\.segment:active/);
    expect(tiles).toMatch(/\.tile:active/);
    expect(form).toMatch(/\.input:hover/);
  });

  it("uses the red error colours only for errors", () => {
    for (const file of components().filter((name) => name.endsWith(".css"))) {
      // Each rule: its selector, then its body.
      for (const [, selector, body] of read(file).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        if (!body.includes("var(--error-")) continue;
        expect(selector, `${file}: ${selector.trim()}`).toMatch(/error|invalid/i);
      }
    }
  });

  it("uses only variables that globals.css defines", () => {
    const defined = new Set([...css.matchAll(/(--[a-z-]+):/g)].map((match) => match[1]));
    for (const file of components()) {
      for (const [, name] of read(file).matchAll(/var\((--[a-z-]+)\)/g)) {
        if (name.startsWith("--font-")) continue;
        expect(defined, `${file} ${name}`).toContain(name);
      }
    }
  });
});
