import { readFileSync } from "node:fs";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LANGUAGES } from "@/app/language";
import Home from "@/app/page";
import { AppShell, SCHOLAR_NOTE } from "./AppShell";
import { Button } from "./Button";
import { Card } from "./Card";
import { VisuallyHidden } from "./VisuallyHidden";

afterEach(cleanup);

const renderShell = (language: "en" | "ur" = "en") =>
  render(
    <AppShell language={language}>
      <Home />
    </AppShell>,
  );

const FOCUSABLE =
  'a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])';

describe("AppShell", () => {
  it("has the skip link as the first focusable element", () => {
    renderShell();
    const first = document.body.querySelector(FOCUSABLE);

    expect(first).toBe(screen.getByRole("link", { name: "Skip to content" }));
  });

  it("points the skip link at a main landmark that can take focus", () => {
    renderShell();
    const main = screen.getByRole("main");

    expect(screen.getByRole("link", { name: "Skip to content" }).getAttribute("href")).toBe(
      `#${main.id}`,
    );
    expect(main.getAttribute("tabindex")).toBe("-1");
    expect(screen.getAllByRole("main")).toHaveLength(1);
  });

  it("has a header with the name and the links, and a footer with the scholar note", () => {
    renderShell();
    expect(screen.getByRole("banner").textContent).toBe("ZakatRules and sourcesSettings");
    expect(screen.getByRole("contentinfo").textContent).toBe(SCHOLAR_NOTE);
  });

  it("links to the rules and the settings from the header, after the name", () => {
    renderShell();
    const header = within(screen.getByRole("banner"));
    const links = header.getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(["Zakat", "Rules and sources", "Settings"]);
    expect(links[0].getAttribute("href")).toBe("/");
    expect(header.getByRole("link", { name: "Rules and sources" }).getAttribute("href")).toBe("/rules");
    expect(header.getByRole("link", { name: "Settings" }).getAttribute("href")).toBe("/settings");
  });

  it("uses the scholar note from the README", () => {
    const readme = readFileSync("README.md", "utf8").replaceAll("**", "");
    expect(readme).toContain(SCHOLAR_NOTE);
  });

  it("shows the Urdu name only in Urdu", () => {
    renderShell("ur");
    const urdu = screen.getByText("زکوٰۃ");
    expect(urdu.getAttribute("lang")).toBe("ur");
    cleanup();

    renderShell("en");
    expect(screen.queryByText("زکوٰۃ")).toBeNull();
  });

  it("pairs each language with its direction", () => {
    expect(LANGUAGES.en).toEqual({ lang: "en", dir: "ltr" });
    expect(LANGUAGES.ur).toEqual({ lang: "ur", dir: "rtl" });
  });
});

describe("base components", () => {
  it("makes a button that does not submit forms unless asked", () => {
    render(
      <>
        <Button>Next</Button>
        <Button variant="secondary" type="submit">
          Save
        </Button>
      </>,
    );
    expect(screen.getByRole("button", { name: "Next" }).getAttribute("type")).toBe("button");
    expect(screen.getByRole("button", { name: "Save" }).getAttribute("type")).toBe("submit");
  });

  it("keeps hidden text and card content readable", () => {
    render(
      <Card>
        <VisuallyHidden>Only for screen readers</VisuallyHidden>
      </Card>,
    );
    expect(screen.getByText("Only for screen readers")).toBeDefined();
  });
});
