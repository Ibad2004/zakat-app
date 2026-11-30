# Zakat — design spec (v1)

App name: **Zakat** (زکوٰۃ)
Subtitle: **Calculate your zakat, the right way** / **اپنی زکوٰۃ درست حساب کریں**
Play Store listing title: **Zakat – Calculator for Pakistan**

The look is inspired by the blue and turquoise kashi tilework of Multan and Lahore. It should feel calm, exact and trustworthy, like a careful family hisaab. The design avoids the usual green-and-gold "Islamic app" look.

Mockups: the "Zakat — app design" canvas (Home EN, Home UR, Wizard gold step, Result report).

## 1. Colour tokens

| Token | Hex | Use |
|---|---|---|
| `--kashi` | `#1C3D74` | Brand, headings, result panel background, links |
| `--kashi-dark` | `#122A52` | Link hover |
| `--firoza` | `#1E6B67` | Primary buttons, progress, brand mark |
| `--firoza-tile` | `#3FA39C` | Decorative tile pattern only (never text) |
| `--ground` | `#F4F7F8` | Page background |
| `--surface` | `#FFFFFF` | Cards, inputs |
| `--ink` | `#17202E` | Main text |
| `--muted` | `#4F5B6B` | Secondary text (passes 4.5:1 on ground and surface) |
| `--line` | `#D6DEE3` | Card borders |
| `--line-soft` | `#E6ECEF` | Row dividers |
| `--input-line` | `#7B8794` | Input and toggle borders |
| `--gold` | `#8A6414` | Gold values only |
| `--selected-bg` | `#E8EEF6` | Selected option background |
| `--note-bg` / `--note-line` / `--note-ink` | `#FFF4E5` / `#F0D2A8` / `#7A3E0C` | "Ask your scholar" notes |
| `--on-kashi` / `--on-kashi-muted` | `#FFFFFF` / `#CFE0F2` | Text on the result panel |

All text pairs above meet WCAG AA (4.5:1). Colour is never the only signal: every value also has a label.

### Dark mode

The app follows the phone's setting (`prefers-color-scheme`), and Settings offers **System / Light / Dark** (saved on the device). Every colour is a CSS variable, so dark mode only swaps the values:

| Token | Dark value | Note |
|---|---|---|
| `--ground` | `#0F1722` | Page background |
| `--surface` | `#18222F` | Cards, inputs |
| `--ink` | `#E8EEF3` | Main text |
| `--muted` | `#A7B3C1` | Secondary text |
| `--line` / `--line-soft` / `--input-line` | `#2A3644` / `#223040` / `#5E6F82` | Borders |
| `--kashi` (headings, links) | `#8FB4E8` | Lighter blue so it stays readable |
| `--firoza` (primary button) | `#5CC2BA` with button text `#06201F` | Dark text on a light button passes contrast |
| `--gold` | `#E0B653` | Gold values |
| `--selected-bg` | `#22385A` | Selected option |
| `--note-bg` / `--note-line` / `--note-ink` | `#2E2112` / `#5A3E1C` / `#F2C58A` | Scholar notes |
| Result panel background | `#13294D` | Text `#FFFFFF`, muted `#B9CDE6`; the tile band keeps its colours |

Check every dark pair for 4.5:1 contrast when building; adjust a value if a check fails.

The light and dark `--input-line` values were darkened so that input borders reach 3:1 (WCAG 1.4.11).

## 2. Typography

- **Latin:** IBM Plex Sans 400, 500, 600 (Google Fonts). Always `font-variant-numeric: tabular-nums` on money and weights, so columns line up.
- **Urdu:** Noto Nastaliq Urdu 400, 600. Line-height **2.1–2.2** (Nastaliq needs the height). Numbers inside Urdu text stay in Latin digits, wrapped in `dir="ltr"`.
- Scale (px): result figure 46/600 · page title 34 (Home) or 26 (wizard)/600 · section title 16/600 · body 15–16/400 · small 13/400. Never below 13.
- Sentence case everywhere. No all-caps labels.

## 3. Layout

- Mobile-first, single column, 16–20 px side padding. Desktop: same column, max-width 560 px, centred; the result report may use two columns at ≥ 960 px (summary panel left, ledger right).
- Radii: cards 16, list items and inputs 10–12, buttons 14, pills 22.
- Touch targets ≥ 44 × 44 px; primary buttons 52–60 px tall, at the bottom of the screen.
- Urdu: the whole layout mirrors with `dir="rtl"` (logical CSS properties: `margin-inline`, `padding-inline`, `text-align: start`).

## 4. Components

- **Brand mark:** an 8-point star (two squares, one rotated 45°) in firoza with a ground-coloured centre dot.
- **Language pill:** shows the *other* language ("اردو" / "English").
- **Price confirmation:** rows (label left, value right) showing each typed price both per tola and per gram, for the user to confirm. Gold values in `--gold`.
- **Wizard header:** back button (icon, `aria-label="Back"`), "Step N of 12: <topic>", and a 12-segment progress bar.
- **Item list row:** name + detail (karat, weight) on the left, value on the right.
- **Segmented control:** real `<button>`s with `aria-pressed`, inside `role="group"` with a label.
- **"Why?" disclosure:** a `<details>` element that explains the rule and links to its source.
- **Result panel (the signature element):** a kashi panel with a 24 px tile band across the top, the large zakat figure, one line of explanation, and the nisab method with its rule number.
- **Scholar note:** a note-coloured box. Used for the bank deduction (shown both ways) and anything else listed as an open point.
- **Ledger section:** a white card with rows; totals have a double rule above them (`border-top: 3px double`).

## 5. Screens (v1)

1. **Home:** brand, language pill, title, privacy line, the saved price date with a link to update prices, "Calculate my zakat", "How zakat is calculated", and the Hanafi line. A returning user also sees their zakat date and their last result.
2. **Setup:** who it's for (me or a family member), the zakat date (Hijri) with help text.
3. **Rates:** type today's price for each karat you hold, plus silver. Choose per tola or per gram, and market or buy-back. Show each price in both units for the user to confirm. Show the price date, and a warning when the price date is not the zakat date.
4. **Wizard, 12 steps:** cash, bank, gold, silver, business stock, money owed to you, shares and prize bonds, plots, committee (BC), provident fund, debts, bank deduction. Each step has "I have no …" and "Next: …". Item steps show a running total (add "Gold so far: Rs …" under the list).
5. **Review:** everything entered, grouped, each line editable.
6. **Result report:** panel, bank-deduction note, "What you own", "Not counted", "Debts subtracted", "How it adds up", rates used, actions, the Hanafi line.
7. **Payments, Family, Rules & Sources, Settings, CZ-50 info.**

## 6. Copy (key strings)

| Key | English | Urdu |
|---|---|---|
| cta.start | Calculate my zakat | میری زکوٰۃ کا حساب کریں |
| home.privacy | No signup. Your data stays on this phone. | کوئی سائن اپ نہیں۔ آپ کا ڈیٹا صرف اسی فون پر رہتا ہے۔ |
| home.howto | How zakat is calculated | زکوٰۃ کا حساب کیسے ہوتا ہے |
| home.fiqh | Follows the Hanafi fiqh. Every rule shows its source. | حنفی فقہ کے مطابق۔ ہر اصول کے ساتھ حوالہ موجود ہے۔ |
| unit.tola | Tola | تولہ |
| unit.gram | Gram | گرام |
| unit.masha | Masha | ماشہ |
| gold.question | Do you have any gold? | کیا آپ کے پاس سونا ہے؟ |
| gold.help | Include jewellery you wear every day. Enter the gold weight only, without stones. | روزانہ پہنے جانے والے زیور بھی شامل کریں۔ صرف سونے کا وزن لکھیں، پتھروں کے بغیر۔ |
| gold.add | Add gold item | سونے کی چیز شامل کریں |
| step.skip.gold | I have no gold | میرے پاس سونا نہیں |
| result.due | Zakat due | واجب زکوٰۃ |
| result.notdue | No zakat due. Your net wealth is below the nisab. | زکوٰۃ واجب نہیں۔ آپ کی خالص دولت نصاب سے کم ہے۔ |
| result.bank.title | Your bank cut Rs {x} on 1st Ramadan | آپ کے بینک نے یکم رمضان کو Rs {x} کاٹے |
| result.bank.note | Scholars differ on this. Ask your scholar which applies to you. | اس بارے میں علما کی رائے مختلف ہے۔ اپنے عالم سے پوچھیں۔ |
| result.disclaimer | Calculated by the Hanafi fiqh. For your own situation, confirm with a scholar. | حنفی فقہ کے مطابق حساب۔ اپنی صورتحال کے لیے کسی عالم سے تصدیق کریں۔ |
| action.payment | Record a payment | ادائیگی درج کریں |
| action.backup | Save a backup file | بیک اپ فائل محفوظ کریں |
| error.number | Enter a number, like 2 or 2.5 | کوئی عدد لکھیں، جیسے 2 یا 2.5 |
| error.negative | This can't be less than zero | یہ صفر سے کم نہیں ہو سکتا |

Urdu strings must be checked by a native reader before launch.

## 7. Accessibility rules

- Real `<button>`, `<a href>`, `<input>` with `<label>`; never click handlers on a div.
- Icon-only buttons have `aria-label`; decorative SVG has `aria-hidden="true"`.
- Visible focus ring: 3 px `--kashi` outline with 2 px offset.
- Number inputs use `inputmode="decimal"` and accept Urdu digits (convert them to Latin).
- Respect `prefers-reduced-motion`; the only motion is the result figure appearing once.
- Text can be zoomed to 200% without anything being cut off.

## 8. Design review notes (applied)

- Strong: one clear action per screen; the result panel is the single memorable element; money columns are tabular and right-aligned; the bank deduction is shown both ways, not hidden.
- Add: a running total under each wizard list ("Gold so far").
- Add: on the result, every rule number is a link to the Rules & Sources page.
- Watch: Nastaliq lines are tall, so Urdu screens need about 15% more height; never fix heights on text containers.
