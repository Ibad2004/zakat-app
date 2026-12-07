// The looks fixed on the Calculate page: readable text on the deep green live
// panel in both themes, the empty state not drawn as an error, the app font on
// every control, and the date part without empty gaps.
import { readFileSync } from "node:fs";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyDraft } from "@/lib/draft/draft";
import { draftStore } from "@/lib/draft/store";
import { exampleDraft } from "@/lib/draft/test-helpers";
import { appStorage } from "@/lib/storage/appStorage";
import { contrastRatio } from "@/lib/theme/contrast";
import { CalculateScreen } from "./CalculateScreen";
import { openPart } from "./test-folds";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

beforeEach(() => {
  window.localStorage.clear();
  appStorage.reload();
  draftStore.reset();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  delete (Element.prototype as Partial<Element>).scrollIntoView;
});

const globals = readFileSync("src/app/globals.css", "utf8");
const live = readFileSync("src/components/live.module.css", "utf8");

/** The colour tokens of one block of globals.css, such as ":root". */
function tokens(selector: string): Record<string, string> {
  const start = globals.indexOf(`${selector} {`);
  const body = globals.slice(start, globals.indexOf("}", start));
  return Object.fromEntries(
    [...body.matchAll(/(--[a-z-]+):\s*(#[0-9a-f]{6});/gi)].map(([, name, value]) => [name, value]),
  );
}

const light = tokens(":root");
const dark = { ...light, ...tokens(':root[data-theme="dark"]') };

describe("text on the live panel", () => {
  // The panel's text colours, except the Calculate button (gold, with its own
  // text colour) and the line under the panel (on the page).
  const panelColours = () => {
    const outside = new Set([".calculate", ".under", ".calculate:hover"]);
    const colours = new Set<string>();
    const rules = live.replace(/\/\*[\s\S]*?\*\//g, "");
    for (const [, selector, body] of rules.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      if ([...outside].some((name) => selector.trim().startsWith(name))) continue;
      for (const [, token] of body.matchAll(/(?:^|[\s;])color:\s*var\((--[a-z-]+)\)/g)) colours.add(token);
    }
    return [...colours];
  };

  it("uses only the panel's light text colours and gold", () => {
    expect(panelColours().sort()).toEqual(["--gold", "--on-panel", "--on-panel-muted"]);
  });

  it.each([
    ["light", light],
    ["dark", dark],
  ])("reaches 4.5 to 1 on the deep green in the %s theme", (_theme, theme) => {
    for (const token of panelColours()) {
      expect(contrastRatio(theme[token], theme["--panel-bg"]), token).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("gives the price source lines and their credit links the panel's text, with no box", () => {
    const sources = /\.sources p \{([^}]*)\}/.exec(live)![1];
    expect(sources).toContain("color: var(--on-panel-muted)");
    expect(sources).toContain("background: none");
    expect(live).toMatch(/\.panel \.sources a \{\s*color: var\(--on-panel\);/);
  });

  it("keeps a real error readable: red text on its own light red, at 4.5 to 1 or more", () => {
    const tiles = readFileSync("src/components/tiles.module.css", "utf8");
    expect(tiles).toMatch(/\.barError p \{\s*color: var\(--error-text\);/);
    for (const theme of [light, dark]) {
      expect(contrastRatio(theme["--error-text"], theme["--error-bg"])).toBeGreaterThanOrEqual(4.5);
    }
    // The figure rules no longer reach into the error box by position.
    expect(live).not.toMatch(/\.soFar p:nth-child/);
  });

  it("shows no error style and a dash for the amount before the zakat date is given", () => {
    draftStore.update(() => emptyDraft());
    render(<CalculateScreen />);
    const soFar = screen.getByRole("region", { name: "Zakat so far" });
    expect(soFar.textContent).toContain("Not enough information yet");
    expect(soFar.textContent).toContain("Enter your zakat date first.");
    expect(soFar.textContent).toContain("–");
    expect([soFar, ...soFar.querySelectorAll("*")].some((element) => /error/i.test(element.className.toString()))).toBe(
      false,
    );
  });
});

describe("the app font", () => {
  it("is set on the page root and taken by every button, input and select", () => {
    expect(globals).toMatch(/html \{\s*font-family: var\(--font-latin\);/);
    expect(globals).toMatch(/button,\s*input,\s*select,\s*textarea,\s*optgroup \{\s*font: inherit;/);
    expect(globals).toMatch(/--font-latin: var\(--font-plex\), system-ui, sans-serif;/);
    // No style sheet names another font.
    for (const file of ["form.module.css", "fold.module.css", "tiles.module.css", "live.module.css"]) {
      expect(readFileSync(`src/components/${file}`, "utf8"), file).not.toMatch(/font-family/);
    }
  });
});

describe("the date part", () => {
  it("draws no empty lines before a date is typed", () => {
    draftStore.update(() => emptyDraft());
    render(<CalculateScreen />);
    openPart("setup");
    const status = document.querySelector("[class*=dateLines]")!;
    expect(status.children).toHaveLength(0);
  });

  it("shows the date lines close together once a date is typed", () => {
    draftStore.update(() => exampleDraft());
    render(<CalculateScreen />);
    const status = document.querySelector("[class*=dateLines]")!;
    expect([...status.children].map((line) => line.textContent)).toEqual([
      "Hijri date: 20 Jumada II 1448 AH",
      "Gregorian date: 30 November 2026 (Umm al-Qura calendar)",
    ]);
  });

  it("keeps the two small links together, and an empty status out of the layout", () => {
    draftStore.update(() => emptyDraft());
    render(<CalculateScreen />);
    const links = document.querySelector("[class*=dateLinks]")!;
    expect(links.textContent).toContain("Not matching your local date? Adjust by one day");
    expect(links.textContent).toContain("My wealth fell to zero this year");
    const form = readFileSync("src/components/form.module.css", "utf8");
    expect(form).toMatch(/\.dateLines > p \{\s*margin: 0;/);
    expect(form).toMatch(/\.dateLines:empty,\s*\.statusSlot:empty \{\s*position: absolute;/);
    expect(form).toMatch(/\.dateLinks \{[^}]*gap: 4px;/);
  });
});
