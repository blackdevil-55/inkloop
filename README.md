# digtialcards.online

*(formerly Inkloop)*

**Digital stamp cards that bring customers back.**
Live site: **https://blackdevil-55.github.io/inkloop/**

digtialcards.online puts a shop's stamp card on customers' phones, stamps it at the counter
with a rotating signed code, and helps the owner win back customers who are
overdue. It runs entirely as a static site on GitHub Pages: no server, no build
step, no tracking.

| Page | What it is |
|---|---|
| [`/`](https://blackdevil-55.github.io/inkloop/) | Website with a live demo station you can scan with your phone |
| [`/app/`](https://blackdevil-55.github.io/inkloop/app/) | Owner dashboard (starts on a demo café with sample data) |
| [`/station/`](https://blackdevil-55.github.io/inkloop/station/?demo) | Stamp station for a tablet at the counter |
| [`/card/`](https://blackdevil-55.github.io/inkloop/card/) | The customer's card: join, collect, membership level, spin the wheel, redeem |
| [`/games/`](https://blackdevil-55.github.io/inkloop/games/) | Bottle spin: the table game that picks who pays the bill or sings a song |

## What works today

- **Card & stamp designer**: 8 trade templates, colours, logo, banner, 12 stamp
  symbols, initials or logo stamps, round / square / seal, inked or clean.
- **Signup page** in the shop's colours; customer screens in 8 languages
  (English, Hindi, Telugu, Spanish, French, German, Portuguese, Italian).
- **Stamp station** with a code that changes every 20 s, signed with the shop's
  key (HMAC-SHA256). Cooldown per visit, team codes for +1/+2/+3, stamps by
  bill amount, reward and halfway-gift checks with replay protection.
- **Customer card**: joins from the poster, scans the station code, halfway
  bonus, reward finale (confetti, stamp rain, fireworks…), swipe to redeem with
  a live ticket, backup link to move to a new phone. The card's words follow the
  customer's language.
- **Membership levels**: Bronze, Silver, Gold, Platinum and Diamond by visits.
  Each card shows its level, its perk and the visits to the next level; owners
  rename levels and set perks under Programs.
- **Spin the wheel**: every stamped visit earns one spin. Slice sizes equal the
  chances and customers see them. The prize comes from the stamp's signed code
  and the card's id, so it can't be re-rolled; the station checks the prize
  ticket, works the slice out again, and marks it as used. Owners set prizes,
  chances and how long a prize stays valid under Games.
- **Bottle spin**: a table game. Add everyone's name, spin the bottle, and it
  picks who pays the bill or sings a song (or your own dare). Every name has
  the same chance; names stay on the phone.
- **Dashboard**: brought-back revenue measured against a control group, at-risk
  customers by personal visit rhythm, one-click win-back, live activity,
  customers table with CSV export, segments (up to 20 rules), campaigns with an
  offline writer, automations, membership levels, games, passes, locations, team permissions.
- **Counter poster** editor: A4, A5, A6 and table tent, 4 templates, second
  language, scan-distance check, print-ready export with 3 mm bleed and crop marks.

## Needs a server (next phase)

Real Apple Wallet / Google Wallet passes, lock-screen push messages, sending
win-back campaigns, nearby reminders, team logins, cross-device dashboards and
billing. See [`SPEC.md`](SPEC.md) section 6.

## How it was made

The feature set was decoded from the public pages of an existing stamp-card
product using the [REA](https://github.com/morluto/rea) "recreate anything"
workflow: evidence first, then a written spec, then new code and tests.
No code, copy, images or branding were reused. The evidence ledger, decoded
rules and unknowns are in [`SPEC.md`](SPEC.md).

## Run it locally

```bash
npm test             # 44 unit tests (Node 20+), no dependencies
python3 -m http.server 8080   # then open http://localhost:8080
```

## Project layout

```
index.html            website
app/ station/ card/   the three app pages
games/                the bottle-spin table game
assets/js/core/       rules, signed codes, card + stamp art, QR, poster, i18n
assets/js/app/        dashboard views and local store
assets/js/config.js   brand, plans and prices (placeholders), trade templates
assets/vendor/        qrcode-generator (MIT), jsQR (Apache-2.0)
tests/                node:test suites
SPEC.md               decoded feature spec and evidence ledger
```

Internal identifiers keep the old name on purpose: storage keys (`inkloop:*`),
the browser channel and the code prefixes (`IL1`, `IL2:`). Changing them would
empty saved cards and unpair stations.

## Changing the name, prices or colours

- Name and wordmark: `BRAND` and `BRAND_HTML` in `assets/js/config.js`
- Prices and plan names: `assets/js/config.js`
- Default membership levels and wheel prizes: `VIP_LEVELS` and `defaultWheel()` in `assets/js/config.js`
- Brand colours and fonts: top of `assets/css/base.css`
- Logo: `assets/img/logo.svg` (icons are PNG renders of it)

## Licences

digtialcards.online code: all rights reserved by the repository owner unless a licence is
added. Bundled libraries keep their own licences: qrcode-generator (MIT,
Kazuhiko Arase, see the file header) and jsQR (Apache-2.0, see
`assets/vendor/jsQR-LICENSE.txt`). Weather data in campaigns comes from
MET Norway (CC BY 4.0).
