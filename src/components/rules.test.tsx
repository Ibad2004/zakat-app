// The Rules & Sources page must be the rules document, and nothing else. These
// tests compare its text, links and anchors with docs/zakat-rules.md itself, so
// they fail if the two drift apart.
import { readFileSync } from "node:fs";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ruleHref, SECTION_ANCHORS } from "./RuleLink";
import { cz50Sentence, readRulesDocument } from "./rules-document";
import { RulesPage } from "./RulesDocument";
import { parseMarkdown, ruleAnchor, slug } from "./rules-markdown";
import { REVIEW_NOTE } from "./review-note";

afterEach(cleanup);

const doc = readRulesDocument();

/** The document's words, worked out in a different way from the page's reader. */
function plain(markdown: string): string {
  return markdown
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => {
      if (/^\|[\s:|-]+\|?$/.test(line)) return "";
      const heading = /^#{1,3} (.*)$/.exec(line);
      const body = heading
        ? heading[1]
        : line.replace(/^> ?/, "").replace(/^- (\[[ x]\] )?/, "").replace(/^\d+\. /, "");
      return body
        .replace(/\|/g, " ")
        .replace(/\*\*/g, "")
        .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, "$1");
    })
    .join("")
    .replace(/\s+/g, "");
}

const show = (source = doc) =>
  render(<RulesPage source={source} cz50={cz50Sentence(source)} />);
const text = (container: HTMLElement) =>
  container.querySelector("[data-rules-text]")!.textContent!.replace(/\s+/g, "");

describe("the page and the document", () => {
  it("has the document's words, in order, and nothing added", () => {
    const { container } = show();
    expect(text(container)).toBe(plain(doc));
  });

  it("fails when a word of the document changes", () => {
    const { container } = show();
    expect(text(container)).not.toBe(plain(doc.replace("Hanafi", "Another")));
    expect(text(container)).not.toBe(plain(`${doc}\nAn extra line.`));
  });

  it("fails when the page is built from different text", () => {
    const { container } = show(`${doc}\n\nA sentence that is not in the document.`);
    expect(text(container)).not.toBe(plain(doc));
  });

  it("has every link of the document, with the same address, opening in a new tab", () => {
    const { container } = show();
    const expected = [...doc.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)].map((m) => ({
      text: m[1],
      href: m[2],
    }));
    const links = [...container.querySelectorAll("[data-rules-text] a")].map((a) => ({
      text: a.textContent,
      href: a.getAttribute("href"),
    }));
    expect(links).toEqual(expected);
    expect(expected.length).toBeGreaterThan(40);
    for (const a of container.querySelectorAll("[data-rules-text] a")) {
      expect(a.getAttribute("target")).toBe("_blank");
      expect(a.getAttribute("rel")).toBe("noreferrer");
    }
  });

  it("lists every source link once, and only those", () => {
    show();
    const list = screen.getByRole("heading", { name: "All source links" }).closest("section")!;
    const listed = within(list).getAllByRole("link").map((a) => a.getAttribute("href"));
    const inDocument = [...doc.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)].map((m) => m[1]);
    expect(listed).toEqual([...new Set(inDocument)]);
  });

  it("has every table, with its rows", () => {
    const { container } = show();
    const rows = doc.split("\n").filter((line) => line.startsWith("|") && !/^\|[\s:|-]+\|?\s*$/.test(line));
    expect(container.querySelectorAll("[data-rules-text] tr")).toHaveLength(rows.length);
    expect(container.querySelectorAll("[data-rules-text] table")).toHaveLength(
      parseMarkdown(doc).filter((block) => block.type === "table").length,
    );
  });

  it("drops a link that is not http or https instead of making it a link", () => {
    const { container } = show("## 1. A\n\nSee [bad](javascript:alert(1)) and [good](https://example.org).");
    expect([...container.querySelectorAll("[data-rules-text] a")].map((a) => a.getAttribute("href"))).toEqual([
      "https://example.org",
    ]);
  });
});

describe("anchors and the contents", () => {
  it("gives each of the nine sections and the sources section the document's anchor", () => {
    const { container } = show();
    const ids = [...container.querySelectorAll("[data-rules-text] h2")].map((h) => h.id);
    expect(ids.slice(0, 9)).toEqual(Object.values(SECTION_ANCHORS));
    expect(ids).toHaveLength(10);
    expect(ids[9]).toBe("10-sources");
  });

  it("matches the document's headings", () => {
    const headings = [...doc.matchAll(/^## (.+?)\r?$/gm)].map((m) => slug(m[1]));
    expect(headings.slice(0, 9)).toEqual(Object.values(SECTION_ANCHORS));
  });

  it("has a contents list where every link reaches a heading", () => {
    const { container } = show();
    const nav = screen.getByRole("navigation");
    const links = within(nav).getAllByRole("link");
    expect(links).toHaveLength(11);
    for (const link of links) {
      const id = link.getAttribute("href")!.slice(1);
      expect(container.querySelector(`[id="${id}"]`)).not.toBeNull();
    }
  });

  it("gives each numbered rule an anchor", () => {
    const { container } = show();
    const rules = [...doc.matchAll(/^\*\*Rule (\d+\.\d+)\b/gm)].map((m) => m[1]);
    expect(rules).toEqual([
      "1.1", "1.2", "1.3", "1.4", "2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7",
      "5.1", "5.2", "5.3", "5.4", "5.5",
    ]);
    for (const id of rules) {
      expect(container.querySelector(`[id="${ruleAnchor(id)}"]`)?.textContent).toMatch(
        new RegExp(`^Rule ${id.replace(".", "\\.")}\\b`),
      );
    }
  });

  it("is reached by every rule number the engine can name", () => {
    const { container } = show();
    const types = readFileSync("src/lib/zakat/types.ts", "utf8");
    const union = /export type RuleId =([\s\S]*?);/.exec(types)![1];
    const ids = [...union.matchAll(/"(\d(?:\.\d)?)"/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(20);
    for (const id of ids) {
      const href = ruleHref(id as never);
      expect(href.startsWith("/rules#")).toBe(true);
      expect(container.querySelector(`[id="${href.slice("/rules#".length)}"]`), id).not.toBeNull();
    }
  });
});

describe("what the page says about itself", () => {
  it("says the rules await scholar review, and claims no approval", () => {
    const { container } = show();
    expect(screen.getByRole("note").textContent).toBe(REVIEW_NOTE);
    expect(container.textContent).not.toMatch(/approved by|signed off by|endorsed by/i);
    expect(text(container)).toContain("Reviewedby:____");
  });

  it("shows the document's sentence about CZ-50, with a link to its section", () => {
    show();
    const sentence = cz50Sentence(doc)!;
    expect(sentence).toBe(
      "People can stop the deduction by submitting the CZ-50 declaration before 1st Ramadan.",
    );
    expect(doc).toContain(sentence);
    const box = screen.getByRole("complementary", { name: "CZ-50 declaration" });
    expect(box.textContent).toContain(sentence);
    expect(
      within(box).getByRole("link", { name: /Read section 6/ }).getAttribute("href"),
    ).toBe(`#${SECTION_ANCHORS["6"]}`);
  });

  it("keeps the government figure apart from the Shariah nisab, as the document does", () => {
    const { container } = show();
    expect(container.textContent).toContain("The government figure is not the Shariah nisab.");
    expect(container.textContent).toContain("The government figure for 2026 was Rs 503,529.");
  });

  it("shows both views where scholars differ", () => {
    const { container } = show();
    expect(container.textContent).toContain("Some Hanafi muftis allow subtracting only the next single instalment");
    expect(container.textContent).toContain("Imam Abu Hanifa takes the value on the day zakat becomes due");
    expect(container.textContent).toContain("Fatawa Uthmani (vol. 2, p. 50) calls the payment-day view the more apparent one");
  });

  it("lists the open points", () => {
    const { container } = show();
    expect(container.textContent).toContain("Open points for the scholar");
    const heading = container.querySelector(`[id="${SECTION_ANCHORS["9"]}"]`)!;
    expect(heading.nextElementSibling?.nextElementSibling?.tagName).toBe("UL");
    expect(heading.nextElementSibling?.nextElementSibling?.querySelectorAll("li")).toHaveLength(9);
  });
});
