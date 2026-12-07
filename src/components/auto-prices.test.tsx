// The Prices step with automatic prices. Every network call is mocked, and no
// test uses a real key.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyDraft, userOrigin, type Draft } from "@/lib/draft/draft";
import { draftStore } from "@/lib/draft/store";
import { exampleDraft } from "@/lib/draft/test-helpers";
import { pricesConfirmed, readPrices } from "@/lib/draft/validate";
import type { PriceEntries, PriceEntry, PricesResponse } from "@/lib/rates/auto/types";
import { appStorage } from "@/lib/storage/appStorage";
import { LAST_PRICES_KEY } from "@/lib/storage/lastPrices";
import { CalculateScreen } from "./CalculateScreen";
import { openPart } from "./test-folds";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: ComponentProps<"a">) => (
    <a {...rest} href={String(href)}>
      {children}
    </a>
  ),
}));

const NOW = new Date("2026-11-30T09:00:00Z");

const entry = (
  rupees: number,
  kind: PriceEntry["kind"] = "pakistan-market",
  source = "hamariweb.com (Sarafa Association rate)",
  fetchedAt = NOW.toISOString(),
): PriceEntry => ({ perTolaPaisas: String(rupees * 100), source, kind, fetchedAt });

/** The Sarafa test values for 30 Nov 2026: 22K Rs 356,425 and silver Rs 4,878. */
const SARAFA: PriceEntries = { "22": entry(356_425), silver: entry(4_878) };

const answer = (prices: PriceEntries, extra: Partial<PricesResponse> = {}): PricesResponse => ({
  status: "ok",
  prices,
  lastGood: null,
  problems: [],
  ...extra,
});

let calls = 0;
function serverGives(body: PricesResponse | Error) {
  calls = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      calls++;
      if (body instanceof Error) throw body;
      return new Response(JSON.stringify(body), { status: 200 });
    }),
  );
}

/** A draft for the example person, with no prices yet. The zakat date is 30 Nov 2026. */
const noPrices = (changes: Partial<Draft> = {}): Draft => ({
  ...exampleDraft(),
  prices: emptyDraft().prices,
  ...changes,
});

const prepare = (draft: Draft) => draftStore.update(() => draft);
/** The Calculate page, with the prices part open. */
const open = () => {
  const view = render(<CalculateScreen />);
  openPart("prices");
  return view;
};
const settle = () => act(async () => {});
const page = () => document.body.textContent!;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  window.localStorage.clear();
  appStorage.reload();
  draftStore.reset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("automatic prices on the Prices step", () => {
  it("fills in the prices that are needed, from the server, when the zakat date is today", async () => {
    serverGives(answer({ ...SARAFA, "24": entry(388_836) }));
    prepare(noPrices());
    open();
    await settle();

    const { prices } = draftStore.get();
    // Only 22K is held, so 24K is not filled in. Silver is needed, as there is cash too.
    expect(prices.gold).toEqual({ 24: "", 22: "3,56,425", 21: "", 18: "" });
    expect(prices.silver).toBe("4,878");
    expect(prices.unit).toBe("per-tola");
    expect(prices.kind).toBe("market");
    expect(prices.date).toBe("2026-11-30");
    expect(prices.origins.gold[22]).toEqual({
      source: "hamariweb.com (Sarafa Association rate)",
      kind: "pakistan-market",
      fetchedAt: NOW.toISOString(),
    });

    const table = screen.getByRole("table", { name: "Today's prices" });
    expect(within(table).getByRole("rowheader", { name: /22K gold/ })).toBeTruthy();
    expect(within(table).queryByRole("rowheader", { name: /24K gold/ })).toBeNull();
    expect(within(table).getByText("Rs 3,56,425")).toBeTruthy();
    expect(within(table).getByText("Rs 4,878")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Edit 22K gold price" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Edit Silver price" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Refresh prices" })).toBeTruthy();
  });

  it("says where a Pakistani market rate came from, and when", async () => {
    serverGives(answer(SARAFA));
    prepare(noPrices());
    open();
    await settle();
    expect(page()).toMatch(
      /Market rate from hamariweb\.com \(Sarafa Association rate\), 30 Nov 2026, \d{1,2}:\d{2} (am|pm)\. Confirm with your jeweller\./,
    );
    expect(page()).not.toContain("International estimate");
  });

  it("labels an international price as an estimate that is usually lower than the local rate", async () => {
    serverGives(
      answer({
        "22": entry(300_000, "international-estimate", "GoldPriceZ.com"),
        silver: entry(3_900, "international-estimate", "GoldPriceZ.com"),
      }),
    );
    prepare(noPrices());
    open();
    await settle();
    expect(page()).toMatch(
      /International estimate from GoldPriceZ\.com, 30 Nov 2026, \d{1,2}:\d{2} (am|pm)\. Usually lower than the local rate\. Confirm with your jeweller\./,
    );
    expect(page()).not.toContain("Market rate from");
    // The kind of every price is still "market", as Rule 2.5 asks for.
    expect(draftStore.get().prices.kind).toBe("market");
  });

  it("shows MetalCharts prices with its label and the visible credit link its free plan asks for", async () => {
    serverGives(
      answer({
        "22": entry(300_000, "international-estimate", "MetalCharts"),
        silver: entry(3_900, "international-estimate", "MetalCharts"),
      }),
    );
    prepare(noPrices());
    open();
    await settle();
    expect(page()).toMatch(
      /International estimate from MetalCharts, 30 Nov 2026, \d{1,2}:\d{2} (am|pm)\. Usually lower than the local rate\. Confirm with your jeweller\./,
    );
    // Once under the prices, and once in the summary beside the page, which shows them too.
    for (const place of [
      screen.getByRole("region", { name: "Gold and silver prices" }),
      screen.getByRole("complementary", { name: "Summary" }),
    ]) {
      const links = within(place).getAllByRole("link", { name: "Metal prices by MetalCharts" });
      expect(links).toHaveLength(1);
      expect(links[0].getAttribute("href")).toBe("https://metalcharts.org");
    }
  });

  it("shows no MetalCharts link with prices from another source", async () => {
    serverGives(answer({ "22": entry(300_000, "international-estimate", "GoldPriceZ.com"), silver: entry(3_900) }));
    prepare(noPrices());
    open();
    await settle();
    expect(screen.queryByRole("link", { name: "Metal prices by MetalCharts" })).toBeNull();
  });

  it("labels each price with its own source when they differ", async () => {
    serverGives(
      answer({ "22": entry(356_425), silver: entry(3_900, "international-estimate", "GoldPriceZ.com") }),
    );
    prepare(noPrices());
    open();
    await settle();
    expect(page()).toContain("Market rate from hamariweb.com");
    expect(page()).toContain("International estimate from GoldPriceZ.com");
  });

  it("does not make the person confirm less: the prices are still unconfirmed", async () => {
    serverGives(answer(SARAFA));
    prepare(noPrices());
    open();
    await settle();
    const box = screen.getByRole("checkbox", { name: /I have checked both prices/ }) as HTMLInputElement;
    expect(box.checked).toBe(false);
    expect(pricesConfirmed(draftStore.get())).toBe(false);
    fireEvent.click(box);
    expect(pricesConfirmed(draftStore.get())).toBe(true);
  });

  it("uses these prices as current rates, not as typed ones", async () => {
    serverGives(answer(SARAFA));
    prepare(noPrices());
    open();
    await settle();
    const read = readPrices(draftStore.get());
    expect(read.ok && read.rates.source).toBe("current");
    expect(read.ok && read.rates.kind).toBe("market");
    expect(read.ok && read.rates.date).toBe("2026-11-30");
  });
});

describe("when the zakat date is not today", () => {
  it("does not ask the server, does not fill anything in, and explains why in one sentence", async () => {
    vi.setSystemTime(new Date("2026-12-05T09:00:00Z"));
    serverGives(answer(SARAFA));
    prepare(noPrices());
    open();
    await settle();

    expect(calls).toBe(0);
    expect(draftStore.get().prices).toEqual(noPrices().prices);
    expect(page()).toContain(
      "Automatic prices are for today only, and your zakat date is 30 November 2026, so type the price for that day (Rule 2.4: one day's price, never an average).",
    );
    // The typed fields are there, and there is nothing to refresh.
    expect(screen.getByLabelText("22K gold price (Rs)")).toBeTruthy();
    expect(screen.getByRole("group", { name: "How are your prices quoted?" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Refresh prices" })).toBeNull();
  });
});

describe("when prices are unavailable", () => {
  it.each([
    ["the server says so", () => answer({}, { status: "unavailable", problems: ["x"] })],
    ["the server cannot be reached", () => new Error("offline")],
  ])("shows a clear message and the typed fields when %s", async (_name, body) => {
    serverGives(body());
    prepare(noPrices());
    open();
    await settle();
    expect(page()).toContain(
      "Prices could not be fetched just now. Type the prices below, or try Refresh prices.",
    );
    expect(screen.getByLabelText("22K gold price (Rs)")).toBeTruthy();
    expect(screen.getByRole("group", { name: "How are your prices quoted?" })).toBeTruthy();
    expect(draftStore.get().prices.gold[22]).toBe("");
  });

  it("lets the person type a price and continue", async () => {
    serverGives(new Error("offline"));
    prepare(noPrices());
    open();
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Per tola" }));
    fireEvent.change(screen.getByLabelText("22K gold price per tola (Rs)"), { target: { value: "3,50,000" } });
    expect(draftStore.get().prices.gold[22]).toBe("3,50,000");
    expect(draftStore.get().prices.origins.gold[22]).toEqual(userOrigin());
  });

  it("fills a price that was read earlier today and kept on this device", async () => {
    window.localStorage.setItem(
      LAST_PRICES_KEY,
      JSON.stringify({ savedAt: NOW.toISOString(), prices: SARAFA }),
    );
    serverGives(new Error("offline"));
    prepare(noPrices());
    open();
    await settle();
    expect(draftStore.get().prices.gold[22]).toBe("3,56,425");
    expect(page()).toContain("Market rate from hamariweb.com");
  });

  it("only reminds the person of a price read on another day, and does not fill it in", async () => {
    window.localStorage.setItem(
      LAST_PRICES_KEY,
      JSON.stringify({
        savedAt: "2026-11-28T09:00:00.000Z",
        prices: { "22": entry(350_000, "pakistan-market", "hamariweb.com (Sarafa Association rate)", "2026-11-28T09:00:00.000Z") },
      }),
    );
    serverGives(new Error("offline"));
    prepare(noPrices());
    open();
    await settle();
    expect(draftStore.get().prices.gold[22]).toBe("");
    expect(page()).toMatch(/The last prices read were from hamariweb\.com .*28 Nov 2026.*not for today/);
  });

  it("keeps the Pakistani prices of an answer on the device, and not an international estimate", async () => {
    serverGives(
      answer({ "22": entry(356_425), silver: entry(3_900, "international-estimate", "GoldPriceZ.com") }),
    );
    prepare(noPrices());
    open();
    await settle();
    const saved = JSON.parse(window.localStorage.getItem(LAST_PRICES_KEY)!);
    expect(Object.keys(saved.prices)).toEqual(["22"]);
  });
});

describe("editing a price", () => {
  it("makes its source user, and asks for the confirmation again", async () => {
    serverGives(answer(SARAFA));
    prepare(noPrices());
    open();
    await settle();
    fireEvent.click(screen.getByRole("checkbox", { name: /I have checked both prices/ }));
    expect(pricesConfirmed(draftStore.get())).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Edit 22K gold price" }));
    const field = screen.getByLabelText("22K gold price per tola (Rs)") as HTMLInputElement;
    expect(document.activeElement).toBe(field);
    fireEvent.change(field, { target: { value: "3,60,000" } });

    const { prices } = draftStore.get();
    expect(prices.gold[22]).toBe("3,60,000");
    expect(prices.origins.gold[22]).toEqual(userOrigin());
    // The silver price was not touched.
    expect(prices.origins.silver.kind).toBe("pakistan-market");
    expect(pricesConfirmed(draftStore.get())).toBe(false);
    expect(page()).toContain("Typed by you");
  });

  it("is kept when the prices are refreshed, while the others are updated", async () => {
    serverGives(answer(SARAFA));
    prepare(noPrices());
    open();
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Edit 22K gold price" }));
    fireEvent.change(screen.getByLabelText("22K gold price per tola (Rs)"), { target: { value: "3,60,000" } });

    serverGives(answer({ "22": entry(357_000), silver: entry(4_900) }));
    fireEvent.click(screen.getByRole("button", { name: "Refresh prices" }));
    await settle();

    expect(calls).toBe(1);
    expect(draftStore.get().prices.gold[22]).toBe("3,60,000");
    expect(draftStore.get().prices.silver).toBe("4,900");
  });

  it("goes back to typing when every price is edited away", async () => {
    serverGives(answer(SARAFA));
    prepare(noPrices());
    open();
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Type my own prices instead" }));
    expect(draftStore.get().prices.gold[22]).toBe("");
    expect(draftStore.get().prices.origins.gold[22]).toEqual(userOrigin());
    expect(screen.getByRole("group", { name: "How are your prices quoted?" })).toBeTruthy();
  });
});

describe("refresh", () => {
  it("asks the server again and updates the prices", async () => {
    serverGives(answer(SARAFA));
    prepare(noPrices());
    open();
    await settle();
    serverGives(answer({ "22": entry(357_000), silver: entry(4_900) }));
    fireEvent.click(screen.getByRole("button", { name: "Refresh prices" }));
    await settle();
    expect(calls).toBe(1);
    expect(draftStore.get().prices.gold[22]).toBe("3,57,000");
  });
});

describe("prices the person typed", () => {
  const typedToday = (): Draft => ({
    ...noPrices(),
    prices: {
      ...emptyDraft().prices,
      unit: "per-tola",
      date: "2026-11-30",
      gold: { 24: "", 22: "3,50,000", 21: "", 18: "" },
      silver: "",
    },
  });

  it("are never replaced by an automatic price", async () => {
    serverGives(answer(SARAFA));
    prepare(typedToday());
    open();
    await settle();
    expect(draftStore.get().prices.gold[22]).toBe("3,50,000");
    expect(draftStore.get().prices.origins.gold[22]).toEqual(userOrigin());
    // The empty silver price is filled in.
    expect(draftStore.get().prices.silver).toBe("4,878");
  });

  it("are kept when they are for another day, and the person is told how to use automatic prices", async () => {
    serverGives(answer(SARAFA));
    prepare({ ...typedToday(), prices: { ...typedToday().prices, date: "2026-11-25" } });
    open();
    await settle();
    expect(draftStore.get().prices.gold[22]).toBe("3,50,000");
    expect(draftStore.get().prices.date).toBe("2026-11-25");
    expect(page()).toContain("You typed prices for another day. They are kept.");

    fireEvent.click(screen.getByRole("button", { name: "Use today's automatic prices instead" }));
    await settle();
    expect(draftStore.get().prices.gold[22]).toBe("3,56,425");
    expect(draftStore.get().prices.date).toBe("2026-11-30");
  });

  it("stay as they are when the person chose the buy-back rate", async () => {
    serverGives(answer(SARAFA));
    prepare({ ...typedToday(), prices: { ...typedToday().prices, kind: "buy-back" } });
    open();
    await settle();
    expect(draftStore.get().prices.gold[22]).toBe("3,50,000");
    expect(draftStore.get().prices.kind).toBe("buy-back");
    expect(page()).toContain("Automatic prices are market rates");
  });
});
