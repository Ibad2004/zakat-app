// An engine input that holds nothing. The screens use it to read the engine's
// wording for the open points before there is a calculation.
import type { ZakatInput } from "../zakat/types";

export const emptyEngineInput = (): ZakatInput => ({
  zakatDate: { year: 1448, month: 1, day: 1 },
  wealthFellToZeroSinceYearStart: false,
  rates: {
    goldPerGramPaisas: {},
    silverPerGramPaisas: 1,
    kind: "market",
    source: "user",
    date: "",
  },
  cashPaisas: 0,
  bankBalances: [],
  gold: [],
  silverGrams: 0,
  businessStock: [],
  moneyOwedToThem: [],
  shares: [],
  prizeBonds: [],
  plots: [],
  committees: [],
  providentFunds: [],
  otherItems: [],
  debts: { shortTerm: [], longTerm: [], deferredMahrPaisas: 0 },
  bankDeductionPaisas: 0,
});
