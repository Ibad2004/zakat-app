// The gentle motion: the stars on Home drift and twinkle, the sample amount and
// the result amount count up once, and the sample bar grows once. When the
// device asks for less motion, none of it runs and the final state shows at once.
import { readFileSync } from "node:fs";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { draftStore } from "@/lib/draft/store";
import { confirmPrices, exampleDraft } from "@/lib/draft/test-helpers";
import { toEngineInput } from "@/lib/draft/toEngineInput";
import { reloadPrefs } from "@/lib/prefs/prefs";
import { appStorage } from "@/lib/storage/appStorage";
import { mockSystemTheme } from "@/lib/theme/test-helpers";
import { calculateZakat } from "@/lib/zakat/calculate";
import { CalculateScreen } from "./CalculateScreen";
import { ResultReport } from "./ResultReport";

vi.mock("next/navigation", async () => (await import("./test-router")).navigationMock);
vi.mock("next/link", async () => (await import("./test-router")).linkMock);

/** Makes the device ask for less motion, or not. */
function reduceMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query.includes("reduce"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

beforeEach(() => {
  mockSystemTheme(false);
  window.localStorage.clear();
  appStorage.reload();
  reloadPrefs();
  draftStore.reset();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete (Element.prototype as Partial<Element>).scrollIntoView;
});

const draft = () => confirmPrices(exampleDraft({ owned: { cash: true, bank: true, gold: true } }));

function renderResult() {
  const converted = toEngineInput(draft());
  if (!converted.ok) throw new Error("The example must convert");
  const result = calculateZakat(converted.input);
  if (!result.ok) throw new Error("The example must calculate");
  render(<ResultReport report={result.report} draft={draft()} />);
  return result.report;
}

const stars = () => document.querySelector("[data-motion]")!;
const sampleFigure = () => document.querySelector("[class*=sampleFigure] [data-rolling]")!;
const sampleBar = () => document.querySelector("svg[class*=sampleBar]")!;
const resultFigure = () => document.querySelector("[class*=figure] [data-rolling]")!;

describe("with motion allowed", () => {
  beforeEach(() => reduceMotion(false));

  it("lets the stars on Home drift and twinkle, and the skyline stay still", () => {
    render(<Home />);
    expect(stars().getAttribute("data-motion")).toBe("on");
    expect(stars().className).toMatch(/moving/);
    expect(document.querySelectorAll("[class*=twinkling]").length).toBeGreaterThan(0);
    const decor = readFileSync("src/components/decor.module.css", "utf8");
    expect(decor).not.toMatch(/\.skyline[^{]*\{[^}]*animation/);
  });

  it("counts the sample amount up from zero and grows the sample bar", () => {
    render(<Home />);
    expect(sampleFigure().getAttribute("data-rolling")).toBe("true");
    // The text itself is always the final amount, for screen readers.
    expect(sampleFigure().textContent).toBe("Rs 1,27,232");
    expect(sampleBar().getAttribute("class")).toMatch(/grow/);
  });

  it("counts the result amount up from zero", () => {
    renderResult();
    expect(resultFigure().getAttribute("data-rolling")).toBe("true");
  });

  it("puts every animation behind the device's motion setting", () => {
    for (const file of ["decor.module.css", "home.module.css"]) {
      const css = readFileSync(`src/components/${file}`, "utf8").replace(/@keyframes[^{]*\{(?:[^{}]*\{[^}]*\})*\s*\}/g, "");
      const gated = css.split("@media (prefers-reduced-motion: no-preference)");
      // Before the first motion block there is no animation at all.
      expect(gated[0], file).not.toMatch(/animation:/);
      expect(gated.length, file).toBeGreaterThan(1);
    }
    expect(readFileSync("src/components/result.module.css", "utf8")).not.toMatch(/animation:/);
  });
});

describe("with reduced motion", () => {
  beforeEach(() => reduceMotion(true));

  it("keeps the stars still: no drifting or twinkling classes", () => {
    render(<Home />);
    expect(stars().getAttribute("data-motion")).toBe("off");
    expect(stars().className).not.toMatch(/moving/);
    expect(document.querySelectorAll("[class*=twinkling]")).toHaveLength(0);
  });

  it("shows the sample amount and the full bar at once", () => {
    render(<Home />);
    expect(sampleFigure().getAttribute("data-rolling")).toBe("false");
    expect(sampleFigure().hasAttribute("data-roll")).toBe(false);
    expect(sampleFigure().textContent).toBe("Rs 1,27,232");
    expect(sampleBar().getAttribute("class")).not.toMatch(/grow/);
  });

  it("shows the final result amount at once", () => {
    renderResult();
    expect(resultFigure().getAttribute("data-rolling")).toBe("false");
    expect(resultFigure().hasAttribute("data-roll")).toBe(false);
    expect(screen.getByText(/^Rs [\d,]+$/, { selector: "[class*=figure] [data-rolling]" })).toBe(resultFigure());
  });
});

describe("the Calculate page", () => {
  it("has no moving stars", () => {
    reduceMotion(false);
    draftStore.update(() => draft());
    render(<CalculateScreen />);
    expect(document.querySelector("[data-motion=on]")).toBeNull();
    expect(document.querySelectorAll("[class*=twinkling], [class*=moving]")).toHaveLength(0);
  });
});
