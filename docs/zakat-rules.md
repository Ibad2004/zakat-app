# Zakat Rules (Hanafi) — with Sources

Draft, 30 Nov 2026. These are the rules the zakat app follows. They follow the Hanafi fiqh, each rule names its source, and nothing is added from our own opinion. Status: draft, to be checked by a qualified mufti before launch.

## 1. Nisab (the minimum)

Zakat is due only if a person owns at least the nisab, beyond their debts and basic needs, for one full Islamic (Hijri) year.

| Standard | Weight | When it applies |
| --- | --- | --- |
| Gold | 7.5 tola = 87.48 g | Only when the person owns gold and nothing else zakatable |
| Silver | 52.5 tola = 612.36 g | When the person owns only silver, **or any mix** of gold, silver, cash, bank money, trade stock or money owed to them |

**Rule 1.1, mixed wealth uses the silver nisab.** If a person has gold plus any cash, silver, trade goods or money owed to them, all of it is added together by value and compared with the value of 52.5 tola of silver. This is the case for almost every user, because nearly everyone has some cash. Sources: [Jamia Binoria](https://islamqa.org/hanafi/jamia-binoria/233664/should-zakat-be-according-to-the-nisab-of-gold-or-the-nisab-of-silver/), [Darul Uloom Deoband, fatwa 5/8=L/1429](https://islamqa.org/hanafi/darulifta-deoband/26392/what-is-the-masla-of-zakat/).

**Rule 1.2, gold only uses the gold nisab.** Example from Jamia Binoria: a woman with 6.5 tola of gold and nothing else owes no zakat; if she also has any cash or silver and the total reaches the silver nisab, she owes 2.5%. Source: [Jamia Binoria](https://islamqa.org/hanafi/jamia-binoria/233775/my-mother-has-6-5-tola-of-gold%D8%8C-is-zakat-obligatory-upon-her/).

**Rule 1.3, weights.** The app uses the gram figures given by Darul Uloom Deoband: gold 87.480 g, silver 612.360 g. Source: [Darul Uloom Deoband, fatwa 1758/B=399/TB=1433](https://islamqa.org/hanafi/darulifta-deoband/78605/how-much-is-one-tola-how-is-zakah-calculated-on-gold-silver-and-currency-is-zakah-due-on-ppf-payments/).

**Rule 1.4, the rate.** Zakat is 2.5% (one fortieth) of the total zakatable wealth, not only of the part above nisab.

## 2. Zakat date and which price to use

**Rule 2.1, the zakat year is Hijri.** A person's zakat year (hawl) starts on the Hijri date they first owned the nisab, and zakat falls due on the same Hijri date each year. Source: [Darul Uloom Deoband, fatwa 948/696/L=1431](https://islamqa.org/hanafi/darulifta-deoband/109078/how-do-we-calculate-the-adjusted-amount-of-zakat-for-19-tola-gold-since-17-02-2002/).

**Rule 2.2, only the start and the end of the year matter.** If the person has the nisab on the first day and on the last day, zakat is due on what they own on the last day. Ups and downs in between do not matter, unless their net wealth falls to zero, which restarts the year. Sources: [Darul Uloom Deoband, fatwa 1367/271=TL/1429](https://islamqa.org/hanafi/darulifta-deoband/24910/calculate-zakaat-on-day-of-calculation-or-min-balance-in-lunar-year/), [Shaykh Faraz Rabbani](https://islamqa.org/hanafi/qibla-hanafi/35021/when-is-zakat-due/).

**Rule 2.3, money received during the year counts.** Because zakat is due on what the person owns on the due date, money that came in a month ago (salary, a gift) is included with everything else. Source: the same Deoband fatwa, "you will have to give zakah on the amount left in your account".

**Rule 2.4, use the current price, not a yearly average.** Within the Hanafi school there are two views on the exact day: Imam Abu Hanifa takes the value on the day zakat becomes due; his students Abu Yusuf and Muhammad take the value on the day it is paid. Darul Uloom Deoband follows the due-date view, quoting Fatawa Alamgiri (1:198). Fatawa Uthmani (vol. 2, p. 50) calls the payment-day view the more apparent one. Both use a single day's market price, never an average. Sources: [Darul Uloom Deoband, fatwa 58/59=L/1429](https://islamqa.org/hanafi/darulifta-deoband/25909/do-we-pay-zaakat-on-current-or-old-prices-of-gold-silver/), [Askimam, citing Fatawa Uthmani, Bada'i al-Sana'i and Radd al-Muhtar](https://islamqa.org/hanafi/askimam/19225/valuing-gold-for-zakat-calculation-average-price-or-period-end-price/), [Jamia Binoria](https://islamqa.org/hanafi/jamia-binoria/233777/one-must-give-zakat-on-gold-based-on-the-current-market-rate/).

**What the app does:** it uses the rate on the day of calculation, and asks the user to calculate on their zakat date and pay soon after, so both views give nearly the same number. Which view to show as the default is listed for the scholar in section 9.

> **About the yearly average:** this exact question was answered in Fatawa Uthmani. The average is usually chosen out of caution, but when prices fall and then recover it can come out **lower** than the day's price, so it is not a reliable method. Paying more than the obligation is allowed as extra charity, but the app calculates the obligation on the day's price. Source: [Askimam, "Average price or period end price"](https://islamqa.org/hanafi/askimam/19225/valuing-gold-for-zakat-calculation-average-price-or-period-end-price/).

**Rule 2.5, which market price.** The price is what the gold would sell for in the local market on the due date. Darul Uloom Deoband says the market (shop) rate is the safer choice, and the lower resale (buy-back) rate also fulfils the obligation. The app uses the market rate by default and lets the user enter a buy-back rate. Sources: [Darul Uloom Deoband, fatwa 1091/953/D=9/1439](https://islamqa.org/hanafi/darulifta-deoband/138121/how-do-gold-rates-and-selling-price-affect-when-calculating-the-value-of-gold/), [Shaykh Faraz Rabbani, citing Radd al-Muhtar](https://seekersguidance.org/answers/hanafi-fiqh/may-i-use-the-lower-jeweler-buyback-price-when-calculating-zakat-on-gold/).

**Rule 2.6, karat.** Jewellery is valued at the local market price for its own karat (24K, 22K, 21K or 18K), following Rule 2.5.

**Rule 2.7, missed years.** For past unpaid years, each year is valued at that year's due-date price, and each year's zakat is subtracted from the wealth before calculating the next year. Sources: [Darul Uloom Deoband, fatwa 118/90=H/1429](https://islamqa.org/hanafi/darulifta-deoband/25698/what-is-the-best-way-to-calculate-gold-zakat-for-someone-who-has-not-paid-it-in-two-years/), [Darul Uloom Deoband on per-year prices](https://islamqa.org/hanafi/darulifta-deoband/109078/how-do-we-calculate-the-adjusted-amount-of-zakat-for-19-tola-gold-since-17-02-2002/). The first app release covers the current year only.

## 3. What is counted

Each asset is valued on the calculation day (Rule 2.4). Zakat is due from each person on what that person owns, so a wife's jewellery is counted in her own calculation, not her husband's.

| Asset | Rule | Value used | Source |
| --- | --- | --- | --- |
| Cash at home | Counted in full | Amount held | [Deoband, fatwa 982/982/M=1431](https://islamqa.org/hanafi/darulifta-deoband/24149/how-is-zakat-calculated-2/) |
| Bank balances (all accounts, savings and current) | Counted in full, including money received during the year | Balance on the day | [Deoband, fatwa 1367/271=TL/1429](https://islamqa.org/hanafi/darulifta-deoband/24910/calculate-zakaat-on-day-of-calculation-or-min-balance-in-lunar-year/) |
| Gold and silver, including jewellery worn every day | Counted. The Hanafi school counts worn jewellery; the other three schools do not | Market price for its karat (Rules 2.5, 2.6) | [Qibla](https://islamqa.org/hanafi/qibla-hanafi/35805/how-does-a-wife-who-has-no-source-of-income-pay-zakat-on-her-jewelry/), [Council of Ulama](https://islamqa.org/hanafi/councilofulama/242421/zakaat-on-jewellery-4/), [Jamia Binoria](https://islamqa.org/hanafi/jamia-binoria/233312/how-should-i-give-zakat-on-my-jewellery/) |
| Business stock (goods bought to sell) | Counted | Market value on the day | [Deoband, citing Alamgiri 1:198](https://islamqa.org/hanafi/darulifta-deoband/25909/do-we-pay-zaakat-on-current-or-old-prices-of-gold-silver/) |
| Money lent to others (expected to come back) | Counted. The lender may pay each year, or pay for all past years when it is returned. If it is never returned, nothing is owed | Amount owed | [Deoband, fatwa 1087/1066/N=11/1438](https://islamqa.org/hanafi/darulifta-deoband/137076/how-should-zakah-be-applied-to-loans-given-to-friends-and-family-without-fixed-repayment-dates/), [Shaykh Faraz Khan, citing al-Bahr al-Ra'iq](https://seekersguidance.org/answers/hanafi-fiqh/how-do-i-pay-zakat-on-money-i-lent-out/) |
| Plot or property bought **with a firm intention to resell** | Counted. If the intention changes to keeping it, it stops being counted | Current market value, not purchase price | [Jamia Binoria](https://islamqa.org/hanafi/jamia-binoria/252060/do-i-have-to-pay-zakat-on-land-purchased-for-future-construction-and-renting/), [Darul Ifta Birmingham, citing Ahsan al-Fatawa 4:299](https://islamqa.org/hanafi/daruliftaa-birmingham/87014/zakat-on-a-plot-of-land/), [Deoband, fatwa 1246/1070/D=10/1439](https://islamqa.org/hanafi/darulifta-deoband/138132/is-zakah-applicable-on-plots-purchased-with-different-intentions-sold-after-a-few-years/) |
| Committee (BC) money paid in, not yet received | Counted | Total paid in so far | [National Zakat Foundation, Mufti Billal Omarjee](https://nzf.org.uk/knowledge/zakat-and-committee-money/) |
| Prize bonds | Counted | Face value | [Jamia Binoria](https://islamqa.org/hanafi/jamia-binoria/233474/how-much-zakat-do-i-have-to-pay-on-them/) |
| Shares bought to trade | Counted | Market value | [Darul Iftaa](https://islamqa.org/hanafi/daruliftaa/8498/zakat-on-shares/) |
| Shares held long term for dividends | Counted on the zakatable part of the company only (scholars give a formula from the company's accounts). The app counts the full market value unless the user enters the zakatable part | See section 9 | [Darul Iftaa](https://islamqa.org/hanafi/daruliftaa/8498/zakat-on-shares/), [Mathabah](https://islamqa.org/hanafi/mathabah/133868/zakah-for-stocks-shares-rrsps-and-resps/) |

## 4. What is not counted

| Item | Rule | Source |
| --- | --- | --- |
| The house you live in, your car, clothes, furniture, utensils, household appliances | Not counted: personal-use items | [Darul Fiqh, Zakat FAQs](https://islamqa.org/hanafi/darulfiqh/156510/zakat-faqs/), [Darul Fiqh, property](https://islamqa.org/hanafi/darulfiqh/21868/do-i-have-to-pay-zakat-on-my-property/) |
| Phone, laptop, TV and similar personal equipment | Not counted, however expensive | [Deoband, fatwa 1133/1212/L=11/1437](https://islamqa.org/hanafi/darulifta-deoband/111051/is-zakah-applicable-on-smartphones-laptops-etc/) |
| Diamonds, precious stones, platinum | Not counted unless bought to trade | [Deoband, fatwa 699/504/L=1432](https://islamqa.org/hanafi/darulifta-deoband/25057/is-there-a-zakat-on-diamonds-or-other-precious-stones/), [Deoband, fatwa 2512/2066=B/1429](https://islamqa.org/hanafi/darulifta-deoband/25635/is-it-obligatory-to-pay-zakat-on-platinum-jewellery-and-valuable-stones/) |
| Plot or property bought to live in, to build a home, or to rent out | Not counted (rent received becomes cash and is counted) | [Jamia Binoria](https://islamqa.org/hanafi/jamia-binoria/252060/do-i-have-to-pay-zakat-on-land-purchased-for-future-construction-and-renting/), [Albalagh](https://islamqa.org/hanafi/albalagh/22157/zakat-on-land/) |
| Plot bought with no clear intention to resell | Not counted until it is sold; then the cash is counted | [Deoband, fatwa 1246/1070/D=10/1439](https://islamqa.org/hanafi/darulifta-deoband/138132/is-zakah-applicable-on-plots-purchased-with-different-intentions-sold-after-a-few-years/) |
| Provident fund (GP fund) deducted compulsorily and not yet received | Not counted until received. Any part the employee chose to have deducted is counted every year | [Deoband, fatwa 1740/D=247K=1430](https://islamqa.org/hanafi/darulifta-deoband/26346/do-i-need-to-pay-zakat-on-provident-fund-pf-even-if-i-don-t-have-the-amount-yet/), [Deoband, fatwa 1721/263=TB/1429](https://islamqa.org/hanafi/darulifta-deoband/27626/what-s-epf-calculated-at-jakat-compulsory-deduction-more-details-on-jakat/) |
| Money lent that the lender does not expect back | Nothing is owed on it unless it is repaid | [Shaykh Faraz Khan](https://seekersguidance.org/answers/hanafi-fiqh/how-do-i-pay-zakat-on-money-i-lent-out/) |

In stone-set jewellery, the gold or silver in the piece is counted and the stones are not. The user enters the gold weight only. Source: [Darul Ifta Birmingham, "Zakat on metals"](https://islamqa.org/hanafi/daruliftaa-birmingham/135950/zakat-on-metals/).

## 5. Debts: what may be subtracted

Debts the person owes reduce their zakatable wealth, because a person is counted as owning nisab only beyond their debts. Source: [Darul Uloom Deoband, fatwa 44/44/M=1433](https://islamqa.org/hanafi/darulifta-deoband/27372/how-much-money-do-i-need-to-have-in-my-account-to-be-sahib-e-nisab/), and Radd al-Muhtar (3:218) as cited by Darul Ifta Birmingham.

**Rule 5.1, debts due now are subtracted in full.** Unpaid bills, money borrowed from a friend that is due, overdue rent or fees.

**Rule 5.2, long-term debts with instalments: subtract only one year's instalments.** For a house loan, car financing or any debt paid in instalments, only the instalments due in the coming Islamic year are subtracted, not the whole remaining loan, whether or not the lender is asking for payment now. Sources: [Darul Ifta Birmingham, citing Radd al-Muhtar 3:218](https://islamqa.org/hanafi/daruliftaa-birmingham/171280/the-ruling-of-giving-zakaat-on-debt-instalments/), [Mufti Ismail Moosa, citing Bada'i al-Sana'i 2:90](https://islamqa.org/hanafi/fatwaa-dot-com/157675/how-to-deduct-debts-when-calculating-zakat/).

> Some Hanafi muftis allow subtracting only the next single instalment, and at least one allows the full outstanding debt. The app uses the one-year rule and lists this for the scholar in section 9. Sources: [SeekersGuidance](https://seekersguidance.org/answers/hanafi-fiqh/can-i-deduct-up-to-a-year-worth-of-long-term-debt-payments-when-calculating-zakat/), [Mufti Ebrahim Salejee](https://muftionline.co.za/node/36833).

**Rule 5.3, committee (BC) received early.** If the person has received more from the committee than they have paid in, the difference is a loan they owe, and it is subtracted if it will be paid back within the coming Islamic year. Source: [National Zakat Foundation, Mufti Billal Omarjee](https://nzf.org.uk/knowledge/zakat-and-committee-money/).

**Rule 5.4, deferred mahr is not handled by the app.** The classical books differ on whether an unpaid deferred mahr reduces zakat, so the app does not subtract it and refers the user to a scholar (section 9). Source: [Mufti Ismail Moosa, citing Fatawa Hindiyya 1:173 and al-Ikhtiyar 1:107](https://islamqa.org/hanafi/fatwaa-dot-com/157675/how-to-deduct-debts-when-calculating-zakat/).

**Rule 5.5, zakat already due and unpaid** from past years is itself a debt. The first release covers the current year only (Rule 2.7).

## 6. Bank deduction on 1st Ramadan

**The facts.** Under the Zakat and Ushr Ordinance 1980, banks deduct 2.5% on 1st Ramadan from savings and profit-and-loss sharing accounts whose balance is at or above a government nisab; current accounts are not deducted. The government figure for 2026 was Rs 503,529. People can stop the deduction by submitting the CZ-50 declaration before 1st Ramadan. Sources: [Allied Bank](https://www.abl.com/zakat-on-bank-deposits-pakistan/), [Daily Pakistan](https://en.dailypakistan.com.pk/17-Feb-2026/nisab-for-zakat-deduction-from-bank-accounts-announced-for-ramadan-2026), [ARY News](https://arynews.tv/banks-deduct-zakat).

**The government figure is not the Shariah nisab.** It only decides whether the bank deducts. Whether a person owes zakat is decided by Rule 1.1; the app never uses the government figure for that.

**Does the bank's deduction count as zakat paid? The scholars differ, so the app does not decide.** In his 2020 opinion to the Supreme Court, Mufti Taqi Usmani noted that some ulema hold that deduction at source is not allowed in Shariah and does not fulfil the obligation; a law journal summarising that opinion attributes the same view to him. This research found no Pakistani fatwa stating that the deduction does count. Sources: [Dawn, 6 May 2020](https://www.dawn.com/news/1554925), [UMT Law and Policy Review](https://journals.umt.edu.pk/index.php/lpr/article/download/4952/2563).

**What the app does:** it asks how much the bank deducted, then shows the result both ways ("if the bank deduction counts" and "if it does not"), explains that scholars differ, and tells the user to ask their scholar.

## 7. The calculation, step by step

The app runs these steps for each person in the family, separately:

1. Add up everything counted (section 3), each valued on the calculation day.
2. Subtract debts (section 5). The result is net wealth.
3. Only gold and nothing else zakatable? Compare with the gold nisab (87.48 g). Otherwise compare with the silver nisab (612.36 g). (Rules 1.1, 1.2)
4. Net wealth below the nisab: no zakat due this year.
5. At or above the nisab: zakat = 2.5% of the whole net wealth (Rule 1.4).
6. Show the result with and without the bank deduction (section 6).

Every line of the result shows which rule produced it.

## 8. Edge cases

| Case | What the app does | Rule |
| --- | --- | --- |
| Only 5 tola of gold, no cash at all | Gold nisab: 5 tola is below 7.5 tola, so no zakat | 1.2 |
| 5 tola of gold and Rs 1,000 cash | Silver nisab: the total passes it, so zakat is due on the whole amount | 1.1 |
| Wealth fell during the year but is above nisab on the zakat date | Zakat due on what is owned that day | 2.2 |
| Wealth fell to zero during the year | The year restarts; the app asks for the new start date | 2.2 |
| Salary received last week | Included in the bank balance | 2.3 |
| User wants to use the yearly average gold price | Not used for the obligation; the app explains why and lets them give extra as charity | 2.4 |
| Jeweller's buy-back rate is lower than the market rate | Market rate by default; user may switch, with the note that market rate is the safer choice | 2.5 |
| Jewellery with diamonds | Only the gold weight is entered; stones are not counted | 4 |
| Wife's jewellery | Counted in the wife's own calculation | 3 |
| Plot bought to build a house later | Not counted | 4 |
| Plot bought to resell, intention later changed to keep it | Not counted from the time the intention changed | 3 |
| House loan Rs 50 lakh, instalments Rs 1 lakh a month | Subtract Rs 12 lakh (one year), not Rs 50 lakh | 5.2 |
| Committee: paid in Rs 60,000, not yet received | Rs 60,000 is counted | 3 |
| Committee: received Rs 1,20,000, paid in Rs 40,000 | Rs 80,000 still owed is subtracted | 5.3 |
| Money lent to a brother, expected back | Counted (the user may choose to pay for all years when it returns) | 3 |
| Debts larger than assets | Net wealth zero or less: no zakat due | 5 |
| Bank already deducted zakat on 1st Ramadan | Result shown both ways; user told to ask their scholar | 6 |
| Compulsory GP fund not yet received | Not counted | 4 |
| User follows Fiqh Jafaria or another school | The app says it follows Hanafi rules only | Scope |
| Empty, negative or non-number input | Rejected with a clear message; never counted | App rule |
| Rates API down | Last saved rate with its date, or the user's own rate; the result shows which rate was used | App rule |

## 9. Open points for the scholar

Places where Hanafi scholars give different answers, or where no clear Pakistani fatwa was found. Each is a setting in the app that can be switched once a mufti decides.

- [ ] **Bank deduction:** does zakat deducted by the bank on 1st Ramadan count as zakat paid? (Section 6; the app shows both results.)
- [ ] **Price day:** due-date price (Imam Abu Hanifa, Darul Uloom Deoband) or payment-day price (Sahibayn, Fatawa Uthmani)? (Rule 2.4)
- [ ] **Long-term debts:** one Islamic year of instalments, only the next instalment, or the full debt? (Rule 5.2)
- [ ] **Deferred mahr:** should an unpaid deferred mahr reduce the husband's zakat? (Rule 5.4)
- [ ] **Shares held long term:** full market value, or ask for the company's zakatable share? (Section 3)
- [ ] **Money lent out:** pay every year by default, with "pay when it comes back" as the option? (Section 3)
- [ ] **Committee (BC):** confirm the committee rules, which come from a UK source. (Sections 3 and 5)
- [ ] **Prize bonds:** confirm counting at face value. (Section 3)
- [ ] **Overall:** read every rule in sections 1 to 8 and sign off, or correct it.

Reviewed by: ____________________ Date: ____________

## 10. Sources

Most fatwas were read on islamqa.org, which indexes the official answers of each darul ifta; each link names the institution and fatwa number. The classical books cited by those fatwas are Fatawa Alamgiri (Hindiyya), Radd al-Muhtar (Fatawa Shami), al-Durr al-Mukhtar, Bada'i al-Sana'i, al-Bahr al-Ra'iq, al-Ikhtiyar and Ahsan al-Fatawa.

| Institution | Used for |
| --- | --- |
| Darul Uloom Deoband (Darul Ifta) | Nisab weights, mixed wealth, start and end of year, due-date price, market vs buy-back rate, missed years, personal items, stones, plots, provident fund |
| Jamia Binoria, Karachi | Gold or silver nisab, jewellery, current market rate, plots, prize bonds |
| Fatawa Uthmani (via Askimam) | Yearly average vs day's price |
| Darul Ifta Birmingham | Debt instalments, plots, stone-set jewellery |
| Fatwaa.com (Mufti Ismail Moosa) | Debt instalments, mahr |
| SeekersGuidance | Hawl, lent money, long-term debts, buy-back rate |
| Darul Fiqh, Council of Ulama, Qibla | Personal-use items, jewellery |
| National Zakat Foundation (Mufti Billal Omarjee) | Committee (BC) money |
| Allied Bank, Daily Pakistan, ARY News, Dawn, UMT Law and Policy Review | Bank deduction facts and the 2026 government figure |

Nothing in this document is our own ruling. Where sources differ, both views are written down and the question is left for the scholar in section 9.
