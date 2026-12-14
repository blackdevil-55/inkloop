// Signed stamp tokens and compact links. See SPEC.md section 4.
// Uses WebCrypto (browsers on https, and Node 20+).
import { DEFAULT_REWARD_STUDIO, VIP_LEVELS } from '../config.js';

const enc = new TextEncoder();
const dec = new TextDecoder();

export function b64u(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function unb64u(str) {
  let s = String(str).replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export const packJSON = (obj) => b64u(enc.encode(JSON.stringify(obj)));
export const unpackJSON = (str) => JSON.parse(dec.decode(unb64u(str)));

export const randomId = (bytes = 6) => b64u(crypto.getRandomValues(new Uint8Array(bytes)));
export const newSecret = () => randomId(32);

const keys = new Map();
async function hmacKey(secret) {
  if (!keys.has(secret)) {
    keys.set(secret, crypto.subtle.importKey('raw', unb64u(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']));
  }
  return keys.get(secret);
}

async function mac8(secret, shopId, w, loc, n, flags) {
  const data = enc.encode(`IL1|${shopId}|${w}|${loc}|${n}|${flags}`);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(secret), data));
  return sig.slice(0, 8);
}

// token = ver(1) | flags(1) | window(u32) | loc(u8) | n(u8) | mac(8) → 16 bytes
export async function makeToken(secret, shopId, { w, loc = 0, n = 1, team = false }) {
  const flags = team ? 1 : 0;
  const b = new Uint8Array(16);
  b[0] = 1;
  b[1] = flags;
  new DataView(b.buffer).setUint32(2, w);
  b[6] = loc;
  b[7] = n;
  b.set(await mac8(secret, shopId, w, loc, n, flags), 8);
  return b64u(b);
}

function tokenFromBytes(b, raw) {
  if (b.length !== 16 || b[0] !== 1 || b[7] < 1) return null;
  const dv = new DataView(b.buffer, b.byteOffset, 16);
  return { raw, flags: b[1], team: !!(b[1] & 1), w: dv.getUint32(2), loc: b[6], n: b[7], mac: b64u(b.slice(8, 16)) };
}

export function parseToken(str) {
  try { return tokenFromBytes(unb64u(str), str); } catch { return null; }
}

export async function verifyToken(secret, shopId, tok) {
  return b64u(await mac8(secret, shopId, tok.w, tok.loc, tok.n, tok.flags)) === tok.mac;
}

// Redeem / halfway payload shown by the card: ver(2) | mode | cardNo | count | tokens…
export function packRedeem(card, mode = 'R') {
  const toks = card.tokens.map((t) => unb64u(t.raw));
  const b = new Uint8Array(4 + toks.length * 16);
  b[0] = 2;
  b[1] = mode.charCodeAt(0);
  b[2] = Math.min(255, card.cardNo || 1);
  b[3] = toks.length;
  toks.forEach((t, i) => b.set(t, 4 + i * 16));
  return b64u(b);
}

export function unpackRedeem(str) {
  try {
    const b = unb64u(str);
    if (b[0] !== 2 || b.length !== 4 + b[3] * 16) return null;
    const tokens = [];
    for (let i = 0; i < b[3]; i++) {
      const tb = b.slice(4 + i * 16, 20 + i * 16);
      const t = tokenFromBytes(tb, b64u(tb));
      if (!t) return null;
      tokens.push(t);
    }
    return { mode: String.fromCharCode(b[1]), cardNo: b[2], tokens };
  } catch { return null; }
}

// Membership levels travel only when they differ from the default five (0 = levels switched off).
function vipPublic(vip) {
  if (!vip) return undefined;
  if (vip.on === false) return 0;
  const lv = (vip.levels || []).map((l) => [l.name, l.min, l.perk || '', l.color || '']);
  return JSON.stringify(lv) === JSON.stringify(VIP_LEVELS.map((l) => [l.name, l.min, l.perk, l.color])) ? undefined : lv;
}

// Games: [wheel ? [validHours, [[label, weight], …]] : 0, bottle ? 1 : 0]; left out when both are off.
function gamesPublic(g) {
  if (!g) return undefined;
  const w = g.wheel && g.wheel.on && g.wheel.slices && g.wheel.slices.length ? [g.wheel.valid, g.wheel.slices.map((x) => [x.label, x.weight])] : 0;
  const b = g.bottle && g.bottle.on ? 1 : 0;
  return w || b ? [w, b] : undefined;
}

// What the customer's phone needs to know about a shop, with short keys and
// defaults left out so the QR codes stay small. Images travel only as https links.
const DEF = { sh: 'symbol', sp: 'round', st: 'inked', ls: 'gift', w: 1, ty: 1, cd: 4, b: 1, pv: 0 };
const SDEF = DEFAULT_REWARD_STUDIO;

export function publicConfig(shop, { lite = false } = {}) {
  const httpsOnly = (u) => (u && /^https:\/\//.test(u) ? u : undefined);
  const s = shop.studio || SDEF;
  const o = {
    i: shop.id, n: shop.name, c: shop.color, s: shop.stamps, r: shop.reward,
    sh: shop.stampShows, sy: shop.symbol, in: shop.initials, sp: shop.shape, st: shop.style,
    k: shop.ink, ls: shop.lastSlot,
    h: shop.halfway && shop.halfway.on ? [shop.halfway.at, shop.halfway.gift] : 0,
    w: shop.welcome, ty: shop.thankYou, cd: shop.cooldownH,
    a: [shop.ask.name ? 1 : 0, shop.ask.birthday ? 1 : 0, shop.ask.contact],
    l: httpsOnly(shop.logo), b: shop.branding ? 1 : 0,
    rs: [s.finish, s.effect, s.finale, s.ticket, s.headline === SDEF.headline ? 0 : s.headline, s.message === SDEF.message ? 0 : s.message, s.intensity, s.sound ? 1 : 0],
    pv: shop.perVisit && shop.perVisit.mode !== 'visit' ? [shop.perVisit.mode, shop.perVisit.amount] : 0,
    // An owner's shop keeps these under programs; a config read back from a link has them at the top.
    v: vipPublic(shop.programs ? shop.programs.vip : shop.vip),
    g: gamesPublic(shop.programs ? shop.programs.games : shop.games),
  };
  if (!lite) o.pg = [shop.page.headline, shop.page.text, shop.page.hours, shop.page.address, shop.page.instagram];
  else o.z = 1; // station links change every 20 s: the signup texts ride on the poster link only
  for (const k of Object.keys(o)) if (o[k] === undefined || JSON.stringify(o[k]) === JSON.stringify(DEF[k])) delete o[k];
  if (JSON.stringify(o.rs) === JSON.stringify([SDEF.finish, SDEF.effect, SDEF.finale, SDEF.ticket, 0, 0, SDEF.intensity, 1])) delete o.rs;
  return o;
}

export function shopFromPublic(p) {
  const v = (k) => (p[k] === undefined ? DEF[k] : p[k]);
  const pg = p.pg || [];
  const rs = p.rs || [];
  return {
    id: p.i, name: p.n, color: p.c, stamps: p.s, reward: p.r,
    stampShows: v('sh') === 'logo' && !p.l ? 'symbol' : v('sh'), symbol: p.sy, initials: p.in, shape: v('sp'), style: v('st'),
    ink: p.k, lastSlot: v('ls'),
    halfway: p.h ? { on: true, at: p.h[0], gift: p.h[1] } : { on: false, at: 0, gift: '' },
    welcome: v('w'), thankYou: v('ty'), cooldownH: v('cd'),
    ask: { name: !!(p.a && p.a[0]), birthday: !!(p.a && p.a[1]), contact: (p.a && p.a[2]) || 'none' },
    page: { headline: pg[0] || '', text: pg[1] || '', hours: pg[2] || '', address: pg[3] || '', instagram: pg[4] || '' },
    logo: p.l || '', branding: !!v('b'),
    studio: {
      finish: rs[0] || SDEF.finish, effect: rs[1] || SDEF.effect, finale: rs[2] || SDEF.finale, ticket: rs[3] || SDEF.ticket,
      headline: rs[4] || SDEF.headline, message: rs[5] || SDEF.message, intensity: rs[6] || SDEF.intensity, sound: rs[7] !== 0,
    },
    perVisit: v('pv') ? { mode: p.pv[0], amount: p.pv[1] } : { mode: 'visit', amount: 0 },
    vip: p.v === 0 ? { on: false, levels: [] }
      : { on: true, levels: Array.isArray(p.v) ? p.v.map(([name, min, perk, color]) => ({ name, min, perk, color })) : VIP_LEVELS.map((l) => ({ ...l })) },
    games: {
      wheel: Array.isArray(p.g) && p.g[0] ? { on: true, valid: p.g[0][0], slices: p.g[0][1].map(([label, weight]) => ({ label, weight })) } : { on: false, valid: 0, slices: [] },
      bottle: { on: !!(Array.isArray(p.g) && p.g[1]) },
    },
  };
}

// Spin-the-wheel prize shown by the card: ver(3) | 'W' | slice | wheel hash(2) | stamp token(16) | card id(6).
// The station checks the token's signature and works the slice out again from the token and card id.
export function packSpin({ raw, cid, idx, hash }) {
  const tok = unb64u(raw);
  const id = unb64u(cid);
  if (tok.length !== 16 || id.length !== 6) throw new Error('bad spin');
  const b = new Uint8Array(27);
  b[0] = 3;
  b[1] = 87; // 'W'
  b[2] = idx & 255;
  b[3] = (hash >> 8) & 255;
  b[4] = hash & 255;
  b.set(tok, 5);
  b.set(id, 21);
  return b64u(b);
}

export function unpackSpin(str) {
  try {
    const b = unb64u(str);
    if (b.length !== 27 || b[0] !== 3 || b[1] !== 87) return null;
    const tb = b.slice(5, 21);
    const token = tokenFromBytes(tb, b64u(tb));
    if (!token) return null;
    return { idx: b[2], hash: (b[3] << 8) | b[4], token, cid: b64u(b.slice(21, 27)) };
  } catch { return null; }
}

// Two numbers in [0, 1) from a stamp token and a card id: which slice, and where in it the wheel stops.
export async function spinSeed(raw, cid) {
  const tok = unb64u(raw);
  const id = unb64u(cid);
  const data = new Uint8Array(tok.length + id.length + 4);
  data.set(tok, 0);
  data.set(id, tok.length);
  data.set(enc.encode('spin'), tok.length + id.length);
  const h = new DataView(await crypto.subtle.digest('SHA-256', data));
  return [h.getUint32(0) / 2 ** 32, h.getUint32(4) / 2 ** 32];
}

export const newCardId = () => randomId(6);

// Links. `base` is the site root URL (ends with /).
export const joinLink = (base, shop) => `${base}card/#j=${packJSON(publicConfig(shop))}`;
export const stampLink = (base, shop, token) => `${base}card/#j=${packJSON(publicConfig(shop, { lite: true }))}&t=${token}`;
export const pairLink = (base, shop, secret) => `${base}station/#p=${packJSON({ cfg: publicConfig(shop), sec: secret, loc: 0 })}`;

export function parseHash(hash) {
  const out = {};
  String(hash || '').replace(/^#/, '').split('&').forEach((part) => {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i)] = part.slice(i + 1);
  });
  return out;
}

// Site root URL from any page of this site (pages live one folder deep or at root).
export function siteBase(loc = location) {
  const u = new URL(loc.href);
  u.hash = '';
  u.search = '';
  const path = u.pathname.replace(/[^/]*$/, '');
  const root = /\/(app|card|station|games)\/$/.test(path) ? path.replace(/(app|card|station|games)\/$/, '') : path;
  return u.origin + root;
}
