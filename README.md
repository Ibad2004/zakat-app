# Zakat

Calculate your zakat, the right way

Zakat is a zakat planner for people in Pakistan.

**Status:** in early development. The project is set up; the features below are being built and are tracked in the repository issues.

## What it does

- Calculates zakat step by step for cash, bank balances, gold, silver, business stock and other assets, and subtracts the debts that may be subtracted.
- Version 1 uses gold and silver prices that you type in: the local shop price, per tola or per gram. They are to be saved on your device with their date. Automatic rates are planned for later ([issue #19](https://github.com/Ibad2004/zakat-app/issues/19)).
- Shows which rule produced every line of the result.
- Covers Pakistan-specific cases: committee (BC), provident fund, prize bonds, plots, and the bank deduction on 1st Ramadan.
- Planned for later in version 1: a separate calculation for each family member, a payment tracker, and Urdu with a right-to-left layout.

## Fiqh

The app follows the **Hanafi** fiqh only. Each rule names its source in [docs/zakat-rules.md](docs/zakat-rules.md). The rules are a draft that still needs to be checked by a qualified mufti.

This app is a calculation aid. Have a scholar review your result: for your own situation, **confirm with a scholar**.

## Privacy

No signup. What you enter stays on your device.

## How to run

You need Node.js 22.12 or newer, and npm.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

| Script | What it does |
| --- | --- |
| `npm run dev` | Starts the development server |
| `npm test` | Runs the tests once |
| `npm run lint` | Runs ESLint |
| `npm run build` | Creates the production build |
| `npm run check` | Runs lint, tests and build |

On Windows PowerShell, use `npm.cmd` in place of `npm` if script execution is blocked.

## Documentation

- [Zakat rules and sources](docs/zakat-rules.md)
- [Design spec](docs/zakat-design-spec.md)
