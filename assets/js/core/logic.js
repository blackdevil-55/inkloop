// Inkloop rules. Pure functions, no DOM, no network. See SPEC.md sections 3 and 4.

export const HOUR = 3600000;
export const DAY = 24 * HOUR;
export const CODE_WINDOW_MS = 20000;   // station code changes every 20 s (SPEC: O, E1/E2)
export const FRESH_WINDOWS = 3;        // a code is accepted within ±3 windows (clock skew)
export const WINBACK_FACTOR = 1.5;     // at risk when away > 1.5 × own rhythm
export const MARKETING_GAP_DAYS = 7;   // at most one marketing message a week
export const CONTROL_PCT = 10;         // ~1 in 10 customers held out

export const windowOf = (ms) => Math.floor(ms / CODE_WINDOW_MS);
export const msLeftInWindow = (ms) => CODE_WINDOW_MS - (ms % CODE_WINDOW_MS);

export function median(nums) {
  if (!nums.length) return null;
  const s = [...nums].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// Personal rhythm: median gap between visits in days. Needs at least 3 visits.
export function visitRhythmDays(times) {
  if (!times || times.length < 3) return null;
  const s = [...times].sort((a, b) => a - b);
  const gaps = [];
  for (let i = 1; i < s.length; i++) gaps.push((s[i] - s[i - 1]) / DAY);
  return median(gaps);
}

// 'new' | 'regular' | 'at_risk'. With fewer than 3 visits the shop's usual
// rhythm (fallbackDays) stands in for the customer's own.
export function customerStatus(times, now, fallbackDays = 14) {
  if (!times || !times.length) return 'new';
  const away = (now - Math.max(...times)) / DAY;
  const r = visitRhythmDays(times);
  if (r == null) return away > fallbackDays * 2 ? 'at_risk' : 'new';
  return away > r * WINBACK_FACTOR ? 'at_risk' : 'regular';
}

export function canStamp(lastAt, now, cooldownH) {
  if (!lastAt) return { ok: true, waitMs: 0 };
  const wait = lastAt + cooldownH * HOUR - now;
  return wait > 0 ? { ok: false, waitMs: wait } : { ok: true, waitMs: 0 };
}

// Stamps on a customer card = starting stamps + every accepted token, capped.
export function cardStamps(card, cfg) {
  const base = card.cardNo > 1 ? (cfg.thankYou || 0) : (cfg.welcome || 0);
  const sum = card.tokens.reduce((a, t) => a + t.n, 0);
  return Math.min(cfg.stamps, base + sum);
}

export function stampEvents(before, after, cfg) {
  const ev = [];
  const h = cfg.halfway && cfg.halfway.on ? cfg.halfway.at : 0;
  if (h && before < h && after >= h && after < cfg.stamps) ev.push('halfway');
  if (before < cfg.stamps && after >= cfg.stamps) ev.push('full');
  return ev;
}

export function isFresh(tok, now) {
  return Math.abs(windowOf(now) - tok.w) <= FRESH_WINDOWS;
}

// Customer side: accept a parsed station token onto a card.
export function acceptToken(card, tok, now, cfg) {
  if (!tok) return { ok: false, reason: 'invalid' };
  if (!isFresh(tok, now)) return { ok: false, reason: 'expired' };
  if (card.tokens.some((t) => t.mac === tok.mac) || (card.spent || []).includes(tok.mac)) return { ok: false, reason: 'duplicate' };
  const before = cardStamps(card, cfg);
  if (before >= cfg.stamps) return { ok: false, reason: 'full' };
  if (!tok.team) {
    const c = canStamp(card.lastSelfAt, now, cfg.cooldownH);
    if (!c.ok) return { ok: false, reason: 'cooldown', waitMs: c.waitMs };
  }
  const next = {
    ...card,
    tokens: [...card.tokens, { raw: tok.raw, mac: tok.mac, w: tok.w, n: tok.n, team: tok.team, loc: tok.loc, at: now }],
    lastSelfAt: tok.team ? card.lastSelfAt : now,
    history: [...(card.history || []), { at: now, n: tok.n, kind: tok.team ? 'team' : 'station' }],
  };
  const after = cardStamps(next, cfg);
  return { ok: true, card: next, added: after - before, events: stampEvents(before, after, cfg) };
}

// After redemption the next card starts with the thank-you stamps.
export function nextCard(card) {
  return {
    ...card, cardNo: (card.cardNo || 1) + 1, tokens: [], halfwayClaimed: false,
    spent: [...(card.spent || []), ...card.tokens.map((t) => t.mac)].slice(-200),
    rewards: (card.rewards || 0) + 1,
  };
}

// Station side: check a redeem payload's tokens (MACs already verified).
// Self-service tokens must be at least one cooldown apart.
export function checkRedeem(tokens, cfg, { cardNo = 1, mode = 'R', used = new Set() } = {}) {
  const reasons = [];
  const seen = new Set();
  let n = 0;
  const self = [];
  for (const t of tokens) {
    if (seen.has(t.mac)) { reasons.push('duplicate stamp'); continue; }
    seen.add(t.mac);
    if (used.has(mode + t.mac)) { reasons.push('stamp already redeemed'); continue; }
    if (!t.team) self.push(t.w);
    n += t.n;
  }
  self.sort((a, b) => a - b);
  const gapWindows = Math.floor((cfg.cooldownH * HOUR) / CODE_WINDOW_MS);
  for (let i = 1; i < self.length; i++) {
    if (self[i] - self[i - 1] < gapWindows) { reasons.push('two stamps inside one cooldown'); break; }
  }
  const base = cardNo > 1 ? (cfg.thankYou || 0) : (cfg.welcome || 0);
  const total = Math.min(cfg.stamps, base + n);
  const need = mode === 'H' ? cfg.halfway.at : cfg.stamps;
  if (total < need) reasons.push(`only ${total} of ${need} stamps`);
  return { ok: reasons.length === 0, total, need, reasons };
}

export function stampsForSpend(amount, per) {
  if (!(amount > 0) || !(per > 0)) return 0;
  return Math.floor(amount / per + 1e-9);
}

export function stampsForVisit(cfg, { amount = 0, items = 1 } = {}) {
  const m = cfg.perVisit || { mode: 'visit' };
  if (m.mode === 'spend') return Math.max(0, stampsForSpend(amount, m.amount));
  if (m.mode === 'item') return Math.max(1, Math.floor(items));
  return 1;
}

// levels: [{ name, min, perk }] ascending by min
export function vipLevel(metric, levels) {
  let cur = null;
  for (const l of levels) if (metric >= l.min) cur = l;
  return cur;
}

export function nextVip(metric, levels) {
  return levels.find((l) => metric < l.min) || null;
}

// Consecutive Monday-based weeks with at least one visit, ending this week
// (or last week if there's no visit yet this week).
export function weeklyStreak(times, now) {
  const wk = (t) => Math.floor((t - 4 * DAY) / (7 * DAY));
  const weeks = new Set(times.map(wk));
  let w = wk(now);
  if (!weeks.has(w)) w--;
  let n = 0;
  while (weeks.has(w)) { n++; w--; }
  return n;
}

export function hash32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export const inControlGroup = (id, pct = CONTROL_PCT) => hash32('ctl:' + id) % 100 < pct;

export function marketingAllowed(lastAt, now) {
  return !lastAt || now - lastAt >= MARKETING_GAP_DAYS * DAY;
}

// Lift of messaged customers over the held-out control group.
export function lift({ treated, treatedBack, control, controlBack }, minEach = 20) {
  if (treated < minEach || control < minEach) return { enough: false };
  const rateT = treatedBack / treated;
  const rateC = controlBack / control;
  return { enough: true, rateT, rateC, points: (rateT - rateC) * 100, extraVisits: Math.max(0, (rateT - rateC) * treated) };
}

// "customers per month × 12 × extra return visits × average revenue" (SPEC E1)
export function roi({ customersPerMonth, avgRevenue, extraReturnPct, planCostYear }) {
  const extraVisits = customersPerMonth * 12 * (extraReturnPct / 100);
  const extraRevenue = extraVisits * avgRevenue;
  const paybackDays = extraRevenue > 0 ? Math.ceil(planCostYear / (extraRevenue / 365)) : Infinity;
  return { extraVisits, extraRevenue, paybackDays };
}

export function chainMonthly(locations, base, included, tiers) {
  let total = base;
  for (let i = included + 1; i <= locations; i++) total += tiers.find((t) => i <= t.upTo).price;
  return total;
}

// A QR code scans from roughly 10 × its width away: cm of distance = mm of width.
export const scanDistanceCm = (qrMm) => Math.round(qrMm);

export function fillPlaceholders(text, vars) {
  return String(text).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

// birthday as 'MM-DD'
export function daysUntilBirthday(bday, now) {
  if (!bday || !/^\d{2}-\d{2}$/.test(bday)) return null;
  const d = new Date(now);
  const [m, day] = bday.split('-').map(Number);
  const today = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  let next = Date.UTC(d.getUTCFullYear(), m - 1, day);
  if (next < today) next = Date.UTC(d.getUTCFullYear() + 1, m - 1, day);
  return Math.round((next - today) / DAY);
}

export const shouldAskReview = (visitCount, asked) => visitCount === 3 && !asked;

// Double-stamp hours: rules [{ dow: [0..6], from: 'HH:MM', to: 'HH:MM' }] in local time
export function stampMultiplier(date, rules) {
  const dow = date.getDay();
  const mins = date.getHours() * 60 + date.getMinutes();
  const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  return (rules || []).some((r) => r.dow.includes(dow) && mins >= toMin(r.from) && mins < toMin(r.to)) ? 2 : 1;
}

// day: { tmax, tmin, precipMm, cloud }
export function weatherMatches(day, rule) {
  switch (rule.kind) {
    case 'rain': return day.precipMm >= (rule.min ?? 1);
    case 'snow': return day.precipMm >= 1 && day.tmax <= 1;
    case 'heat': return day.tmax >= (rule.min ?? 30);
    case 'cold': return day.tmax <= (rule.max ?? 8);
    case 'sun': return day.precipMm < 0.5 && (day.cloud ?? 0) < 40;
    default: return false;
  }
}

// Segments. rule: { field, op, value }. fields read a customer record:
// { visits: [{ at, amount, loc }], birthday, card: { stamps }, vip, loc }
const FIELDS = {
  visits: (c) => c.visits.length,
  daysSince: (c, now) => (c.visits.length ? (now - c.visits[c.visits.length - 1].at) / DAY : Infinity),
  stampsToGo: (c, now, cfg) => cfg.stamps - c.card.stamps,
  spend: (c) => c.visits.reduce((a, v) => a + (v.amount || 0), 0),
  vip: (c) => c.vipRank || 0,
  birthdayInDays: (c, now) => daysUntilBirthday(c.birthday, now) ?? Infinity,
  location: (c) => c.loc,
  status: (c) => c.status,
};

export const SEGMENT_FIELDS = Object.keys(FIELDS);

export function testRule(c, rule, now, cfg) {
  const v = FIELDS[rule.field](c, now, cfg);
  const x = rule.value;
  switch (rule.op) {
    case '>=': return v >= Number(x);
    case '<=': return v <= Number(x);
    case '=': return String(v) === String(x);
    case '!=': return String(v) !== String(x);
    default: return false;
  }
}

export function evaluateSegment(c, seg, now, cfg) {
  const rules = (seg.rules || []).slice(0, 20);
  if (!rules.length) return true;
  const r = rules.map((rule) => testRule(c, rule, now, cfg));
  return seg.mode === 'any' ? r.some(Boolean) : r.every(Boolean);
}
