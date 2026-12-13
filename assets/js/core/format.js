import { CURRENCIES } from '../config.js';

export function money(v, cur = 'INR', digits) {
  const c = CURRENCIES[cur] || CURRENCIES.USD;
  const d = digits ?? (Math.abs(v) >= 100 || Number.isInteger(v) ? 0 : 2);
  return new Intl.NumberFormat(c.locale, { style: 'currency', currency: cur, maximumFractionDigits: d, minimumFractionDigits: d }).format(v);
}

export const num = (v) => new Intl.NumberFormat('en-US').format(Math.round(v));

export function ago(ms, now = Date.now()) {
  const s = (now - ms) / 1000;
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  const d = Math.round(s / 86400);
  if (d === 1) return 'yesterday';
  if (d < 14) return `${d} days ago`;
  return `${Math.round(d / 7)} wks ago`;
}

export function duration(ms) {
  const m = Math.max(1, Math.ceil(ms / 60000));
  const h = Math.floor(m / 60);
  return h ? `${h} h ${m % 60} min` : `${m} min`;
}

export function rhythmText(days) {
  if (days == null) return '—';
  if (days < 1.5) return 'daily';
  if (days < 10) return `every ${Math.round(days)} days`;
  return `every ${Math.round(days / 7)} wks`;
}

export function awayText(days) {
  if (days < 1) return 'today';
  if (days < 14) return `${Math.round(days)} days`;
  return `${Math.round(days / 7)} wks`;
}

export const initials = (name) => String(name).split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
