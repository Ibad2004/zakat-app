// A printed or saved result keeps working links: full https addresses, also
// written out as text, and the outside source links of every rule it names.
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { calculateZakat } from "@/lib/zakat/calculate";
import { exampleDraft } from "@/lib/draft/test-helpers";
import { toEngineInput } from "@/lib/draft/toEngineInput";
import { appStorage } from "@/lib/storage/appStorage";
import { PrintLinksProvider } from "./PrintLinks";
import { ResultReport } from "./ResultReport";
import { readRulesDocument } from "./rules-document";
import { parseMarkdown } from "./rules-markdown";
import { absoluteAddress, rulesInReport, sourcesByRule } from "./rule-sources";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const SITE = "https://zakat.example.org";
const sources = sourcesByRule(parseMarkdown(readRulesDocument()));

beforeEach(() => {
  window.localStorage.clear();
  appStorage.reload();
});
afterEach(cleanup);

function report() {
  const converted = toEngineInput(exampleDraft());
  if (!converted.ok) throw new Error("The example must convert");
  const result = calculateZakat(converted.input);
  if (!result.ok) throw new Error("The example must calculate");
  return result.report;
}

const show = () =>
  render(
    <PrintLinksProvider siteAddress={SITE} sources={sources}>
      <ResultReport report={report()} draft={exampleDraft()} />
    </PrintLinksProvider>,
  );

const ruleLinks = () =>
  screen
    .getAllByRole("link")
    .filter((link) => /^(Rule|Section) \d/.test(link.textContent ?? "") && !link.closest("section[aria-labelledby='printed-sources']"));

describe("the full address of a page of the app", () => {
  it("uses the page's own address when it is https", () => {
    expect(absoluteAddress("/rules#rule-2-4", "https://zakat.app", SITE)).toBe(
      "https://zakat.app/rules#rule-2-4",
    );
  });

  it("uses the app's public address when the page is not https", () => {
    expect(absoluteAddress("/rules#rule-2-4", "http://localhost:3000", SITE)).toBe(
      `${SITE}/rules#rule-2-4`,
    );
  });

  it("keeps the path when no address is known", () => {
    expect(absoluteAddress("/rules", null, "")).toBe("/rules");
  });
});

describe("each rule's sources, from the rules document", () => {
  it("gives a numbered rule its own links", () => {
    expect(sources["2.4"].map((link) => link.text)).toEqual([
      "Darul Uloom Deoband, fatwa 58/59=L/1429",
      "Askimam, citing Fatawa Uthmani, Bada'i al-Sana'i and Radd al-Muhtar",
      "Jamia Binoria",
    ]);
  });

  it("gives a section every link in it, its table included", () => {
    const hrefs = sources["3"].map((link) => link.href);
    expect(hrefs).toContain("https://nzf.org.uk/knowledge/zakat-and-committee-money/");
    expect(hrefs.length).toBe(new Set(hrefs).size);
  });

  it("has only https addresses", () => {
    for (const link of Object.values(sources).flat()) expect(link.href).toMatch(/^https:\/\//);
  });
});

describe("the result, printed", () => {
  it("writes the full address after every rule link, for paper", () => {
    show();
    const links = ruleLinks();
    expect(links.length).toBeGreaterThan(5);
    for (const link of links) {
      const address = link.nextElementSibling!;
      expect(address.className).toMatch(/print-only/);
      expect(address.textContent!.trim()).toBe(`${SITE}${link.getAttribute("href")}`);
    }
  });

  it("opens rule links inside the app on screen", () => {
    show();
    for (const link of ruleLinks()) expect(link.getAttribute("href")).toMatch(/^\/rules#/);
  });

  it("gives rule links the full https address while printing, and puts them back after", () => {
    show();
    act(() => void window.dispatchEvent(new Event("beforeprint")));
    for (const link of ruleLinks()) {
      expect(link.getAttribute("href")).toMatch(new RegExp(`^${SITE}/rules#`));
    }
    act(() => void window.dispatchEvent(new Event("afterprint")));
    for (const link of ruleLinks()) expect(link.getAttribute("href")).toMatch(/^\/rules#/);
  });

  it("lists, for paper, the outside sources of every rule the result names", () => {
    show();
    const list = screen.getByRole("region", { name: "Sources for the rules in this result" });
    expect(list.className).toMatch(/print-only/);
    const names = within(list)
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.querySelector("a")!.textContent);
    expect(names).toEqual(
      rulesInReport(report()).map((id) => (id.includes(".") ? `Rule ${id}` : `Section ${id}`)),
    );
    const outside = within(list)
      .getAllByRole("link")
      .filter((link) => !link.getAttribute("href")!.startsWith(SITE));
    expect(outside.length).toBeGreaterThan(10);
    for (const link of outside) {
      expect(link.getAttribute("href")).toMatch(/^https:\/\//);
      // The address is printed as text after the link.
      expect(link.nextElementSibling?.textContent).toBe(link.getAttribute("href"));
    }
  });
});
