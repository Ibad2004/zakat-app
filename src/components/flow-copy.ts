// Shared text for the setup and wizard screens. SPEC_COPY is from section 6 of
// docs/zakat-design-spec.md. RULE_QUOTES and the sources are taken from
// docs/zakat-rules.md. Tests check both. The step titles and "I have no ..."
// lines other than gold are not given in either document, and neither are most
// labels, hints and messages in the screen and draft files.
import type { StepId } from "@/lib/draft/steps";
import type { RuleRef } from "./RuleLink";

export const SPEC_COPY = {
  "cta.start": "Calculate my zakat",
  "home.privacy": "No signup. Your data stays on this phone.",
  "home.howto": "How zakat is calculated",
  "home.fiqh": "Follows the Hanafi fiqh. Every rule shows its source.",
  "result.due": "Zakat due",
  "result.notdue": "No zakat due. Your net wealth is below the nisab.",
  "result.bank.title": "Your bank cut Rs {x} on 1st Ramadan",
  "result.bank.note": "Scholars differ on this. Ask your scholar which applies to you.",
  "result.disclaimer":
    "Calculated by the Hanafi fiqh. For your own situation, confirm with a scholar.",
  "action.backup": "Save a backup file",
  "gold.question": "Do you have any gold?",
  "gold.help":
    "Include jewellery you wear every day. Enter the gold weight only, without stones.",
  "gold.add": "Add gold item",
  "step.skip.gold": "I have no gold",
  "unit.tola": "Tola",
  "unit.gram": "Gram",
  "unit.masha": "Masha",
} as const;

export const RULE_QUOTES = {
  hawl: "A person's zakat year (hawl) starts on the Hijri date they first owned the nisab, and zakat falls due on the same Hijri date each year.",
  restart:
    "Ups and downs in between do not matter, unless their net wealth falls to zero, which restarts the year.",
  received: "money that came in a month ago (salary, a gift) is included with everything else.",
  weights:
    "The app uses the gram figures given by Darul Uloom Deoband: gold 87.480 g, silver 612.360 g.",
  worn: "The Hanafi school counts worn jewellery; the other three schools do not",
  stones:
    "In stone-set jewellery, the gold or silver in the piece is counted and the stones are not.",
  karat: "Jewellery is valued at the local market price for its own karat (24K, 22K, 21K or 18K)",
  market:
    "Darul Uloom Deoband says the market (shop) rate is the safer choice, and the lower resale (buy-back) rate also fulfils the obligation.",
  cash: "Counted in full",
  bank: "Counted in full, including money received during the year",
  stock: "Business stock (goods bought to sell)",
  lentExpected: "Money lent to others (expected to come back)",
  lentPaying:
    "Counted. The lender may pay each year, or pay for all past years when it is returned. If it is never returned, nothing is owed",
  lentNotExpected: "Nothing is owed on it unless it is repaid",
  sharesTrade: "Shares bought to trade",
  sharesLongTerm:
    "Counted on the zakatable part of the company only (scholars give a formula from the company's accounts). The app counts the full market value unless the user enters the zakatable part",
  bonds: "Prize bonds: confirm counting at face value.",
  plotResale: "Counted. If the intention changes to keeping it, it stops being counted",
  plotValue: "Current market value, not purchase price",
  plotOwnUse: "Plot or property bought to live in, to build a home, or to rent out",
  plotRent: "Not counted (rent received becomes cash and is counted)",
  plotUnclear: "Not counted until it is sold; then the cash is counted",
  committeePaid: "Committee (BC) money paid in, not yet received",
  committeeEarly:
    "If the person has received more from the committee than they have paid in, the difference is a loan they owe, and it is subtracted if it will be paid back within the coming Islamic year.",
  fund: "Provident fund (GP fund) deducted compulsorily and not yet received",
  fundRule:
    "Not counted until received. Any part the employee chose to have deducted is counted every year",
  debtsNow: "Unpaid bills, money borrowed from a friend that is due, overdue rent or fees.",
  debtsInstalments:
    "For a house loan, car financing or any debt paid in instalments, only the instalments due in the coming Islamic year are subtracted, not the whole remaining loan, whether or not the lender is asking for payment now.",
  mahr: "The classical books differ on whether an unpaid deferred mahr reduces zakat, so the app does not subtract it and refers the user to a scholar (section 9).",
  bankFacts:
    "Under the Zakat and Ushr Ordinance 1980, banks deduct 2.5% on 1st Ramadan from savings and profit-and-loss sharing accounts whose balance is at or above a government nisab; current accounts are not deducted.",
  bankDiffer:
    "Does the bank's deduction count as zakat paid? The scholars differ, so the app does not decide.",
  // Section 1, and Rules 2.1 and 2.7, for the summary of the zakat date.
  fullYear:
    "Zakat is due only if a person owns at least the nisab, beyond their debts and basic needs, for one full Islamic (Hijri) year.",
  sameDate: "zakat falls due on the same Hijri date each year",
  missedYears:
    "For past unpaid years, each year is valued at that year's due-date price, and each year's zakat is subtracted from the wealth before calculating the next year.",
  currentYearOnly: "The first app release covers the current year only.",
} as const;

export interface Source {
  name: string;
  url: string;
}

const HAWL_SOURCE: Source = {
  name: "Darul Uloom Deoband, fatwa 948/696/L=1431",
  url: "https://islamqa.org/hanafi/darulifta-deoband/109078/how-do-we-calculate-the-adjusted-amount-of-zakat-for-19-tola-gold-since-17-02-2002/",
};

const JEWELLERY_SOURCE: Source = {
  name: "Jamia Binoria",
  url: "https://islamqa.org/hanafi/jamia-binoria/233312/how-should-i-give-zakat-on-my-jewellery/",
};

const STONES_SOURCE: Source = {
  name: 'Darul Ifta Birmingham, "Zakat on metals"',
  url: "https://islamqa.org/hanafi/daruliftaa-birmingham/135950/zakat-on-metals/",
};

export const SOURCES = { hawl: HAWL_SOURCE };

const source = (name: string, url: string): Source => ({ name, url });

const PLOT_BINORIA = source(
  "Jamia Binoria",
  "https://islamqa.org/hanafi/jamia-binoria/252060/do-i-have-to-pay-zakat-on-land-purchased-for-future-construction-and-renting/",
);

const COMMITTEE_SOURCE = source(
  "National Zakat Foundation, Mufti Billal Omarjee",
  "https://nzf.org.uk/knowledge/zakat-and-committee-money/",
);

export interface Why {
  /**
   * The rules, sections or table rows in docs/zakat-rules.md that the quotes
   * come from. Each is a link to that exact place on the Rules & Sources page.
   */
  rules: RuleRef[];
  quotes: string[];
  sources: Source[];
}

/** The "Why?" note on the zakat date screen. */
export const SETUP_WHY: Why = {
  rules: [{ rule: "2.1" }, { rule: "2.2" }],
  quotes: [RULE_QUOTES.hawl, RULE_QUOTES.restart],
  sources: [SOURCES.hawl],
};

export const STEP_COPY: Record<StepId, { title: string; skip?: string; why: Why }> = {
  cash: {
    title: "How much cash do you have?",
    skip: "I have no cash",
    why: {
      rules: [{ rule: "3", row: "Cash at home" }],
      quotes: [RULE_QUOTES.cash],
      sources: [
        {
          name: "Deoband, fatwa 982/982/M=1431",
          url: "https://islamqa.org/hanafi/darulifta-deoband/24149/how-is-zakat-calculated-2/",
        },
      ],
    },
  },
  bank: {
    title: "What are your bank balances?",
    skip: "I have no bank balance",
    why: {
      rules: [{ rule: "3", row: "Bank balances (all accounts, savings and current)" }, { rule: "2.3" }],
      quotes: [RULE_QUOTES.bank, RULE_QUOTES.received],
      sources: [{ name: "Deoband, fatwa 1367/271=TL/1429", url: "https://islamqa.org/hanafi/darulifta-deoband/24910/calculate-zakaat-on-day-of-calculation-or-min-balance-in-lunar-year/" }],
    },
  },
  gold: {
    title: SPEC_COPY["gold.question"],
    skip: SPEC_COPY["step.skip.gold"],
    why: {
      rules: [
        { rule: "3", row: "Gold and silver, including jewellery worn every day" },
        { rule: "4" },
        { rule: "1.3" },
      ],
      quotes: [RULE_QUOTES.worn, RULE_QUOTES.stones, RULE_QUOTES.weights],
      sources: [JEWELLERY_SOURCE, STONES_SOURCE],
    },
  },
  silver: {
    title: "Do you have any silver?",
    skip: "I have no silver",
    why: {
      rules: [{ rule: "3", row: "Gold and silver, including jewellery worn every day" }, { rule: "4" }],
      quotes: [RULE_QUOTES.worn, RULE_QUOTES.stones],
      sources: [JEWELLERY_SOURCE, STONES_SOURCE],
    },
  },
  "business-stock": {
    title: "Do you have any business stock?",
    skip: "I have no business stock",
    why: {
      rules: [{ rule: "3", row: "Business stock (goods bought to sell)" }],
      quotes: [RULE_QUOTES.stock],
      sources: [
        {
          name: "Deoband, citing Alamgiri 1:198",
          url: "https://islamqa.org/hanafi/darulifta-deoband/25909/do-we-pay-zaakat-on-current-or-old-prices-of-gold-silver/",
        },
      ],
    },
  },
  "money-owed": {
    title: "Does anyone owe you money?",
    skip: "I have no money owed to me",
    why: {
      rules: [
        { rule: "3", row: "Money lent to others (expected to come back)" },
        { rule: "4", row: "Money lent that the lender does not expect back" },
      ],
      quotes: [RULE_QUOTES.lentExpected, RULE_QUOTES.lentPaying, RULE_QUOTES.lentNotExpected],
      sources: [
        source("Deoband, fatwa 1087/1066/N=11/1438", "https://islamqa.org/hanafi/darulifta-deoband/137076/how-should-zakah-be-applied-to-loans-given-to-friends-and-family-without-fixed-repayment-dates/"),
        source(
          "Shaykh Faraz Khan, citing al-Bahr al-Ra'iq",
          "https://seekersguidance.org/answers/hanafi-fiqh/how-do-i-pay-zakat-on-money-i-lent-out/",
        ),
      ],
    },
  },
  shares: {
    title: "Do you have any shares or prize bonds?",
    skip: "I have no shares or prize bonds",
    why: {
      rules: [
        { rule: "3", row: "Shares bought to trade" },
        { rule: "3", row: "Shares held long term for dividends" },
        { rule: "3", row: "Prize bonds" },
        { rule: "9" },
      ],
      quotes: [RULE_QUOTES.sharesTrade, RULE_QUOTES.sharesLongTerm, RULE_QUOTES.bonds],
      sources: [
        source("Darul Iftaa", "https://islamqa.org/hanafi/daruliftaa/8498/zakat-on-shares/"),
        source(
          "Mathabah",
          "https://islamqa.org/hanafi/mathabah/133868/zakah-for-stocks-shares-rrsps-and-resps/",
        ),
        source(
          "Jamia Binoria",
          "https://islamqa.org/hanafi/jamia-binoria/233474/how-much-zakat-do-i-have-to-pay-on-them/",
        ),
      ],
    },
  },
  plots: {
    title: "Do you have any plots or property?",
    skip: "I have no plots or property",
    why: {
      rules: [
        { rule: "3", row: "Plot or property bought with a firm intention to resell" },
        { rule: "4", row: "Plot or property bought to live in, to build a home, or to rent out" },
        { rule: "4", row: "Plot bought with no clear intention to resell" },
      ],
      quotes: [
        RULE_QUOTES.plotResale,
        RULE_QUOTES.plotValue,
        RULE_QUOTES.plotOwnUse,
        RULE_QUOTES.plotRent,
        RULE_QUOTES.plotUnclear,
      ],
      sources: [
        PLOT_BINORIA,
        source("Darul Ifta Birmingham, citing Ahsan al-Fatawa 4:299", "https://islamqa.org/hanafi/daruliftaa-birmingham/87014/zakat-on-a-plot-of-land/"),
        source("Deoband, fatwa 1246/1070/D=10/1439", "https://islamqa.org/hanafi/darulifta-deoband/138132/is-zakah-applicable-on-plots-purchased-with-different-intentions-sold-after-a-few-years/"),
      ],
    },
  },
  committee: {
    title: "Are you in a committee (BC)?",
    skip: "I have no committee (BC)",
    why: {
      rules: [{ rule: "3", row: "Committee (BC) money paid in, not yet received" }, { rule: "5.3" }],
      quotes: [RULE_QUOTES.committeePaid, RULE_QUOTES.committeeEarly],
      sources: [COMMITTEE_SOURCE],
    },
  },
  "provident-fund": {
    title: "Do you have a provident fund?",
    skip: "I have no provident fund",
    why: {
      rules: [{ rule: "4", row: "Provident fund (GP fund) deducted compulsorily and not yet received" }],
      quotes: [RULE_QUOTES.fund, RULE_QUOTES.fundRule],
      sources: [
        source("Deoband, fatwa 1740/D=247K=1430", "https://islamqa.org/hanafi/darulifta-deoband/26346/do-i-need-to-pay-zakat-on-provident-fund-pf-even-if-i-don-t-have-the-amount-yet/"),
        source("Deoband, fatwa 1721/263=TB/1429", "https://islamqa.org/hanafi/darulifta-deoband/27626/what-s-epf-calculated-at-jakat-compulsory-deduction-more-details-on-jakat/"),
      ],
    },
  },
  debts: {
    title: "Do you owe any money?",
    skip: "I have no debts",
    why: {
      rules: [{ rule: "5.1" }, { rule: "5.2" }, { rule: "5.4" }],
      quotes: [RULE_QUOTES.debtsNow, RULE_QUOTES.debtsInstalments, RULE_QUOTES.mahr],
      sources: [
        source(
          "Darul Ifta Birmingham, citing Radd al-Muhtar 3:218",
          "https://islamqa.org/hanafi/daruliftaa-birmingham/171280/the-ruling-of-giving-zakaat-on-debt-instalments/",
        ),
        source(
          "Mufti Ismail Moosa, citing Bada'i al-Sana'i 2:90",
          "https://islamqa.org/hanafi/fatwaa-dot-com/157675/how-to-deduct-debts-when-calculating-zakat/",
        ),
      ],
    },
  },
  "bank-deduction": {
    title: "Did your bank deduct zakat on 1st Ramadan?",
    skip: "I have no bank deduction",
    why: {
      rules: [{ rule: "6" }],
      quotes: [RULE_QUOTES.bankFacts, RULE_QUOTES.bankDiffer],
      sources: [
        source("Allied Bank", "https://www.abl.com/zakat-on-bank-deposits-pakistan/"),
        source("Dawn, 6 May 2020", "https://www.dawn.com/news/1554925"),
        source("UMT Law and Policy Review", "https://journals.umt.edu.pk/index.php/lpr/article/download/4952/2563"),
      ],
    },
  },
  prices: {
    title: "Gold and silver prices",
    why: {
      rules: [{ rule: "2.6" }, { rule: "2.5" }],
      quotes: [RULE_QUOTES.karat, RULE_QUOTES.market],
      sources: [
        {
          name: "Darul Uloom Deoband, fatwa 1091/953/D=9/1439",
          url: "https://islamqa.org/hanafi/darulifta-deoband/138121/how-do-gold-rates-and-selling-price-affect-when-calculating-the-value-of-gold/",
        },
      ],
    },
  },
};

export const CALENDAR_MISSING =
  "Your browser does not have the Umm al-Qura calendar, so the Gregorian date cannot be shown and the price date cannot be checked against your zakat date. Check both yourself, or use an up-to-date browser.";

/** The steps in section 7 of the rules, word for word. */
export const HOW_STEPS = [
  "Add up everything counted (section 3), each valued on the calculation day.",
  "Subtract debts (section 5). The result is net wealth.",
  "Only gold and nothing else zakatable? Compare with the gold nisab (87.48 g). Otherwise compare with the silver nisab (612.36 g). (Rules 1.1, 1.2)",
  "Net wealth below the nisab: no zakat due this year.",
  "At or above the nisab: zakat = 2.5% of the whole net wealth (Rule 1.4).",
  "Show the result with and without the bank deduction (section 6).",
];
