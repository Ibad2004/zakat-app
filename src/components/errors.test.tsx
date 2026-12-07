// Errors are red, have an icon, say in words what is wrong, are announced to
// screen readers, and are tied to the field they are about. Notes are not red.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { draftStore } from "@/lib/draft/store";
import { exampleDraft } from "@/lib/draft/test-helpers";
import { ErrorBox } from "./ErrorBox";
import { ErrorText, SegmentedField, SelectField, TextField } from "./Field";
import { CalculateScreen } from "./CalculateScreen";
import { ScholarNote } from "./ScholarNote";
import { StorageNotice, STORAGE_MESSAGES } from "./StorageNotice";
import { ZakatSoFar } from "./ZakatSoFar";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: ComponentProps<"a">) => (
    <a {...rest} href={href}>
      {children}
    </a>
  ),
}));

beforeEach(() => draftStore.reset());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** The class names come from form.module.css, so each holds the class's name. */
const isErrorStyled = (element: Element) => /error/i.test(element.className);
const hasIcon = (element: Element) =>
  element.querySelector('svg[aria-hidden="true"]') !== null;

describe("a field's error", () => {
  it("is red, has an icon, and is tied to the input", () => {
    render(
      <TextField id="cash" label="Cash" value="x" onChange={() => {}} error="Enter a number, like 2 or 2.5" />,
    );
    const input = screen.getByLabelText("Cash");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toContain("cash-error");
    const message = document.getElementById("cash-error")!;
    expect(message.textContent).toBe("Enter a number, like 2 or 2.5");
    expect(isErrorStyled(message)).toBe(true);
    expect(hasIcon(message)).toBe(true);
  });

  it("marks a select and a group of options as having a problem", () => {
    render(
      <>
        <SelectField
          id="month"
          label="Month"
          value=""
          onChange={() => {}}
          options={[{ value: "1", label: "Muharram" }]}
          placeholder="Choose"
          error="Choose the month"
        />
        <SegmentedField
          id="unit"
          label="Unit"
          value={null}
          onChange={() => {}}
          options={[{ value: "tola", label: "Tola" }]}
          error="Choose per tola or per gram"
        />
      </>,
    );
    const select = screen.getByLabelText("Month");
    expect(select.getAttribute("aria-invalid")).toBe("true");
    expect(select.getAttribute("aria-describedby")).toContain("month-error");
    const group = screen.getByRole("group", { name: "Unit" });
    // A group cannot carry aria-invalid, so the error is its description, and
    // each option's too.
    expect(group.getAttribute("aria-describedby")).toContain("unit-error");
    expect(group.getAttribute("data-invalid")).toBe("true");
    for (const option of within(group).getAllByRole("button")) {
      expect(option.getAttribute("aria-describedby")).toContain("unit-error");
    }
  });

  it("is not marked when there is no error", () => {
    render(<TextField id="cash" label="Cash" value="1" onChange={() => {}} />);
    expect(screen.getByLabelText("Cash").getAttribute("aria-invalid")).toBeNull();
    expect(document.getElementById("cash-error")).toBeNull();
  });

  it("about the whole form is read out at once", () => {
    render(<ErrorText id="form" alert error="Check the fields marked above" />);
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toBe("Check the fields marked above");
    expect(isErrorStyled(alert)).toBe(true);
  });
});

describe("the error box", () => {
  it("has an icon that screen readers skip, and the words", () => {
    render(
      <ErrorBox alert>
        <p>Prices could not be fetched just now.</p>
      </ErrorBox>,
    );
    const alert = screen.getByRole("alert");
    expect(isErrorStyled(alert)).toBe(true);
    expect(hasIcon(alert)).toBe(true);
    expect(alert.textContent).toBe("Prices could not be fetched just now.");
  });
});

describe("what is still needed on the Calculate page", () => {
  it("is a red box with a link to each field that fixes it, and a red alert by the button", () => {
    render(<CalculateScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Calculate" }));
    const box = screen
      .getByRole("heading", { name: "Still needed before calculating" })
      .closest("div[id=problems]")!;
    expect(isErrorStyled(box)).toBe(true);
    expect(hasIcon(box)).toBe(true);
    expect(within(box as HTMLElement).getAllByRole("link").length).toBeGreaterThan(0);
    const alert = screen.getByRole("alert");
    expect(isErrorStyled(alert)).toBe(true);
    expect(alert.textContent).toBe("Check the fields marked above");
    expect(push).not.toHaveBeenCalled();
  });

  it("is not shown when nothing is missing", () => {
    act(() =>
      draftStore.update(() => exampleDraft({ owned: { cash: true, bank: true, gold: true } })),
    );
    render(<CalculateScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Calculate" }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByText("Still needed before calculating")).toBeNull();
    expect(push).toHaveBeenCalledWith("/result");
  });
});

describe("the Zakat so far bar", () => {
  it("shows a missing price calmly, as something to add, not as an error", () => {
    const draft = exampleDraft();
    const gold = { ...draft.prices.gold, 22: "" };
    act(() => draftStore.update(() => ({ ...draft, prices: { ...draft.prices, gold } })));
    const { container } = render(<ZakatSoFar />);
    const bar = screen.getByRole("region", { name: "Zakat so far" });
    expect(bar.textContent).toContain("Not enough information yet");
    expect(bar.textContent).toContain("Add the 22K gold price under Gold and silver prices.");
    // A dash for the amount, read out as no amount yet.
    expect(bar.textContent).toContain("–No amount yet.");
    expect([...container.querySelectorAll("*")].some(isErrorStyled)).toBe(false);
  });

  it("shows the same calm words before the zakat date is given", () => {
    act(() => draftStore.update(() => exampleDraft({ zakatDate: { day: "", month: "", year: "", adjustment: 0 } })));
    const { container } = render(<ZakatSoFar />);
    expect(container.textContent).toContain("Enter your zakat date first.");
    expect([...container.querySelectorAll("*")].some(isErrorStyled)).toBe(false);
  });

  it("keeps the error style, with an icon, for a real error: totals too large to work with", () => {
    const huge = Array.from({ length: 6 }, (_, index) => ({
      id: 100 + index,
      name: "",
      balance: "90,00,00,00,00,000",
    }));
    act(() => draftStore.update(() => exampleDraft({ bankAccounts: huge, nextId: 200 })));
    render(<ZakatSoFar />);
    const bar = screen.getByRole("region", { name: "Zakat so far" });
    const box = within(bar).getByText("Not enough information yet").parentElement!.parentElement!;
    expect(isErrorStyled(box)).toBe(true);
    expect(hasIcon(box)).toBe(true);
  });

  it("does not use red when the year restarts, which is not an error", () => {
    act(() => draftStore.update(() => exampleDraft({ wealthFellToZero: true })));
    const { container } = render(<ZakatSoFar />);
    expect(container.textContent).toContain("Not enough information yet");
    expect([...container.querySelectorAll("*")].some(isErrorStyled)).toBe(false);
  });
});

describe("storage errors", () => {
  it("are red and read out", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    render(<StorageNotice />);
    act(() => draftStore.update((draft) => ({ ...draft, cash: "1" })));
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toBe(STORAGE_MESSAGES.full);
    const box = alert.firstElementChild!;
    expect(isErrorStyled(box)).toBe(true);
    expect(hasIcon(box)).toBe(true);
  });
});

describe("notes", () => {
  it("keep the note style, not red", () => {
    const { container } = render(<ScholarNote id="bank-deduction" />);
    const note = container.querySelector("aside")!;
    expect(note.className).toMatch(/note/);
    expect([note, ...note.querySelectorAll("*")].some(isErrorStyled)).toBe(false);
  });
});
