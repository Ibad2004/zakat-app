// The open points for the scholar (section 9) and the notes shown with a result.
// Every open point is reported on every result, with what was applied.
import { committeeExcessPaisas } from "./debts";
import type { Note, OpenPoint, Options, ZakatInput } from "./types";

const LONG_TERM_APPLIED = {
  "one-year": "One Islamic year of instalments (the default, Rule 5.2).",
  "next-instalment": "Only the next instalment (chosen in the settings; the default is one year).",
  "full-outstanding": "The full outstanding debt (chosen in the settings; the default is one year).",
} as const;

export function listOpenPoints(input: ZakatInput, options: Options): OpenPoint[] {
  const longTermShares = input.shares.filter((s) => s.purpose === "long-term");

  return [
    {
      id: "bank-deduction",
      ruleId: "6",
      question: "Does zakat deducted by the bank on 1st Ramadan count as zakat paid?",
      applied: "Not decided. Both results are shown.",
      affectsThisResult: input.bankDeductionPaisas > 0,
    },
    {
      id: "price-day",
      ruleId: "2.4",
      question: "The price on the due date, or on the day of payment?",
      applied: `The single-day prices supplied for the calculation, dated ${input.rates.date}. Calculate on your zakat date and pay soon after.`,
      // The nisab itself is valued at the day's price.
      affectsThisResult: true,
    },
    {
      id: "long-term-debts",
      ruleId: "5.2",
      question: "One year of instalments, only the next instalment, or the full debt?",
      applied: LONG_TERM_APPLIED[options.longTermDebtMethod],
      affectsThisResult: input.debts.longTerm.length > 0,
    },
    {
      id: "deferred-mahr",
      ruleId: "5.4",
      question: "Should an unpaid deferred mahr reduce the husband's zakat?",
      applied: "Not subtracted. Ask a scholar.",
      affectsThisResult: input.debts.deferredMahrPaisas > 0,
    },
    {
      id: "long-term-shares",
      ruleId: "3",
      question: "Full market value, or the company's zakatable share?",
      applied:
        "The full market value, unless you entered the zakatable part of a long-term holding.",
      affectsThisResult: longTermShares.length > 0,
    },
    {
      id: "money-lent",
      ruleId: "3",
      question: "Pay every year by default, with paying when the money comes back as the option?",
      applied:
        "Money expected back is counted this year. The doc also allows paying for all past years when it is returned; the app does not work out that later amount.",
      affectsThisResult: input.moneyOwedToThem.some((m) => m.expectation === "strong"),
    },
    {
      id: "committee",
      ruleId: "5.3",
      question: "Are the committee (BC) rules, which come from a UK source, confirmed?",
      applied:
        "Paid in and not received is counted. An excess received is subtracted if it will be repaid within the coming Islamic year.",
      affectsThisResult: input.committees.some(
        (c) => c.receivedPaisas === 0 || committeeExcessPaisas(c) > 0,
      ),
    },
    {
      id: "prize-bonds",
      ruleId: "3",
      question: "Are prize bonds counted at face value?",
      applied: "Counted at face value.",
      affectsThisResult: input.prizeBonds.length > 0,
    },
    {
      id: "overall-review",
      ruleId: "9",
      question: "Has a scholar read and signed off every rule in sections 1 to 8?",
      applied: "Not yet. The rules are a draft.",
      affectsThisResult: true,
    },
  ];
}

export function listNotes(input: ZakatInput): Note[] {
  const notes: Note[] = [
    {
      ruleId: "8",
      message:
        "This calculation follows the Hanafi rules only. For your own situation, confirm with a scholar.",
    },
    {
      ruleId: "2.1",
      message:
        "The zakat year is Hijri and falls due on the same Hijri date each year. This calculation takes it that you had the nisab when the year started.",
    },
    {
      ruleId: "2.4",
      message:
        "The price of a single day is used, never a yearly average: an average can come out lower than the day's price. You may give more than the obligation as extra charity.",
    },
    {
      ruleId: "2.5",
      message:
        input.rates.kind === "market"
          ? "The market rate is used."
          : "You chose the buy-back rate. It fulfils the obligation, but the market rate is the safer choice.",
    },
  ];

  if (input.gold.length > 0 || input.silverGrams > 0) {
    notes.push({
      ruleId: "4",
      message: "Enter the weight of the metal only. Stones set in jewellery are not counted.",
    });
  }
  if (input.moneyOwedToThem.some((m) => m.expectation === "strong")) {
    notes.push({
      ruleId: "3",
      message:
        "For money expected back, you may pay each year, or pay for all past years when it is returned. If it is never returned, nothing is owed on it.",
    });
  }
  if (input.debts.deferredMahrPaisas > 0) {
    notes.push({
      ruleId: "5.4",
      message: "Deferred mahr has not been subtracted. Ask a scholar.",
    });
  }
  return notes;
}
