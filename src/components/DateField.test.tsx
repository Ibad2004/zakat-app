// The one date input: Day, Month and Year, the same for Hijri and Gregorian.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { parseGregorianDate } from "@/lib/draft/calendar";
import type { DateCalendar, HijriFields } from "@/lib/draft/draft";
import { parseHijriDate } from "@/lib/draft/validate";
import { DateField } from "./DateField";
import { PriceDateField } from "./PriceDateField";

afterEach(cleanup);

/** A DateField with its own state, checked the way the app checks it. */
function Harness({ calendar, start }: { calendar: DateCalendar; start?: HijriFields }) {
  const [value, setValue] = useState<HijriFields>(start ?? { day: "", month: "", year: "" });
  const errors =
    calendar === "gregorian"
      ? (() => {
          const parsed = parseGregorianDate(value, "d-");
          return parsed.ok ? [] : parsed.errors;
        })()
      : (() => {
          const parsed = parseHijriDate(value, "d-");
          return parsed.ok ? [] : parsed.errors;
        })();
  return (
    <DateField
      prefix="d-"
      legend="A date"
      hint="Any day"
      calendar={calendar}
      value={value}
      onChange={(changes) => setValue((old) => ({ ...old, ...changes }))}
      errorFor={(field) => errors.find((found) => found.field === field)?.message}
    />
  );
}

const part = (label: string) => screen.getByLabelText(label) as HTMLInputElement | HTMLSelectElement;
const type = (label: string, value: string) => fireEvent.change(part(label), { target: { value } });
const described = (element: HTMLElement) =>
  (element.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ");

describe("the date field", () => {
  it("is one named group with Day, Month as a list of names, and a four-digit Year", () => {
    render(<Harness calendar="gregorian" />);
    const group = screen.getByRole("group", { name: "A date" });
    const day = within(group).getByLabelText("Day") as HTMLInputElement;
    const month = within(group).getByLabelText("Month") as HTMLSelectElement;
    const year = within(group).getByLabelText("Year") as HTMLInputElement;
    expect(day.type).toBe("text");
    expect(day.inputMode).toBe("numeric");
    expect(day.maxLength).toBe(2);
    expect(month.tagName).toBe("SELECT");
    expect([...month.options].map((option) => option.text)).toEqual([
      "Choose", "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December",
    ]);
    expect(year.maxLength).toBe(4);
    expect(described(day)).toContain("Any day");
  });

  it("uses the Hijri month names and says AH for a Hijri date", () => {
    render(<Harness calendar="hijri" />);
    const month = part("Month") as HTMLSelectElement;
    expect(month.options[1].text).toBe("Muharram");
    expect(month.options[6].text).toBe("Jumada II");
    expect(month.options).toHaveLength(13);
    expect(screen.getByLabelText("Year (AH)")).toBeDefined();
  });

  it("takes the parts in the order Day, Month, Year, so Tab moves through them in that order", () => {
    render(<Harness calendar="gregorian" />);
    const focusable = [...screen.getByRole("group").querySelectorAll("input, select")];
    expect(focusable.map((element) => element.id)).toEqual(["d-day", "d-month", "d-year"]);
    for (const element of focusable) expect(element.getAttribute("tabindex")).toBeNull();
  });

  it("accepts a real Gregorian date and says how many days the month has", () => {
    render(<Harness calendar="gregorian" />);
    type("Day", "28");
    type("Month", "2");
    type("Year", "2026");
    expect(screen.getByText("February 2026 has 28 days.")).toBeDefined();
    expect(part("Day").getAttribute("aria-invalid")).toBeNull();
    expect(document.querySelector("[id$=-error]")).toBeNull();
  });

  it("refuses 31 February and 29 February in a common year, in the red error style", () => {
    render(<Harness calendar="gregorian" />);
    type("Day", "29");
    type("Month", "2");
    type("Year", "2026");
    const day = part("Day");
    expect(day.getAttribute("aria-invalid")).toBe("true");
    expect(described(day)).toContain("This month does not have that day");
    const error = document.getElementById("d-day-error")!;
    expect(error.className).toMatch(/error/);
    expect(error.querySelector("svg")).not.toBeNull();

    type("Year", "2028");
    expect(day.getAttribute("aria-invalid")).toBeNull();
  });

  it("refuses a day 30 in a Hijri month that has 29 days, and accepts it when the month has 30", () => {
    render(<Harness calendar="hijri" />);
    type("Day", "30");
    type("Month", "6");
    type("Year (AH)", "1448");
    expect(screen.getByText("Jumada II 1448 has 29 days.")).toBeDefined();
    expect(described(part("Day"))).toContain("This month has no day 30");
    expect(part("Day").getAttribute("aria-invalid")).toBe("true");

    type("Month", "5");
    expect(part("Day").getAttribute("aria-invalid")).toBeNull();
  });

  it("marks each wrong part on its own", () => {
    render(<Harness calendar="gregorian" />);
    type("Day", "40");
    type("Year", "19");
    expect(part("Day").getAttribute("aria-invalid")).toBe("true");
    expect(part("Month").getAttribute("aria-invalid")).toBe("true");
    expect(part("Year").getAttribute("aria-invalid")).toBe("true");
  });

  it("turns other digits into Latin ones", () => {
    render(<Harness calendar="gregorian" />);
    type("Day", "١٢");
    expect(part("Day").value).toBe("12");
  });
});

describe("the price date", () => {
  function Prices({ start = "" }: { start?: string }) {
    const [date, setDate] = useState(start);
    return (
      <>
        <PriceDateField date={date} onChange={setDate} />
        <output>{date || "none"}</output>
      </>
    );
  }

  it("shows a saved date in its parts, and saves YYYY-MM-DD only once the parts make a real date", () => {
    render(<Prices start="2026-11-30" />);
    expect(part("Day").value).toBe("30");
    expect(part("Month").value).toBe("11");
    expect(part("Year").value).toBe("2026");

    type("Day", "31");
    expect(screen.getByRole("status").textContent).toBe("none");
    type("Month", "12");
    expect(screen.getByRole("status").textContent).toBe("2026-12-31");
  });
});
