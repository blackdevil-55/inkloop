import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../assets/js/core/codes.js';
import { shopFromIndustry } from '../assets/js/config.js';
import { acceptToken, cardStamps, checkRedeem, windowOf, HOUR } from '../assets/js/core/logic.js';

const secret = C.newSecret();
const shop = { ...shopFromIndustry('cafe', 'Marigold Café'), id: 'mrg01' };

test('base64url round trip, including UTF-8 JSON', () => {
  const bytes = new Uint8Array([0, 1, 250, 251, 252, 253, 254, 255]);
  assert.deepEqual(C.unb64u(C.b64u(bytes)), bytes);
  assert.deepEqual(C.unpackJSON(C.packJSON({ n: 'Café ☕', x: [1, 2] })), { n: 'Café ☕', x: [1, 2] });
  assert.doesNotMatch(C.packJSON({ a: '???>>>' }), /[+/=]/);
});

test('token: make, parse, verify; 16 bytes → 22 chars', async () => {
  const t = await C.makeToken(secret, shop.id, { w: 88000123, loc: 2, n: 3, team: true });
  assert.equal(t.length, 22);
  const p = C.parseToken(t);
  assert.deepEqual([p.w, p.loc, p.n, p.team], [88000123, 2, 3, true]);
  assert.equal(await C.verifyToken(secret, shop.id, p), true);
});

test('token: wrong secret, other shop or edited bytes fail', async () => {
  const t = C.parseToken(await C.makeToken(secret, shop.id, { w: 5 }));
  assert.equal(await C.verifyToken(C.newSecret(), shop.id, t), false);
  assert.equal(await C.verifyToken(secret, 'other', t), false);
  const forged = { ...t, n: 9 };
  assert.equal(await C.verifyToken(secret, shop.id, forged), false);
  assert.equal(C.parseToken('nonsense'), null);
  assert.equal(C.parseToken(''), null);
});

test('end to end: phone collects tokens, station verifies the redeem payload', async () => {
  const cfg = shop; // 10 stamps, welcome 1, cooldown 3 h
  const t0 = Date.UTC(2026, 11, 1, 9);
  let card = { cardNo: 1, tokens: [], history: [] };
  for (let i = 0; i < 9; i++) {
    const now = t0 + i * 24 * HOUR;
    const tok = C.parseToken(await C.makeToken(secret, shop.id, { w: windowOf(now) }));
    const r = acceptToken(card, tok, now, cfg);
    assert.equal(r.ok, true, `stamp ${i}: ${r.reason}`);
    card = r.card;
  }
  assert.equal(cardStamps(card, cfg), 10);
  const payload = C.unpackRedeem(C.packRedeem(card, 'R'));
  assert.equal(payload.mode, 'R');
  assert.equal(payload.tokens.length, 9);
  for (const t of payload.tokens) assert.equal(await C.verifyToken(secret, shop.id, t), true);
  assert.equal(checkRedeem(payload.tokens, cfg, { cardNo: payload.cardNo }).ok, true);
});

test('public config survives the trip through a link', () => {
  const p = C.publicConfig({ ...shop, logo: 'data:image/png;base64,xxx' });
  assert.equal(p.l, undefined, 'data-URL logos are not put in links');
  const back = C.shopFromPublic(C.unpackJSON(C.packJSON(p)));
  for (const k of ['id', 'name', 'stamps', 'reward', 'symbol', 'shape', 'style', 'ink', 'cooldownH', 'welcome', 'thankYou']) {
    assert.deepEqual(back[k], shop[k], k);
  }
  assert.deepEqual(back.halfway, shop.halfway);
  assert.equal(back.page.headline, shop.page.headline);
  const link = C.joinLink('https://x.github.io/inkloop/', shop);
  assert.ok(link.length < 700, `join link is ${link.length} chars`);
});

test('hash parsing and site base', () => {
  assert.deepEqual(C.parseHash('#j=abc&t=def'), { j: 'abc', t: 'def' });
  assert.equal(C.siteBase(new URL('https://u.github.io/inkloop/card/#j=1')), 'https://u.github.io/inkloop/');
  assert.equal(C.siteBase(new URL('https://u.github.io/inkloop/')), 'https://u.github.io/inkloop/');
  assert.equal(C.siteBase(new URL('https://u.github.io/inkloop/index.html')), 'https://u.github.io/inkloop/');
  assert.equal(C.siteBase(new URL('http://localhost:8080/app/index.html')), 'http://localhost:8080/');
});
