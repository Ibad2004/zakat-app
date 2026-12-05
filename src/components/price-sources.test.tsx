// The source lines shown on the Review screen and in the result, with the credit
// link MetalCharts asks for wherever its prices appear.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Draft, PriceOrigin } from "@/lib/draft/draft";
import { exampleDraft } from "@/lib/draft/test-helpers";
import { PriceSources } from "./PriceSources";

afterEach(cleanup);

function withOrigin(origin: PriceOrigin): Draft {
  const draft = exampleDraft();
  return {
    ...draft,
    prices: {
      ...draft.prices,
      origins: {
        gold: { 24: origin, 22: origin, 21: origin, 18: origin },
        silver: origin,
      },
    },
  };
}

const at = "2026-11-30T09:05:00.000Z";

describe("where the prices came from", () => {
  it("shows the MetalCharts label once, with a visible link to metalcharts.org", () => {
    render(<PriceSources draft={withOrigin({ source: "MetalCharts", kind: "international-estimate", fetchedAt: at })} />);
    expect(screen.getByText(/International estimate from MetalCharts/)).toBeTruthy();
    const links = screen.getAllByRole("link", { name: "Metal prices by MetalCharts" });
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute("href")).toBe("https://metalcharts.org");
  });

  it("shows no link for another source", () => {
    render(<PriceSources draft={withOrigin({ source: "GoldPriceZ.com", kind: "international-estimate", fetchedAt: at })} />);
    expect(screen.getByText(/International estimate from GoldPriceZ\.com/)).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
