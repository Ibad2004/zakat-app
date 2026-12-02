// Skip and Back on every step.
import { readFileSync } from "node:fs";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useSyncExternalStore, type ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyDraft, type AssetStepId } from "@/lib/draft/draft";
import { flowSteps } from "@/lib/draft/flow";
import type { StepId } from "@/lib/draft/steps";
import { draftStore } from "@/lib/draft/store";
import { exampleDraft, NO_LATER_ITEMS } from "@/lib/draft/test-helpers";
import { appStorage } from "@/lib/storage/appStorage";
import { OwnedRoute, SetupRoute, WizardRoute } from "./FlowRoutes";

const router = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const state = {
    path: "/owned",
    push(path: string) {
      state.path = path;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  return state;
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: router.push }),
  useSearchParams: () => new URLSearchParams(router.path.split("?")[1]),
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: ComponentProps<"a">) => (
    <a
      {...rest}
      href={href}
      onClick={(event) => {
        event.preventDefault();
        router.push(String(href));
      }}
    >
      {children}
    </a>
  ),
}));

function App() {
  const path = useSyncExternalStore(router.subscribe, () => router.path);
  const route = path.split("?")[0];
  if (route === "/setup") return <SetupRoute />;
  if (route === "/owned") return <OwnedRoute />;
  return <WizardRoute stepId={route.replace("/wizard/", "") as StepId} />;
}

const open = (path: string) => {
  router.path = path;
  return render(<App />);
};

beforeEach(() => {
  window.localStorage.clear();
  appStorage.reload();
  draftStore.reset();
});
afterEach(cleanup);

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const page = () => document.body.textContent!;
const backLink = () => screen.getByRole("link", { name: "Back" });

const STEPS: AssetStepId[] = [
  "cash",
  "bank",
  "gold",
  "silver",
  "business-stock",
  "money-owed",
  "shares",
  "plots",
  "committee",
  "provident-fund",
  "debts",
  "bank-deduction",
];
const ALL = Object.fromEntries(STEPS.map((step) => [step, true]));

/** Every form ticked and nothing entered. */
const everything = () =>
  draftStore.update(() =>
    exampleDraft({ cash: "", bankAccounts: [], goldItems: [], none: {}, owned: ALL }),
  );

describe("Skip", () => {
  it.each(STEPS)("is one button with the word Skip on %s, and moves on", (step) => {
    everything();
    open(`/wizard/${step}`);
    expect(screen.getAllByRole("button", { name: "Skip" })).toHaveLength(1);
    expect(page()).not.toContain("I have no");
    click("Skip");
    expect(router.path).not.toBe(`/wizard/${step}`);
    expect(draftStore.get().none[step]).toBe(true);
  });

  it("asks first when the form has entries, then removes them and moves on", () => {
    draftStore.update(() => exampleDraft({ owned: ALL }));
    open("/wizard/cash");
    click("Skip");
    expect(page()).toContain("Skip this form?");
    expect(page()).toContain("Your entries here will be removed.");
    expect(router.path).toBe("/wizard/cash");
    expect(draftStore.get().cash).toBe("50,000");

    click("Cancel");
    expect(draftStore.get().cash).toBe("50,000");

    click("Skip");
    click("Skip and remove my entries");
    expect(router.path).toBe("/wizard/bank");
    expect(draftStore.get().cash).toBe("");
    expect(draftStore.get().none.cash).toBe(true);
  });

  it.each([
    ["bank", "bankAccounts"],
    ["gold", "goldItems"],
  ] as const)("asks first on %s when it has items", (step, key) => {
    draftStore.update(() => exampleDraft({ owned: ALL }));
    open(`/wizard/${step}`);
    click("Skip");
    expect(page()).toContain("Your entries here will be removed.");
    click("Skip and remove my entries");
    expect(draftStore.get()[key]).toEqual([]);
  });

  it("counts a skipped form as nothing entered", () => {
    draftStore.update(() => exampleDraft({ cash: "", owned: { cash: true } }));
    open("/wizard/cash");
    click("Skip");
    expect(draftStore.get().cash).toBe("");
  });
});

describe("the silver form and the silver price", () => {
  it("has Skip on the silver form", () => {
    everything();
    open("/wizard/silver");
    expect(button("Skip")).toBeDefined();
  });

  it("has no Skip on the prices step, and explains in one sentence why silver is needed", () => {
    draftStore.update(() => {
      const draft = exampleDraft();
      draft.prices.silver = "";
      return draft;
    });
    open("/wizard/prices");
    expect(screen.queryByRole("button", { name: "Skip" })).toBeNull();
    expect(
      screen.getByText(
        "The silver price is needed because you own more than gold alone, so your wealth is compared with the value of 52.5 tola of silver (Rule 1.1).",
      ),
    ).toBeDefined();
    expect(screen.queryByText("Silver price: not needed")).toBeNull();
  });

  it("says Silver price: not needed for gold alone", () => {
    draftStore.update(() =>
      exampleDraft({
        cash: "",
        bankAccounts: [],
        none: { cash: true, bank: true, silver: true, "business-stock": true, ...NO_LATER_ITEMS },
        owned: { gold: true },
        prices: { ...exampleDraft().prices, silver: "" },
      }),
    );
    open("/wizard/prices");
    expect(screen.getByText("Silver price: not needed")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Skip" })).toBeNull();
  });
});

describe("Back", () => {
  it("is not shown on the first step, the date", () => {
    open("/setup");
    expect(screen.queryByRole("link", { name: "Back" })).toBeNull();
  });

  it("is shown with an arrow and the word Back, and is at least 44 px tall", () => {
    open("/owned");
    expect(backLink().textContent).toBe("Back");
    expect(backLink().querySelector("svg")).not.toBeNull();
    const css = readFileSync("src/components/form.module.css", "utf8");
    expect(css).toMatch(/\.back\s*{[^}]*min-block-size:\s*var\(--touch-target\)/);
  });

  it("goes from the tiles back to the date", () => {
    open("/owned");
    fireEvent.click(backLink());
    expect(router.path).toBe("/setup");
  });

  it("is on every step after the first, and goes to the previous ticked form", () => {
    const draft = exampleDraft({ owned: { cash: true, gold: true, debts: true, plots: true } });
    draftStore.update(() => draft);
    const list = flowSteps(draft).map((step) => step.id);
    expect(list).toEqual(["cash", "gold", "plots", "debts", "prices"]);
    list.forEach((id, i) => {
      open(`/wizard/${id}`);
      expect(backLink().getAttribute("href")).toBe(i === 0 ? "/owned" : `/wizard/${list[i - 1]}`);
      cleanup();
    });
  });

  it.each(STEPS)("is on %s, even with every form ticked", (step) => {
    everything();
    open(`/wizard/${step}`);
    expect(backLink()).toBeDefined();
  });

  it("keeps what was typed, going Back with the control", () => {
    draftStore.update(() => exampleDraft({ cash: "", owned: { cash: true, silver: true } }));
    open("/wizard/cash");
    type("Cash at home (Rs)", "12,345");
    click("Next: silver");
    type("Tola", "3");
    fireEvent.click(backLink());
    expect((screen.getByLabelText("Cash at home (Rs)") as HTMLInputElement).value).toBe("12,345");
    click("Next: silver");
    expect((screen.getByLabelText("Tola") as HTMLInputElement).value).toBe("3");
  });

  it("keeps what was typed, going back with the browser button", () => {
    draftStore.update(() => exampleDraft({ cash: "", owned: { cash: true, silver: true } }));
    open("/wizard/cash");
    type("Cash at home (Rs)", "12,345");
    click("Next: silver");
    type("Tola", "3");
    // The browser button puts the earlier address back, as the control does.
    act(() => router.push("/wizard/cash"));
    expect((screen.getByLabelText("Cash at home (Rs)") as HTMLInputElement).value).toBe("12,345");
    act(() => router.push("/wizard/silver"));
    expect((screen.getByLabelText("Tola") as HTMLInputElement).value).toBe("3");
  });
});

describe("Change what I own", () => {
  it.each([...STEPS, "prices"] as const)("is a link on %s that goes to the tiles", (step) => {
    everything();
    open(`/wizard/${step}`);
    const link = screen.getByRole("link", { name: "Change what I own" });
    expect(link.getAttribute("href")).toBe("/owned");
    fireEvent.click(link);
    expect(router.path).toBe("/owned");
  });

  it("keeps the ticks and the entries when going to the tiles", () => {
    draftStore.update(() => exampleDraft({ owned: { cash: true, bank: true, gold: true } }));
    open("/wizard/cash");
    fireEvent.click(screen.getByRole("link", { name: "Change what I own" }));
    expect(draftStore.get().owned).toEqual({ cash: true, bank: true, gold: true });
    expect(draftStore.get().cash).toBe("50,000");
    expect(emptyDraft().owned).toBeNull();
  });
});
