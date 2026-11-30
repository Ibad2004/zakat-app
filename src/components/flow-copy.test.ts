// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HOW_STEPS, RULE_QUOTES, SOURCES, SPEC_COPY, STEP_COPY } from "./flow-copy";

const rules = readFileSync("docs/zakat-rules.md", "utf8");
const spec = readFileSync("docs/zakat-design-spec.md", "utf8");

describe("text on the setup and wizard screens", () => {
  it.each(Object.entries(SPEC_COPY))("%s is the spec's English", (key, english) => {
    expect(spec).toContain(`| ${key} | ${english} |`);
  });

  it.each(Object.values(RULE_QUOTES))("quotes the rules word for word: %s", (quote) => {
    // The doc uses bold in a few places.
    expect(rules.replaceAll("**", "")).toContain(quote);
  });

  it("links only to sources that are in the rules", () => {
    const sources = [...Object.values(SOURCES), ...Object.values(STEP_COPY).flatMap((s) => s.why.sources)];
    for (const source of sources) {
      expect(rules).toContain(`(${source.url})`);
      expect(rules.replaceAll('"', "'")).toContain(source.name.replaceAll('"', "'"));
    }
  });
});

describe("how zakat is calculated", () => {
  it("is section 7 of the rules, word for word", () => {
    const section = rules.split("## 7. The calculation, step by step")[1].split("\n## ")[0];
    const steps = [...section.matchAll(/^\d\. (.+?)\r?$/gm)].map((match) => match[1]);
    expect(HOW_STEPS).toEqual(steps);
  });
});
