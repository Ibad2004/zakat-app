// Every link to a rule, anywhere in the app, opens that rule on the Rules &
// Sources page, which then moves focus to it. Every outside address in the
// rules document is a well-formed https address. No test here uses the network.
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SETUP_WHY, STEP_COPY } from "./flow-copy";
import { WhyDisclosure } from "./flow-parts";
import { refHref, ruleHref, type RuleRef } from "./RuleLink";
import { cz50Sentence, readRulesDocument } from "./rules-document";
import { RulesPage } from "./RulesDocument";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: ComponentProps<"a">) => (
    <a {...rest} href={href}>
      {children}
    </a>
  ),
}));

afterEach(() => {
  cleanup();
  window.location.hash = "";
});

const doc = readRulesDocument();

/** The ids on the Rules & Sources page, as it is built. */
function pageIds(): string[] {
  const { container, unmount } = render(<RulesPage source={doc} cz50={cz50Sentence(doc)} />);
  const ids = [...container.querySelectorAll("[id]")].map((element) => element.id);
  unmount();
  return ids;
}

/** Every non-test source file in src. */
function sourceFiles(dir = "src"): string[] {
  return readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) return sourceFiles(file);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [file] : [];
  });
}

const ALL_WHYS = [SETUP_WHY, ...Object.values(STEP_COPY).map((step) => step.why)];

describe("rule links", () => {
  const ids = new Set(pageIds());
  const anchorOf = (href: string) => href.slice("/rules#".length);

  it("has no anchor twice on the rules page", () => {
    const all = pageIds();
    expect(all.length).toBe(new Set(all).size);
  });

  it("gives every form's Why? note at least one rule link, each to an anchor that exists", () => {
    for (const why of ALL_WHYS) {
      expect(why.rules.length).toBeGreaterThan(0);
      for (const ref of why.rules) {
        const href = refHref(ref);
        expect(href.startsWith("/rules#"), href).toBe(true);
        expect(ids.has(anchorOf(href)), href).toBe(true);
      }
    }
  });

  it("shows the links in the Why? note itself", () => {
    for (const why of ALL_WHYS) {
      const { container, unmount } = render(<WhyDisclosure why={why} />);
      const hrefs = [...container.querySelectorAll('a[href^="/rules#"]')].map((a) =>
        a.getAttribute("href")!,
      );
      expect(hrefs).toEqual(why.rules.map(refHref));
      unmount();
    }
  });

  it("points every rule number the engine can name at an anchor that exists", () => {
    const types = readFileSync("src/lib/zakat/types.ts", "utf8");
    const union = /export type RuleId =([\s\S]*?);/.exec(types)![1];
    for (const [, id] of union.matchAll(/"(\d(?:\.\d)?)"/g)) {
      expect(ids.has(anchorOf(ruleHref(id as never))), id).toBe(true);
    }
  });

  it("points every rule link written in the source at an anchor that exists", () => {
    let found = 0;
    for (const file of sourceFiles()) {
      const source = readFileSync(file, "utf8");
      // <RuleLink id="4" />
      for (const [, id] of source.matchAll(/<RuleLink\b[^>]*\bid="([^"]+)"/g)) {
        found++;
        expect(ids.has(anchorOf(ruleHref(id as never))), `${file}: ${id}`).toBe(true);
      }
      // "/rules#something" written out in full.
      for (const [, anchor] of source.matchAll(/["'`]\/rules#([a-z0-9-]+)["'`]/g)) {
        found++;
        expect(ids.has(anchor), `${file}: ${anchor}`).toBe(true);
      }
    }
    expect(found).toBeGreaterThan(0);
  });

  it("opens a row or rule that shows its own source links, where the document gives any", () => {
    const { container } = render(<RulesPage source={doc} cz50={cz50Sentence(doc)} />);
    const refs: RuleRef[] = ALL_WHYS.flatMap((why) => why.rules);
    for (const ref of refs.filter((r) => r.row)) {
      const row = container.querySelector(`[id="${anchorOf(refHref(ref))}"]`)!;
      expect(row.tagName, ref.row).toBe("TR");
      expect(row.querySelector('a[href^="https://"]'), ref.row).not.toBeNull();
    }
  });
});

describe("opening the rules page at a rule", () => {
  const show = () => render(<RulesPage source={doc} cz50={cz50Sentence(doc)} />);

  it("moves keyboard focus to the rule", async () => {
    window.location.hash = "#rule-2-4";
    show();
    await waitFor(() => expect(document.activeElement?.id).toBe("rule-2-4"));
    expect(document.activeElement?.getAttribute("tabindex")).toBe("-1");
    expect(document.activeElement?.textContent).toMatch(/^Rule 2\.4\b/);
  });

  it("moves focus to a table row", async () => {
    window.location.hash = "#section-3-cash-at-home";
    show();
    await waitFor(() => expect(document.activeElement?.id).toBe("section-3-cash-at-home"));
    expect(document.activeElement?.tagName).toBe("TR");
  });

  it("moves focus again when the # part changes on the page", async () => {
    show();
    await act(async () => {
      window.location.hash = "#rule-5-2";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(document.activeElement?.id).toBe("rule-5-2");
  });

  it("does nothing for an anchor that is not there", async () => {
    window.location.hash = "#no-such-rule";
    show();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(document.activeElement).toBe(document.body);
  });
});

describe("addresses in the rules document", () => {
  const addresses = [...doc.matchAll(/\]\(([^)]*)\)/g)].map((match) => match[1]);

  it("are all found", () => {
    expect(addresses.length).toBeGreaterThan(40);
  });

  it.each(addresses)("%s is a valid absolute https address", (address) => {
    const url = new URL(address);
    expect(url.protocol).toBe("https:");
    expect(url.hostname).toMatch(/^[a-z0-9.-]+\.[a-z]{2,}$/);
    // Written exactly as a browser would send it: no spaces, no characters that
    // need encoding (such as an Arabic comma), nothing that changes on parsing.
    expect(address).toMatch(/^[\x21-\x7e]+$/);
    expect(url.href).toBe(address);
  });

  it("uses no islamqa.org short links, which only redirect", () => {
    for (const address of addresses) expect(address).not.toMatch(/islamqa\.org\/\?p=/);
  });

  it("has every outside address in a link, never as bare text", () => {
    const bare = doc.replace(/\]\([^)]*\)/g, "](link)");
    expect(bare).not.toMatch(/https?:\/\//);
  });
});
