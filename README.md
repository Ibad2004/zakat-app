# Zakat

Calculate your zakat, the right way

Zakat is a zakat calculator for people in Pakistan. It follows the Hanafi fiqh and shows the rule and source behind every line of the result.

The rules await scholar review. Use this as a calculation aid and ask a scholar for your own situation.

**Live app:** not deployed yet. The address will be added here after the first deployment on Vercel.

## What it does

You answer twelve steps, then type today's gold and silver prices. The app adds up what is counted, subtracts the debts that may be subtracted, compares the result with the nisab and gives the zakat due.

1. Cash, bank balances, gold, silver and business stock.
2. Money owed to you, shares and prize bonds, and plots.
3. Committee (BC), provident fund, debts and the bank deduction on 1st Ramadan.

Every step has an "I have no ..." button, a "Why?" note with the source, and a running total for lists. The Review screen shows everything you entered and lets you edit any group. The result shows what is counted, what is not counted and why, which debts were subtracted, how the amount adds up, and the bank deduction both ways, because scholars differ on whether it counts.

Other screens:

- **Rules & Sources** (`/rules`): the whole rules document, with its sources, the open points for the scholar and the CZ-50 declaration. The page is built from `docs/zakat-rules.md`, and a test fails if the two differ.
- **Settings** (`/settings`): theme, saved price date, backup, import and delete, About.

This version covers one person and the current year only. Prices are typed by you, per tola or per gram, for one day. Urdu with a right-to-left layout, a calculation for each family member, a payment tracker and automatic rates are planned and not built yet.

## Fiqh

The app follows the **Hanafi** fiqh only. Each rule names its source in [docs/zakat-rules.md](docs/zakat-rules.md). The rules are a draft that still needs to be checked by a qualified mufti, and section 9 lists the open points.

The rules await scholar review. Use this as a calculation aid and ask a scholar for your own situation.

## Privacy

Everything you enter stays on your device, in the browser's local storage. No server stores your data, and there are no accounts, no cookies, no analytics and no third-party scripts. The app asks for no camera, microphone or location.

You can save a backup file, bring it back, or delete everything on the device from Settings. Backup files are made by you and kept by you.

The pages are sent with a Content-Security-Policy that allows only the app's own files. Scripts may be inline, because the pages are built ahead of time and Next.js writes its own inline scripts into them.

## How to run

You need Node.js 22.12 or newer, and npm.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

To run the production build:

```bash
npm run build
npm run start
```

The sitemap and robots file use `SITE_URL` if it is set, and otherwise Vercel's production address. Nothing else is configured, and no secret is needed.

## How to test

```bash
npm test
```

runs the tests once. `npm run check` runs lint, the tests and the build, and must pass before a change is pushed.

| Script | What it does |
| --- | --- |
| `npm run dev` | Starts the development server |
| `npm test` | Runs the tests once |
| `npm run lint` | Runs ESLint |
| `npm run build` | Creates the production build |
| `npm run start` | Serves the production build |
| `npm run check` | Runs lint, tests and build |

On Windows PowerShell, use `npm.cmd` in place of `npm` if script execution is blocked.

## Documentation

- [Zakat rules and sources](docs/zakat-rules.md)
- [Design spec](docs/zakat-design-spec.md)
