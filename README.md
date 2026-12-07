# Zakat

Calculate your zakat, the right way

Zakat is a zakat calculator for people in Pakistan. It follows the Hanafi fiqh and shows the rule and source behind every line of the result.

The rules await scholar review. Use this as a calculation aid and ask a scholar for your own situation.

**Live app:** https://zakat-app-lake-five.vercel.app (replace this with the real Vercel address; it is not written anywhere in this repository yet).

## Features

- **Three pages:** Home (`/`), Calculate (`/calculate`) and Result (`/result`). Rules & Sources (`/rules`) and Settings (`/settings`) sit beside them.
- **One Calculate page, in parts.** Your zakat date, "What do you own?" tiles, the forms, and today's gold and silver prices. Each part opens and closes.
- **Only the forms you ticked.** Twelve forms under three headings: Money (cash, bank, gold, silver); Investments and business (business stock, shares and prize bonds, plots, committee); Owed and owing (money owed to you, provident fund, debts, the bank deduction on 1st Ramadan). Each has a Skip button and a "Why?" note with its source.
- **Live panel.** "Zakat so far" updates as you type, with the zakat date, the prices used and what is not counted. On a wide screen it sits beside the form; on a narrow screen it stays at the bottom.
- **One Calculate button** checks the whole page, lists anything missing with a link to each field, and opens the Result.
- **Result with rule links.** The amount to pay, "How we got this" line by line, with a link to the rule behind each line, what is not counted and why, and the bank deduction both ways.
- **Copy summary** and **Save as PDF** (a clean printed copy) on the Result. **Start again** clears the answers and keeps your zakat date.
- **Reminders.** A banner 30, 7 and 1 day before your zakat date and on the day, with "Hide for today". **Add to my calendar** downloads a calendar file (`.ics`) with alerts. It holds no amounts.
- **Light and dark themes**, following the device or chosen in Settings.
- **Prices for today, filled in automatically** when the app can get them. Typed prices always work, per tola or per gram, even when no price source answers.

There is no separate Review screen and no separate summary screen: every answer stays editable on the Calculate page, and the old addresses (`/setup`, `/owned`, `/wizard/...`, `/review`) redirect to `/calculate`.

## Not in version 1

- Urdu, with a right-to-left layout
- Family mode (a calculation for each family member)
- A payment tracker
- Full accessibility work (an audit and fixes beyond the basics)
- Bonds and cars
- Licensed price history
- A mobile app

This version covers one person and the current year only. Prices are for one day, never an average.

## Fiqh

The app follows the **Hanafi** fiqh only. Each rule names its source in [docs/zakat-rules.md](docs/zakat-rules.md). The rules are a draft that still needs to be checked by a qualified mufti, and section 9 lists the open points.

The rules await scholar review. Use this as a calculation aid and ask a scholar for your own situation.

## Privacy

Everything you enter stays on your device, in the browser's local storage. No server stores your data, and there are no accounts, no cookies, no analytics and no third-party scripts. The app asks for no camera, microphone or location.

To fill in the prices, the app asks its own server for today's gold and silver prices. That request carries nothing you entered. The server reads public price sources and sends back prices only.

You can save a backup file, bring it back, or delete everything on the device from Settings. Backup files are made by you and kept by you.

The pages are sent with a Content-Security-Policy that allows only the app's own files. Scripts may be inline, because the pages are built ahead of time and Next.js writes its own inline scripts into them.

## How to run

You need Node.js 22.12 or newer, and npm.

```bash
npm install
npm run dev
```

Then open http://localhost:3000. No setting is needed: without any environment variable the app runs, and you type the prices yourself if no price source answers.

To run the production build:

```bash
npm run build
npm run start
```

`SITE_URL` is optional. Set it to the public address of the site (for example `https://zakat-app-lake-five.vercel.app`). The sitemap and robots file use it, and otherwise Vercel's production address. The calendar file links to the app only when `SITE_URL` is set.

## Automatic prices

`GET /api/prices` tries three sources in order and returns, for 24K, 22K, 21K, 18K and silver, the price per tola in paisas (as strings), the source name, its kind (`pakistan-market` or `international-estimate`) and the time it was fetched.

1. **Pakistani market rate.** Read on the server from hamariweb.com, which publishes the Sarafa Association daily rate. The reader fetches `robots.txt` first and does not read a page it disallows. It identifies itself as `zakat-app`, caches for 15 minutes, and if the site refuses a request (403 or 429) it leaves the site alone for six hours and does not try to get around the refusal. Switch it off with `PK_RATE_SOURCES=none`.
2. **International estimate.** One provider, chosen with `GOLD_API_PROVIDER`. Without a choice, MetalCharts is used if `METALCHARTS_API_KEY` is set, otherwise goldpricez if `GOLD_API_KEY` is set, otherwise none. It is always labelled "International estimate from <provider>, <time>. Usually lower than the local rate. Confirm with your jeweller."
   - **MetalCharts** (metalcharts.org). The key is sent as `Authorization: Bearer` from the server only. MetalCharts does not give prices in Pakistani rupees: PKR is not among the 32 currencies its documents list (checked 5 Dec 2026). The app does not guess or hard-code an exchange rate, so this provider answers "not available" without calling the service, and the person types the prices. If MetalCharts adds PKR, add it to `METALCHARTS_CURRENCIES` in `src/lib/rates/auto/metalcharts.ts`. The app then asks for rupees per gram and works out the tola as rupees per gram × 11.664 × purity. A good answer is reused for 4 hours, the service is never called twice within a minute, and after a 429 the app waits as long as `Retry-After` (or `retryAt`) says, never retrying in a loop. Its free plan needs a visible "Metal prices by MetalCharts" link to metalcharts.org wherever its prices appear. The app shows it under the prices on the Calculate page, in the live panel, and on the result.
   - **goldpricez** (goldpricez.com). Dollars per ounce × dollar-to-rupee rate ÷ 31.1035 × 11.664 × purity. The provider allows an answer to be reused for 60 seconds at most, so nothing from it is kept longer, and its name is shown wherever its prices appear.
3. **Typed by you.**

Checks before a price is shown: a sane range (one named constant in `src/lib/rates/auto/validate.ts`), two Pakistani sources must agree within 2 percent, and the tola to 10 gram ratio must be 1.1664 where both are published. If every source fails, the app says the prices are unavailable and asks you to type them. The last good Pakistani reading is kept on the server and on the device with its date, and is offered only as an earlier price, never as today's.

Automatic prices count only when the zakat date is today. Every filled price can be edited, and an edited price is recorded as typed by you.

Environment variables (names only, set them in `.env.local` or in the host's settings; never commit values):

- `METALCHARTS_API_KEY`: key for MetalCharts. Optional.
- `GOLD_API_KEY`: key for goldpricez. Optional.
- `GOLD_API_PROVIDER`: `metalcharts` or `goldpricez`. Optional; see above for the default.
- `PK_RATE_SOURCES`: set to `none` to turn off the Pakistani reader. Optional.
- `SITE_URL`: the public address of the site, used by the sitemap, the robots file and the calendar file. Optional.

The keys are read in one file on the server (`src/lib/rates/auto/env.ts`) and are never sent to the browser or written to a log. Without any variable the app still runs: it uses the Pakistani reader, and then typed prices.

The open points about these prices (m, n, o) are in [docs/issue-18-open-points.md](docs/issue-18-open-points.md).

## Run the tests

```bash
npm test
```

runs all the tests once. They never use the network. To check the types:

```bash
npx tsc --noEmit
```

`npm run check` runs lint, the tests and the build, and must pass before a change is pushed.

| Script | What it does |
| --- | --- |
| `npm run dev` | Starts the development server |
| `npm test` | Runs the tests once |
| `npm run lint` | Runs ESLint |
| `npm run build` | Creates the production build |
| `npm run start` | Serves the production build |
| `npm run check` | Runs lint, tests and build |

On Windows PowerShell, use `npm.cmd` in place of `npm` if script execution is blocked.

To check the source links in `docs/zakat-rules.md`, run `node scripts/check-links.mjs` (add `--json out.json` for the full results). It uses the network, asks one page a second as `zakat-app-link-check/1.0`, and reports each link's status, final address and page title. A site that answers 403 or 429 is listed for checking by hand, not as broken. It is not part of `npm test`, which never uses the network.

## Documentation

- [Zakat rules and sources](docs/zakat-rules.md)
- [Design spec](docs/zakat-design-spec.md)
