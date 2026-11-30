// Shared text for the setup and wizard screens. SPEC_COPY is from section 6 of
// docs/zakat-design-spec.md. RULE_QUOTES and the sources are taken from
// docs/zakat-rules.md. Tests check both. The step titles and "I have no ..."
// lines other than gold are not given in either document, and neither are most
// labels, hints and messages in the screen and draft files.
import type { StepId } from "@/lib/draft/steps";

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

export interface Why {
  /** Rule or section number in docs/zakat-rules.md. */
  rule: string;
  quotes: string[];
  sources: Source[];
}

export const STEP_COPY: Record<StepId, { title: string; skip?: string; why: Why }> = {
  cash: {
    title: "How much cash do you have?",
    skip: "I have no cash",
    why: {
      rule: "3",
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
      rule: "2.3",
      quotes: [RULE_QUOTES.bank, RULE_QUOTES.received],
      sources: [{ name: "Deoband, fatwa 1367/271=TL/1429", url: "https://islamqa.org/?p=24910" }],
    },
  },
  gold: {
    title: SPEC_COPY["gold.question"],
    skip: SPEC_COPY["step.skip.gold"],
    why: {
      rule: "3",
      quotes: [RULE_QUOTES.worn, RULE_QUOTES.stones, RULE_QUOTES.weights],
      sources: [JEWELLERY_SOURCE, STONES_SOURCE],
    },
  },
  silver: {
    title: "Do you have any silver?",
    skip: "I have no silver",
    why: {
      rule: "3",
      quotes: [RULE_QUOTES.worn, RULE_QUOTES.stones],
      sources: [JEWELLERY_SOURCE, STONES_SOURCE],
    },
  },
  "business-stock": {
    title: "Do you have any business stock?",
    skip: "I have no business stock",
    why: {
      rule: "3",
      quotes: [RULE_QUOTES.stock],
      sources: [
        {
          name: "Deoband, citing Alamgiri 1:198",
          url: "https://islamqa.org/hanafi/darulifta-deoband/25909/do-we-pay-zaakat-on-current-or-old-prices-of-gold-silver/",
        },
      ],
    },
  },
  prices: {
    title: "Gold and silver prices",
    why: {
      rule: "2.5",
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
