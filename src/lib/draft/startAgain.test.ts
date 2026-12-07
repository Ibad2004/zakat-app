// Start again keeps the zakat date and clears the money answers and the prices.
import { describe, expect, it } from "vitest";
import { syncDates } from "./calendar";
import { emptyDraft } from "./draft";
import { DATE_FIELDS, startAgain } from "./startAgain";
import { confirmPrices, exampleDraft } from "./test-helpers";

describe("Start again", () => {
  const before = () =>
    confirmPrices(
      exampleDraft({
        owned: { cash: true, bank: true, gold: true, debts: true },
        dueDebts: [{ id: 50, name: "Shop", amount: "20,000" }],
        parked: { plots: { plots: [] } },
        moreShown: true,
        nextId: 51,
      }),
    );

  it("keeps every part of the zakat date", () => {
    const old = syncDates(
      exampleDraft({ dateChoice: "first-owned", firstOwnedDate: { day: "10", month: "3", year: "1446" } }),
      "2026-12-04",
    );
    const fresh = startAgain(old);
    for (const field of DATE_FIELDS) expect(fresh[field], field).toEqual(old[field]);
  });

  it("clears the answers, the ticks and the prices", () => {
    const fresh = startAgain(before(), new Date("2026-12-01T10:00:00Z"));
    const empty = emptyDraft();
    expect(fresh).toEqual({
      ...empty,
      ...Object.fromEntries(DATE_FIELDS.map((field) => [field, before()[field]])),
      person: before().person,
      nextId: 51,
      lastChanged: "2026-12-01T10:00:00.000Z",
    });
    expect(fresh.prices).toEqual(empty.prices);
    expect(fresh.owned).toBeNull();
  });
});
