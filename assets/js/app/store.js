// Owner app state, kept in this browser. The demo shop's customers are generated
// fresh from a fixed seed; anything you do on top is saved as an overlay.
import { newSecret, randomId } from '../core/codes.js';
import { shopFromIndustry, industry, defaultPrograms, defaultWheel, VIP_LEVELS, VIP_LEVELS_V1 } from '../config.js';
import { DEMO_SHOP, DEMO_SECRET } from '../core/demo-shop.js';
import { generateDemo, STAFF } from '../core/demo.js';
import { DAY } from '../core/logic.js';

const KEY = 'inkloop:owner:v1'; // internal storage key, kept so saved shops stay
export const bc = 'BroadcastChannel' in window ? new BroadcastChannel('inkloop') : null;

export const PERMS = { stamp: 'Stamp', redeem: 'Redeem rewards', bonus: 'Bonus stamps', cooldown: 'Override cooldown', passes: 'Sell passes', customers: 'See customers', stats: 'See stats', feedback: 'Read feedback' };
const ALL = Object.keys(PERMS);

export const SEGMENT_TEMPLATES = [
  { id: 'almost', name: 'Almost full', mode: 'all', rules: [{ field: 'stampsToGo', op: '<=', value: 2 }] },
  { id: 'away30', name: 'Not seen for 30 days', mode: 'all', rules: [{ field: 'daysSince', op: '>=', value: 30 }] },
  { id: 'bday', name: 'Birthday this week', mode: 'all', rules: [{ field: 'birthdayInDays', op: '<=', value: 7 }] },
  { id: 'risk', name: 'At risk', mode: 'all', rules: [{ field: 'status', op: '=', value: 'at_risk' }] },
  { id: 'vip', name: 'Regulars, 10+ visits', mode: 'all', rules: [{ field: 'visits', op: '>=', value: 10 }] },
];

function withDefaults(s) {
  return {
    currency: 'INR',
    locations: [{ id: 0, name: 'Main shop', lat: null, lng: null }],
    team: [{ id: 'owner', name: 'You', role: 'owner', perms: ALL, locs: 'all' }],
    segments: SEGMENT_TEMPLATES.map((x) => ({ ...x })),
    campaigns: [],
    automations: {
      winback: { on: true, bonus: 1 }, birthday: { on: true, bonus: 1 }, review: { on: true, link: '' },
      friend: { on: true, bonus: 1 }, double: { on: false, rules: [{ dow: [1, 2], from: '14:00', to: '17:00' }] },
      nearby: { on: false, text: 'You’re nearby! {toGo} more stamps to {reward}.' },
      weather: { on: false, rules: [{ kind: 'rain', when: 'tomorrow', hour: 9, text: 'Rain tomorrow? Come in, stay dry, and take a bonus stamp.' }] },
    },
    programs: defaultPrograms(s.industry),
    ...s,
  };
}

// Shops saved by an earlier version: add the games, and move untouched default levels to Bronze…Diamond.
function upgrade(s) {
  const P = s.programs || (s.programs = defaultPrograms(s.industry));
  if (!P.games) P.games = { wheel: defaultWheel(s.industry), bottle: { on: true } };
  if (P.vip && JSON.stringify(P.vip.levels) === JSON.stringify(VIP_LEVELS_V1)) P.vip.levels = VIP_LEVELS.map((l) => ({ ...l }));
  return s;
}

function seed() {
  const demo = withDefaults({
    ...DEMO_SHOP, secret: DEMO_SECRET, demo: true, createdAt: Date.now(),
    team: [
      { id: 'owner', name: 'You', role: 'owner', perms: ALL, locs: 'all' },
      { id: 's1', name: STAFF[0], role: 'manager', perms: ALL.filter((p) => p !== 'feedback'), locs: 'all' },
      { id: 's2', name: STAFF[1], role: 'staff', perms: ['stamp', 'redeem'], locs: [0] },
      { id: 's3', name: STAFF[2], role: 'staff', perms: ['stamp', 'redeem', 'bonus'], locs: [1] },
      { id: 's4', name: STAFF[3], role: 'staff', perms: ['stamp'], locs: [2] },
    ],
  });
  return { shops: { [demo.id]: demo }, activeId: demo.id, data: {}, overlay: {} };
}

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.shops && s.shops[s.activeId]) { Object.values(s.shops).forEach(upgrade); return s; }
  } catch { /* fresh start */ }
  return seed();
}

let state = load();
const listeners = new Set();
export const on = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
let silent = false;
const emit = (what) => { if (!silent) listeners.forEach((fn) => fn(what)); };

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn('Could not save', e); }
}
export const all = () => state;
export const shop = () => state.shops[state.activeId];
export const shops = () => Object.values(state.shops);

export function setActive(id) { state.activeId = id; cache = null; save(); emit('shop'); }
export function updateShop(patch, quiet = false) { Object.assign(shop(), patch); save(); if (!quiet) emit('shop'); }

export function createShop({ name, industryId, currency = 'INR' }) {
  const id = randomId(5);
  const t = industry(industryId);
  const s = withDefaults({ ...shopFromIndustry(industryId, name), id, secret: newSecret(), createdAt: Date.now(), currency, receipt: t.receipt[currency] });
  state.shops[id] = s;
  state.data[id] = { customers: [], messages: [] };
  state.activeId = id;
  cache = null;
  save();
  emit('shop');
  return s;
}

export function deleteShop(id) {
  delete state.shops[id];
  delete state.data[id];
  delete state.overlay[id];
  if (!Object.keys(state.shops).length) state = seed();
  state.activeId = Object.keys(state.shops)[0];
  cache = null;
  save();
  emit('shop');
}

export function resetDemo() {
  const fresh = seed();
  state.shops[DEMO_SHOP.id] = fresh.shops[DEMO_SHOP.id];
  delete state.overlay[DEMO_SHOP.id];
  state.activeId = DEMO_SHOP.id;
  cache = null;
  save();
  emit('shop');
}

// Customer and message records for the active shop.
let cache = null;
export function records() {
  const s = shop();
  if (cache && cache.id === s.id && cache.rev === rev) return cache;
  const now = Date.now();
  let base;
  if (s.demo) {
    const t = industry(s.industry);
    base = generateDemo(s, now, { receipt: t.receipt[s.currency] || 320, rhythm: t.rhythm });
  } else {
    base = JSON.parse(JSON.stringify(state.data[s.id] || { customers: [], messages: [] }));
  }
  const ov = state.overlay[s.id] || { visits: [], messages: [], customers: [], events: [] };
  const byId = new Map(base.customers.map((c) => [c.id, c]));
  for (const c of ov.customers || []) if (!byId.has(c.id)) { base.customers.push(c); byId.set(c.id, c); }
  for (const v of ov.visits || []) {
    const c = byId.get(v.customerId);
    if (c) { c.visits.push(v); c.visits.sort((a, b) => a.at - b.at); c.card.stamps = Math.min(s.stamps, (c.card.stamps || 0) + (v.n || 1)); }
  }
  for (const m of ov.messages || []) { base.messages.push(m); const c = byId.get(m.customerId); if (c && !m.control) c.lastMarketingAt = m.at; }
  cache = { id: s.id, rev, customers: base.customers, messages: base.messages, events: ov.events || [] };
  return cache;
}

let rev = 0;
function overlay() {
  const s = shop();
  state.overlay[s.id] = state.overlay[s.id] || { visits: [], messages: [], customers: [], events: [] };
  return state.overlay[s.id];
}
export function addEvent(e) { const o = overlay(); o.events.unshift({ at: Date.now(), ...e }); o.events = o.events.slice(0, 60); rev++; save(); emit('data'); }
export function addVisit(customerId, v) { overlay().visits.push({ customerId, at: Date.now(), amount: 0, loc: 0, source: 'team', staff: 0, ...v }); rev++; save(); emit('data'); }
export function addMessages(list) { overlay().messages.push(...list); rev++; save(); emit('data'); }
export function addCustomer(c) { overlay().customers.push(c); rev++; save(); emit('data'); return c; }

// Live events from the station and cards open in this browser.
bc && bc.addEventListener('message', (e) => {
  const d = e.data || {};
  const s = state.shops[d.shopId];
  if (!s || !['stamp', 'join', 'redeem'].includes(d.type)) return;
  const prev = state.activeId;
  silent = true;
  state.activeId = d.shopId;
  const recs = records();
  let c = recs.customers.find((x) => x.name === d.name && x.live);
  if (d.type === 'join' || !c) {
    c = c || addCustomer({ id: 'L' + randomId(4), name: d.name || 'Guest', live: true, joinedAt: Date.now(), visits: [], card: { stamps: s.welcome || 0, cardNo: 1 }, rewards: 0, home: 0 });
  }
  if (d.type === 'stamp') addVisit(c.id, { n: d.n || 1, source: d.team ? 'team' : 'station', amount: 0 });
  addEvent({ kind: d.type === 'join' ? 'New card' : d.type === 'redeem' ? 'Reward' : 'Stamp', name: d.name || 'Guest', n: d.n || 0 });
  state.activeId = prev;
  silent = false;
  cache = null;
  save();
  emit('data');
});

export const since = (days) => Date.now() - days * DAY;
