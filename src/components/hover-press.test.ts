// Everything that can be clicked reacts on hover and when pressed, shows a
// pointer, and is still marked as clickable without hover (a border, a fill or
// an underline). Hover colours stay readable in both themes.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/lib/theme/contrast";

const css = (file: string) => readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const component = (name: string) => css(`src/components/${name}`);
const globals = css("src/app/globals.css");

/** The body of the first rule whose selector is exactly this one. */
function rule(sheet: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`(?:^|[}\\s,])${escaped}\\s*(?:,[^{]*)?\\{([^}]*)\\}`, "m").exec(sheet);
  expect(match, selector).not.toBeNull();
  return match![1];
}

describe("hover and press", () => {
  it.each([
    ["Button.module.css", ".button", ".button:hover:not(:disabled)", ".button:active:not(:disabled)"],
    ["tiles.module.css", ".tile", ".tile:hover", ".tile:active"],
    ["fold.module.css", ".header", ".header:hover", ".header:active"],
    ["AppShell.module.css", ".iconLink", ".iconLink:hover", ".iconLink:active"],
    ["home.module.css", ".gold", ".gold:hover", ".gold:active"],
  ])("%s: %s has a pointer, a hover state and a pressed state", (file, base, hover, active) => {
    const sheet = component(file);
    expect(rule(sheet, base)).toMatch(/cursor:\s*pointer/);
    expect(rule(sheet, hover)).toMatch(/transform|background|border-color|box-shadow/);
    expect(rule(sheet, active)).toMatch(/transform/);
  });

  it("lifts buttons a little on hover and presses them down", () => {
    const sheet = component("Button.module.css");
    expect(rule(sheet, ".button:hover:not(:disabled)")).toMatch(/translateY\(-1px\)/);
    expect(rule(sheet, ".button:active:not(:disabled)")).toMatch(/translateY\(1px\)/);
  });

  it("presses the round arrow of a part header in", () => {
    const sheet = component("fold.module.css");
    expect(rule(sheet, ".header:hover .arrow")).toMatch(/transform/);
    expect(rule(sheet, ".header:active .arrow")).toMatch(/scale\(0\.94\)/);
    expect(rule(sheet, '.fold[data-open="true"] .header:active .arrow')).toMatch(/rotate\(180deg\)/);
  });

  it("gives every link a thicker line on hover and a thicker one still when pressed", () => {
    expect(rule(globals, "a:hover")).toMatch(/text-decoration-thickness:\s*2px/);
    expect(rule(globals, "a:active")).toMatch(/text-decoration-thickness:\s*3px/);
    // Links are never shown without their underline, so hover is not the only sign.
    expect(globals).not.toMatch(/(?:^|[}\s,])a\s*\{[^}]*text-decoration:\s*none/m);
    const result = component("result.module.css");
    expect(rule(result, ".rule")).not.toMatch(/text-decoration:\s*none/);
    expect(result).toMatch(/\.panel a:hover,\s*\.bank a:hover \{\s*text-decoration-thickness: 2px;/);
  });

  it("keeps hover and press quick: no transition over 200ms", () => {
    for (const file of ["Button.module.css", "tiles.module.css", "fold.module.css", "AppShell.module.css", "home.module.css"]) {
      for (const [, ms] of component(file).matchAll(/transition:[^;]*?(\d+)ms/g)) {
        expect(Number(ms), file).toBeLessThanOrEqual(200);
      }
    }
  });
});

describe("hover colours", () => {
  function tokens(selector: string): Record<string, string> {
    const start = globals.indexOf(`${selector} {`);
    const body = globals.slice(start, globals.indexOf("}", start));
    return Object.fromEntries(
      [...body.matchAll(/(--[a-z-]+):\s*(#[0-9a-f]{6});/gi)].map(([, name, value]) => [name, value]),
    );
  }
  const light = tokens(":root");
  const dark = { ...light, ...tokens(':root[data-theme="dark"]') };

  it.each([
    ["light", light],
    ["dark", dark],
  ])("reach 4.5 to 1 in the %s theme", (_theme, theme) => {
    for (const bg of ["--ground", "--surface"]) {
      expect(contrastRatio(theme["--accent-hover"], theme[bg]), `--accent-hover on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
    // A hovered part header or top bar button: the usual text on the light fill.
    for (const ink of ["--ink", "--accent"]) {
      expect(contrastRatio(theme[ink], theme["--selected-bg"]), `${ink} on --selected-bg`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
