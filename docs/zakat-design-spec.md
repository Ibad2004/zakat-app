# Zakat — design spec (v1)

App name: **Zakat** (زکوٰۃ)
Subtitle: **Calculate your zakat, the right way** / **اپنی زکوٰۃ درست حساب کریں**
Play Store listing title: **Zakat – Calculator for Pakistan**

The look is warm paper, navy ink and gold. It should feel calm, exact and trustworthy, like a careful family hisaab.

Mockups: the "Zakat — app design" canvas (Home EN, Home UR, Wizard gold step, Result report).

## 1. Colour tokens

The look is warm paper, navy ink and gold (version 2 of the palette, which replaces the blue and turquoise one). Every colour is a CSS variable. Colour is never the only signal: every value also has a label.

| Token | Hex | Use |
|---|---|---|
| `--ground` | `#F6EFE2` | Page background |
| `--surface` | `#FFFBF2` | Cards and tiles |
| `--line` | `#D9CCB0` | Card borders |
| `--line-soft` | `#D9CCB0` | Row dividers |
| `--ink` | `#1F2A44` | Main text |
| `--muted` | `#575F73` | Secondary text |
| `--accent` | `#1F2A44` | Headings and links |
| `--accent-hover` | `#7A5A12` | Link hover |
| `--gold` | `#E9B949` | Gold: the Zakat so far bar, the tick and the border of a selected tile. Never text on the light page |
| `--gold-text` | `#7A5A12` | Gold used as text on the light page |
| `--button` | `#1F2A44` | Primary buttons and progress |
| `--on-button` | `#FFFFFF` | Text on a primary button |
| `--input-bg` | `#FFFFFF` | Input background |
| `--input-line` | `#8C8468` | Input and toggle borders |
| `--selected-bg` | `#1F2A44` | Selected tile and selected option |
| `--on-selected` | `#FFFFFF` | Text on a selected tile |
| `--note-bg` | `#FFFBF2` | Notes and scholar notes |
| `--note-line` | `#E9B949` | Note border |
| `--note-ink` | `#7A5A12` | Note text |
| `--panel-bg` | `#1F2A44` | Result panel background |
| `--on-panel` | `#FFFFFF` | Text on the result panel |
| `--on-panel-muted` | `#F6EFE2` | Secondary text on the result panel |
| `--tile` | `#E9B949` | The tile band on the result panel (decoration only) |
| `--bar` | `#E9B949` | The Zakat so far bar |
| `--on-bar` | `#1F2A44` | Text on the Zakat so far bar (navy) |
| `--focus` | `#1F2A44` | Keyboard focus ring |
| `--error-text` | `#9B1C1C` | Error text: what is wrong or missing |
| `--error-bg` | `#FDECEC` | Error message background |
| `--error-line` | `#C0392B` | Error message border, and the border of a field with a problem |
| `--error-icon` | `#B42318` | The error icon |

Errors are red and red is used for nothing else: a red border, a light red background, red text and an error icon, and the words always say what is wrong and how to fix it, so colour is never the only signal. Notes and scholar notes keep the note colours.

Selected tile: navy (dark: `#24365C`) with a gold border and a gold tick. The "Zakat so far" bar is gold `#E9B949` with navy text. Hover, keyboard focus (a 2 px ring in `--focus`) and pressed states are shown on buttons, tiles, chips and inputs; transitions are short and are switched off under `prefers-reduced-motion`.

All text pairs meet WCAG AA (4.5:1) and all borders, rings and icons meet 3:1 (error text, border and icon are checked against the page, a card, an input and the error background); the tests in `src/lib/theme/` check this for both themes.

### Dark mode

The app follows the phone's setting (`prefers-color-scheme`), and Settings offers **System / Light / Dark** (saved on the device). Dark mode only swaps the values:

| Token | Hex | Use |
|---|---|---|
| `--ground` | `#0F1A30` | Page background |
| `--surface` | `#16233F` | Cards and tiles |
| `--line` | `#2F4268` | Card borders |
| `--line-soft` | `#2F4268` | Row dividers |
| `--ink` | `#EDE6D6` | Main text |
| `--muted` | `#AEB8CC` | Secondary text |
| `--accent` | `#EDE6D6` | Headings and links |
| `--accent-hover` | `#E9B949` | Link hover |
| `--gold` | `#E9B949` | Gold |
| `--gold-text` | `#E9B949` | Gold used as text |
| `--button` | `#EDE6D6` | Primary buttons and progress |
| `--on-button` | `#0F1A30` | Text on a primary button |
| `--input-bg` | `#0F1A30` | Input background |
| `--input-line` | `#6F82A6` | Input and toggle borders |
| `--selected-bg` | `#24365C` | Selected tile and selected option |
| `--on-selected` | `#EDE6D6` | Text on a selected tile |
| `--note-bg` | `#16233F` | Notes and scholar notes |
| `--note-line` | `#E9B949` | Note border |
| `--note-ink` | `#E9B949` | Note text |
| `--panel-bg` | `#24365C` | Result panel background |
| `--on-panel` | `#EDE6D6` | Text on the result panel |
| `--on-panel-muted` | `#AEB8CC` | Secondary text on the result panel |
| `--tile` | `#E9B949` | The tile band on the result panel (decoration only) |
| `--bar` | `#E9B949` | The Zakat so far bar |
| `--on-bar` | `#1F2A44` | Text on the Zakat so far bar (navy) |
| `--focus` | `#EDE6D6` | Keyboard focus ring |
| `--error-text` | `#FFB4AB` | Error text: what is wrong or missing |
| `--error-bg` | `#3A1618` | Error message background |
| `--error-line` | `#FF6B5E` | Error message border, and the border of a field with a problem |
| `--error-icon` | `#FF6B5E` | The error icon |


## 2. Typography

- **Latin:** IBM Plex Sans 400, 500, 600 (Google Fonts). Always `font-variant-numeric: tabular-nums` on money and weights, so columns line up.
- **Urdu:** Noto Nastaliq Urdu 400, 600. Line-height **2.1–2.2** (Nastaliq needs the height). Numbers inside Urdu text stay in Latin digits, wrapped in `dir="ltr"`.
- Scale (px): result figure 46/600 · page title 34 (Home) or 26 (Calculate)/600 · section title 16/600 · body 15–16/400 · small 13/400. Never below 13.
- Sentence case everywhere. No all-caps labels.

## 3. Layout

- Mobile-first, single column, side padding 16–32 px (`--page-padding`). The header is full width: the name and Home link on the left, Rules & Sources and Settings on the right.
- Wide pages (Home, Calculate, Result) use up to 1200 px (`--page-max`), centred on very wide monitors. Other pages keep a 720 px reading column.
- From 960 px, Calculate puts the form on the left and a sticky summary panel of 360 px (`--side-width`) on the right; Result puts the breakdown on the left and the summary and actions on the right; Home puts the status beside the introduction. Below 960 px everything is one column, and on Calculate only the Zakat so far bar remains, fixed to the bottom of the screen.
- Radii: cards 16, list items and inputs 10–12, buttons 14, pills 22.
- Touch targets ≥ 44 × 44 px; primary buttons 52–60 px tall, at the bottom of the screen.
- Urdu: the whole layout mirrors with `dir="rtl"` (logical CSS properties: `margin-inline`, `padding-inline`, `text-align: start`).

## 4. Components

- **Brand mark:** an 8-point star (two squares, one rotated 45°) in the button colour with a ground-coloured centre dot.
- **Language pill:** shows the *other* language ("اردو" / "English").
- **Price confirmation:** rows (label left, value right) showing each typed price both per tola and per gram, for the user to confirm. Gold values in `--gold`.
- **Back link:** an arrow and the word Back. On Calculate it goes to Home.
- **Form part:** one form under "Your details", with its question as a heading, a Skip button, and a thin divider above it. A skipped form shows one line and "Fill in … after all".
- **Error summary:** at the top of Calculate after a failed Calculate, one link per problem, each moving focus to its field.
- **Item list row:** name + detail (karat, weight) on the left, value on the right.
- **Segmented control:** real `<button>`s with `aria-pressed`, inside `role="group"` with a label.
- **"Why?" disclosure:** a `<details>` element that explains the rule and links to its source.
- **Result panel (the signature element):** a navy panel with a 24 px tile band across the top, the large zakat figure, one line of explanation, and the nisab method with its rule number.
- **Scholar note:** a note-coloured box. Used for the bank deduction (shown both ways) and anything else listed as an open point.
- **Ledger section:** a white card with rows; totals have a double rule above them (`border-top: 3px double`).

## 5. Screens (v1)

1. **Home:** brand, language pill, title, privacy line, the saved price date with a link to update prices, "Calculate my zakat", "How zakat is calculated", and the Hanafi line. A returning user also sees their zakat date and their last result.
2. **Calculate** (one page, in this order):
   1. **Your zakat date:** the zakat date (Hijri or Gregorian) with help text, and what the app understood.
   2. **What do you own?:** the tiles. Unticking a tile with entries asks first.
   3. **Your details:** the twelve forms (cash, bank, gold, silver, business stock, money owed to you, shares and prize bonds, plots, committee (BC), provident fund, debts, bank deduction), only the ticked ones, under Money / Investments and business / Owed and owing. Each has Skip ("I have no …"), which asks first when the form has entries. Item forms show a running total ("Gold so far: Rs …").
   4. **Rates:** type today's price for each karat you hold, plus silver. Choose per tola or per gram, and market or buy-back. Show each price in both units for the user to confirm. Show the price date, and a warning when the price date is not the zakat date.
   5. **Calculate** button. The summary panel replaces the old Review screen: every answer stays editable in place.
3. **Result report:** panel, bank-deduction note, "What you own", "Not counted", "Debts subtracted", "How it adds up", rates used, actions, the Hanafi line.
4. **Payments, Family, Rules & Sources, Settings, CZ-50 info.**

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
- Visible focus ring: 2 px `--focus` outline with 2 px offset.
- Number inputs use `inputmode="decimal"` and accept Urdu digits (convert them to Latin).
- Respect `prefers-reduced-motion`; the only motion is the result figure appearing once.
- Text can be zoomed to 200% without anything being cut off.

## 8. Design review notes (applied)

- Strong: one clear action per screen; the result panel is the single memorable element; money columns are tabular and right-aligned; the bank deduction is shown both ways, not hidden.
- Add: a running total under each wizard list ("Gold so far").
- Add: on the result, every rule number is a link to the Rules & Sources page.
- Watch: Nastaliq lines are tall, so Urdu screens need about 15% more height; never fix heights on text containers.
