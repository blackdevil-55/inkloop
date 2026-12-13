// Dashboard numbers, computed from customer and message records.
import { DAY, visitRhythmDays, customerStatus, vipLevel, lift } from './logic.js';

export const VIP_DEFAULT = [
  { name: 'Bronze', min: 0, perk: '', color: '#B0793F' },
  { name: 'Silver', min: 10, perk: '5% off every visit', color: '#8E99A8' },
  { name: 'Gold', min: 25, perk: '10% off every visit', color: '#D4A72C' },
];

export function enrich(customers, now, { fallbackDays = 14, vip = VIP_DEFAULT } = {}) {
  return customers.map((c) => {
    const times = c.visits.map((v) => v.at);
    const last = times.length ? times[times.length - 1] : null;
    const value = c.visits.reduce((a, v) => a + (v.amount || 0), 0);
    const level = vipLevel(c.visits.length, vip);
    return {
      ...c, rhythm: visitRhythmDays(times), last, value,
      status: customerStatus(times, now, fallbackDays),
      vipRank: level ? vip.indexOf(level) : 0, vipName: level ? level.name : '',
      daysAway: last ? (now - last) / DAY : null,
    };
  });
}

const inRange = (t, from, to) => t >= from && t < to;

// Lift of messaged customers over the control group. Rates come from messages
// sent in [rateFrom, to) (more data); the extra visits apply to [from, to).
export function measured(messages, customers, from, to, rateFrom = from) {
  const pool = messages.filter((m) => m.kind !== 'friend' && inRange(m.at, rateFrom, to));
  const T = pool.filter((m) => !m.control);
  const C = pool.filter((m) => m.control);
  const L = lift({ treated: T.length, treatedBack: T.filter((m) => m.returnedAt).length, control: C.length, controlBack: C.filter((m) => m.returnedAt).length }, 10);
  const now = messages.filter((m) => m.kind !== 'friend' && !m.control && inRange(m.at, from, to));
  const back = now.filter((m) => m.returnedAt);
  const raw = back.reduce((a, m) => a + (m.revenue || 0), 0);
  const avg = back.length ? raw / back.length : 0;
  if (L.enough) {
    const extra = Math.max(0, (L.rateT - L.rateC) * now.length);
    return { ...L, extraVisits: extra, revenue: extra * avg, raw, backCount: back.length, label: 'measured' };
  }
  return { enough: false, revenue: raw * 0.7, raw, backCount: back.length, label: 'estimated' };
}

export function kpis(customers, messages, now) {
  const d30 = now - 30 * DAY;
  const d60 = now - 60 * DAY;
  const d90 = now - 90 * DAY;
  const cur = measured(messages, customers, d30, now, now - 180 * DAY);
  const prev = measured(messages, customers, d60, d30, now - 210 * DAY);
  const visitedIn = (c, a, b) => c.visits.some((v) => inRange(v.at, a, b));
  const active = customers.filter((c) => visitedIn(c, d90, now)).length;
  const activePrev = customers.filter((c) => visitedIn(c, d90 - 30 * DAY, d30)).length;
  const rr = (a, b, c2) => {
    const base = customers.filter((c) => visitedIn(c, a, b));
    return base.length ? base.filter((c) => visitedIn(c, b, c2)).length / base.length : 0;
  };
  return {
    broughtBack: cur.revenue, broughtBackPrev: prev.revenue, label: cur.label, lift: cur,
    customersBack: cur.backCount, customersBackPrev: prev.backCount,
    activeCards: active, activePrev,
    returnRate: rr(d60, d30, now), returnRatePrev: rr(d90, d60, d30),
  };
}

// Visits per week (Monday weeks), all visits and those brought back by a message.
export function weekly(customers, now, weeks = 12) {
  const wk = (t) => Math.floor((t - 4 * DAY) / (7 * DAY));
  const end = wk(now);
  const rows = Array.from({ length: weeks }, (_, i) => ({ week: end - weeks + 1 + i, all: 0, back: 0 }));
  const byWeek = new Map(rows.map((r) => [r.week, r]));
  for (const c of customers) for (const v of c.visits) {
    const r = byWeek.get(wk(v.at));
    if (r) { r.all++; if (v.broughtBy) r.back++; }
  }
  return rows.map((r) => {
    const monday = new Date(r.week * 7 * DAY + 4 * DAY);
    return { ...r, label: monday.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) };
  });
}

export function revenueByKind(messages, now, days = 30) {
  const from = now - days * DAY;
  const out = {};
  for (const m of messages) {
    if (m.control || !m.returnedAt || m.returnedAt < from) continue;
    out[m.kind] = (out[m.kind] || 0) + (m.revenue || 0);
  }
  return Object.entries(out).sort((a, b) => b[1] - a[1]);
}

export function liftByKind(messages, customers, now, days = 90) {
  const kinds = [...new Set(messages.map((m) => m.kind))].filter((k) => k !== 'friend');
  return Object.fromEntries(kinds.map((k) => [k, measured(messages.filter((m) => m.kind === k), customers, now - days * DAY, now)]));
}

export function activity(customers, now, limit = 8) {
  const ev = [];
  for (const c of customers) {
    const n = c.visits.length;
    c.visits.slice(-3).forEach((v, j) => {
      if (now - v.at > 3 * DAY) return;
      const idx = n - Math.min(3, n) + j;
      ev.push({ at: v.at, kind: idx === 0 ? 'New card' : v.broughtBy ? 'Back!' : 'Stamp', name: c.name, amount: v.broughtBy ? v.amount : 0, loc: v.loc });
    });
  }
  return ev.sort((a, b) => b.at - a.at).slice(0, limit);
}

export function csv(rows, cols) {
  const q = (v) => {
    const s = String(v ?? '');
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.map((c) => q(c.label)).join(','), ...rows.map((r) => cols.map((c) => q(c.get(r))).join(','))].join('\n');
}
