# digtialcards.online: decoded feature spec

digtialcards.online (formerly Inkloop) is a clean-room rebuild of the *behaviour* of a digital stamp-card product
(reference: regularcards.com, analysed 13 Dec 2026). No code, images, copy or
branding from the reference were reused. This file is the spec the code was
written from.

## 1. Method (REA workflow)

Followed the REA "recreate anything" loop: write the question, collect evidence,
label every finding, write a spec, then write new code and tests from the spec.

| ID | Evidence | How it was captured |
|----|----------|---------------------|
| E1 | `regularcards.com/` home page, rendered | remote headless render (Firecrawl), 2026-12-13 |
| E2 | `regularcards.com/features` | remote headless render, 2026-12-13 |
| E3 | `regularcards.com/pricing` incl. full feature table | remote headless render, 2026-12-13 |
| E4 | `regularcards.com/app` public live demo (sample data) | remote headless render, 2026-12-13 |

**Coverage limits.** REA (`rea-agents` 7.1.0) website capture could not be run
against the target from the build machine: its network refuses that host
(HTTP 403 at the egress proxy). So nothing here comes from the target's
JavaScript, network traffic or private APIs; everything is from public,
rendered pages. Labels:

- **O** = observed on a public page (evidence ID given)
- **I** = inferred from observed facts (reasoning given)
- **U** = unknown (listed in section 5)

## 2. Feature ledger

Status column: **Built** = works in the static GitHub Pages version.
**Backend** = needs the server phase in section 6.

### Card and signup

| Feature | Behaviour | Label | Here | Status |
|---|---|---|---|---|
| Wallet card | One design shown in Apple Wallet and Google Wallet; updates reach phones within minutes | O (E1, E2) | Web card (installable page) now; real passes later | Built / Backend |
| Web card fallback | Without a Wallet the card can live on the home screen as an icon | O (E1, E2) | `card/` page, state in device storage plus URL backup | Built |
| No app, no account | One scan of the counter poster opens a signup page and gives the card | O (E1) | Poster QR opens `card/#j=…` (shop config packed in the link) | Built |
| Card designer | Templates per industry, shop name, logo, card colour, banner image | O (E1) | `app/` → Card | Built |
| Stamp designer | Stamp shows symbol, logo or initials (max 3); shape round, square or seal; style inked or clean; ink colour; reward slot gift, star or same | O (E1, E2) | `core/stamp.js` | Built |
| Stamps per card | 6, 8, 10 or 12 | O (E2) | same | Built |
| Signup page | Cover photo, headline, welcome text, welcome stamp(s); ask for name, birthday, phone or email; hours, address, Instagram | O (E1) | `card/` join screen | Built |
| Own link / white-label | `/{slug}` link; own domain and hidden branding on the paid tier | O (E1, E3) | Branding toggle; own domain needs hosting setup | Built (toggle) |
| 16 languages | Card, signup and messages follow the phone's language | O (E1) | 8 languages for customer screens, auto-detected | Built (8) |

### Stamping

| Feature | Behaviour | Label | Here | Status |
|---|---|---|---|---|
| Stamp station | Web app on any old tablet or phone; signed in once; add to home screen | O (E1) | `station/` page, paired by link | Built |
| Rotating code | New code every 20 s; photos and screenshots of it expire | O (E1, E2) | HMAC-signed 20 s window tokens | Built |
| Poster never stamps | Printed QR only opens signup or the card | O (E1 FAQ) | Poster link has no token | Built |
| Cooldown | One stamp per visit; owner sets e.g. 4 h; second scan says already stamped | O (E1, E2) | `canStamp()` | Built |
| Multi-stamp | Team gives +2 or +3 for big purchases | O (E1) | Team tokens with `n` stamps, bypass cooldown | Built |
| Stamps by spend | Per visit, per item or per €10; team types the amount | O (E1, E2) | `stampsForSpend()` | Built |
| Hold card to camera | Customers show their Wallet card to the station camera | O (E1, E2) | Station camera reads the card's QR | Built (redeem/check) |
| Audit trail | Every stamp has time, location, source (station, team, search) | O (E1) | Station log | Built |
| Fraud alerts | Screenshot rejected; 2nd stamp in 5 min rejected; unusual patterns flagged | O (E1) | Freshness + cooldown + redeem verification | Built |

### Rewards

| Feature | Behaviour | Label | Here | Status |
|---|---|---|---|---|
| Halfway bonus | Small gift at a chosen stamp (e.g. 5 of 10), visible on card, notification, team ticks it off once per card | O (E1, E2) | `applyStamps()` emits `halfway` | Built |
| Reward studio | Finish (gold, holo, metal, brand, own colour); effect (stamp rain, confetti, fireworks, sparkle, burst); finale (flip, spin, rays); redeem ticket (3 styles); headline and message with `{name}`, `{visits}`, `{reward}`; intensity; sound; background; thank-you stamps on the next card | O (E1, E2) | `core/effects.js`, `app/` → Rewards | Built |
| Swipe to redeem | Live ticket whose pattern moves, so screenshots don't work | O (E1) | Swipe + live ticket + verifiable redeem QR | Built |
| Surprise reward | Prize wheel, scratch card, gift box or card draw with visible odds | O (E2) | Spin the wheel after every stamp, odds shown, prize checked at the station (`packSpin()`, `spinSeed()`) | Built (wheel) |
| Table game | Bottle spin: names around the table, the bottle picks who pays the bill or sings a song | New | `games/`, `bottlePick()` | Built |

### Bringing customers back

| Feature | Behaviour | Label | Here | Status |
|---|---|---|---|---|
| Win-back autopilot | Triggers when a customer is away 50 % longer than their own rhythm; one message with a small incentive | O (E1) | `riskStatus()`, `winBackCandidates()` | Logic built; sending = Backend |
| Marketing cap | At most one marketing message per customer per week | O (E1, E2) | `marketingAllowed()` | Built |
| Birthday | Birthday stamp at 9 am | O (E2) | rule + preview | Logic built |
| Reviews | Ask for a Google review after the 3rd visit | O (E1) | rule | Logic built |
| Double-stamp days | Every visit counts double in chosen hours | O (E1, E3) | campaign type | Logic built |
| Bring a friend | Personal invite link; both get a bonus on the friend's first real visit, not on signup | O (E2) | rule | Logic built |
| Nearby reminder | Card appears on the lock screen near the shop; up to 10 locations; no message used | O (E1, E2) | Needs Wallet pass `locations` | Backend |
| Own campaigns | Audience + time + bonus; shows reach before sending | O (E2) | Campaign builder with live reach | Built (preview) |
| Segments | Rules on visits, days since last visit, stamps to go, spend, VIP, birthday, location; up to 20 rules; all/any; live count | O (E2) | `evaluateSegment()` | Built |
| Weather campaigns | Rain, sun, heat, cold, snow, today or tomorrow, per location; forecast from MET Norway | O (E2) | rule engine + preview | Logic built |
| AI campaign texts | One sentence in, message out, translated | O (E1, E2) | Offline writer (templates); LLM later | Built (offline) |
| Private feedback | Customers rate a visit privately | O (E1) | Not in v1 | Planned |

### Programs

| Feature | Behaviour | Label | Here | Status |
|---|---|---|---|---|
| 10-session passes | Prepaid packs that count down | O (E1, E2) | `program.type = "pass"` | Built (card) |
| Membership levels | Up to 5 levels by visits, each with a perk; Bronze, Silver, Gold, Platinum, Diamond by default, shown on the customer's card | O (E2) | `vipLevel()`, `VIP_LEVELS` | Built (by visits) |
| Visit streaks | Weekly streak earns bonus stamps | O (E2) | `weeklyStreak()` | Built |

### Dashboard, team, locations

| Feature | Behaviour | Label | Here | Status |
|---|---|---|---|---|
| Overview | Brought back (€), customers back, active cards, return rate; visits per week (all vs brought back); at-risk list with one-click win back; live activity; revenue per automation | O (E1, E4) | `app/` → Overview, computed from data | Built (demo data) |
| Customers | Name, visits, rhythm, last visit, value, status (Regular, At risk, New) | O (E1) | `app/` → Customers | Built |
| Results | ~1 in 10 customers held out as control; lift in points; "not enough data" when small | O (E2) | `inControlGroup()`, `lift()` | Built |
| CSV export | All customers or per segment | O (E2, E3) | Export button | Built |
| Locations | One card for all locations; stats and campaigns per location; map | O (E1, E2) | Locations view (no map tiles) | Built |
| Team | Owner, manager, staff; per-person permissions; own logins; leaderboard | O (E1, E2) | Team view with permission matrix | Built (local) |
| Dashboard as app | Home-screen install, offline message | O (E2) | Installable pages | Built |
| Counter poster | Templates, colours, logo, hero image, text, A4/A5/A6/table tent, 3 mm bleed, crop marks, scan check | O (E1, E2) | `core/poster.js` + print to PDF | Built |
| Card recovery | Deleted card, new phone, duplicate merge, email link | O (E1, E2) | Backup link/QR; merge by token union | Built (link) |

### Pricing structure (observed, numbers not reused)

Three tiers (entry, recommended, multi-location), yearly billing ~20 % cheaper,
30-day trial without card, multi-location tier includes 5 locations with
cheaper per-location prices at higher counts, entry tier capped at 300 active
customers (O, E3). Our prices are placeholders in `assets/js/config.js`.

## 3. Rules decoded

| Rule | Value | Label | Source / reasoning |
|---|---|---|---|
| Code rotation | 20 s | O | E1, E2 |
| Win-back trigger | days since last visit > 1.5 × personal rhythm | O + I | "50 % longer than usual" (E1); demo rows "every 4 wks · gone 7 wks" fit |
| Rhythm | median gap between visits; needs ≥ 3 visits | I | rhythm shown as "—" for customers with 1–2 visits (E1) |
| Marketing cap | ≤ 1 per customer per 7 days | O | E1, E2 |
| Control group | ~10 % | O | "about one in ten" (E2) |
| Scan distance | ≈ 10 × QR width | I | "QR 5.9 cm · scans from about 59 cm" (E1) |
| Halfway default | stamp N/2 | O | "stamp 5 of 10" (E1) |
| Endowed progress | 2 stamps free on an 11-field card | O | industry playbook (E1) |
| Trial end | card keeps running 5 days, then pauses; data kept 12 months | O | E3 |

## 4. Stamp token design (new, not decoded)

The static version has no server, so stamps are proven with signed tokens:

```
token  = ver(1) | flags(1) | window(u32) | location(u8) | n(u8) | mac(8)   → 16 bytes, base64url
window = floor(unix_ms / 20000)
mac    = HMAC-SHA256(shop_secret, "IL1|shop|window|location|n|flags")[0..8]
flags  = bit0 team-issued (bypasses cooldown)
```

- The station holds the shop secret and shows `card/#j=<config>&t=<token>`;
  the token changes every 20 s.
- The customer's card accepts a token when its window is within ±3 windows of
  the phone clock, it hasn't seen that token, and the cooldown has passed
  (team tokens skip the cooldown).
- To redeem, the card shows a QR of all its tokens. The station recomputes
  each MAC, checks self-service tokens are at least one cooldown apart, checks
  the total, and records the MACs so the same stamps can't be redeemed twice.
- Limits: the redeemed list lives on one station device; customer-level
  analytics need the backend.

### Spin-the-wheel prizes

```
spin   = SHA-256(token_bytes | card_id(6) | "spin")
slice  = weighted pick with uint32(spin[0..4]) / 2^32 over the slice chances
ticket = ver(3) | 'W' | slice(1) | wheel_hash(2) | token(16) | card_id(6)   → 27 bytes, shown as "IL2:<base64url>"
```

- A stamped visit leaves one spin offer on the card. The card id is random per
  card, so customers in the same 20 s window get independent spins, and the
  same card can never re-roll the same stamp.
- The station checks the token's MAC, that the prize is still within its valid
  time, that the wheel fingerprint matches its own wheel, works the slice out
  again, and records `W + mac + card_id` so a prize works once per station.
- The wheel's slice sizes equal the chances; the odds are listed under it.

## 5. Unknowns

| Unknown | Why it matters | How to resolve |
|---|---|---|
| Target's code format and signing | Only behaviour was observed | Run REA on your own computer against the public pages (`npx rea-agents setup`) |
| Exact win-back incentive and timing | Tuning | Your choice; default bonus stamp at 10:00 |
| How "unusual patterns" are flagged | Fraud rules | Define thresholds (e.g. > 3 stamps/hour) |
| Wallet push copy limits | Message length on lock screen | Test with real passes |
| Nearby radius | Lock-screen relevance | Apple decides (relevance); test |

## 6. Backend phase (what the static version cannot do)

1. **Apple Wallet**: Pass Type ID + certificate from an Apple Developer account,
   `.pkpass` signing, the PassKit web service (register device, serve latest pass),
   APNs pushes for updates and lock-screen messages, `locations` for nearby.
2. **Google Wallet**: issuer account, loyalty class + objects, signed JWT
   "Save to Google Wallet" links, object updates and messages.
3. **Database** (e.g. Postgres with row-level security): shops, customers,
   cards, stamps, campaigns, messages, control-group assignments.
4. **Scheduler**: daily win-back, birthdays at 09:00, weather rules, weekly cap.
5. **Billing**: Stripe subscriptions, trial, plan limits.
6. **LLM** for campaign texts and translation.
