import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../assets/js/core/codes.js';
import * as L from '../assets/js/core/logic.js';
import { shopFromIndustry, VIP_LEVELS, VIP_LEVELS_V1, defaultWheel, upgradeShop, BRAND } from '../assets/js/config.js';
import { VIP_DEFAULT } from '../assets/js/core/analytics.js';
import { wheelSVG, oddsHTML } from '../assets/js/core/wheel.js';
import { translator, DICTS } from '../assets/js/core/i18n.js';

const secret = C.newSecret();
const shop = { ...shopFromIndustry('restaurant', 'Spice Route'), id: 'spice1' };
const weights = (w) => w.slices.map((x) => x.weight);

test('brand name and five metal membership levels', () => {
  assert.equal(BRAND.name, 'digtialcards.online');
  assert.deepEqual(VIP_LEVELS.map((l) => l.name), ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond']);
  assert.equal(VIP_DEFAULT, VIP_LEVELS);
  const mins = VIP_LEVELS.map((l) => l.min);
  assert.deepEqual([...mins].sort((a, b) => a - b), mins, 'levels go up by visits');
  assert.equal(L.vipLevel(0, VIP_LEVELS).name, 'Bronze');
  assert.equal(L.vipLevel(9, VIP_LEVELS).name, 'Bronze');
  assert.equal(L.vipLevel(10, VIP_LEVELS).name, 'Silver');
  assert.equal(L.vipLevel(49, VIP_LEVELS).name, 'Gold');
  assert.equal(L.vipLevel(50, VIP_LEVELS).name, 'Platinum');
  assert.equal(L.vipLevel(250, VIP_LEVELS).name, 'Diamond');
  assert.equal(L.nextVip(60, VIP_LEVELS).name, 'Diamond');
  assert.equal(L.nextVip(100, VIP_LEVELS), null);
});

test('every language has the game and level texts', () => {
  const keys = Object.keys(DICTS.en).filter((k) => /^(lv_|member|nextLevel$|perk|topLevel|spin|odds|won|validUntil|showPrize|prizeShow|yourPrizes|usedIt|prizeExpired|tableGame|games|bottle|players|addName|namePh|needTwo|maxNames|dare|resultLine|fair|wheelInfo|myCards|shopGame|remove|clearAll)/.test(k));
  assert.ok(keys.length >= 45);
  for (const lang of Object.keys(DICTS)) for (const k of keys) assert.ok(DICTS[lang][k], `${lang}.${k}`);
  const te = translator('te');
  assert.equal(te('resultLine', { name: 'రవి', dare: te('darePays') }), 'రవి బిల్లు కడతారు!');
  assert.equal(te('resultLine', { name: 'రవి', dare: te('dareSings') }), 'రవి పాట పాడతారు!');
  assert.equal(translator('en')('nextLevel', { n: 1, level: 'Gold' }), '1 more visit to Gold');
  assert.equal(translator('en')('nextLevel', { n: 4, level: 'Gold' }), '4 more visits to Gold');
});

test('weighted pick follows the chances exactly and never returns an empty slice', () => {
  const w = [40, 30, 15, 10, 5];
  const N = 20000;
  const counts = new Array(w.length).fill(0);
  for (let i = 0; i < N; i++) counts[L.pickWeighted((i + 0.5) / N, w)]++;
  assert.deepEqual(counts, w.map((x) => (x * N) / 100));
  assert.equal(L.pickWeighted(0, [0, 5, 0]), 1);
  assert.equal(L.pickWeighted(0.9999999, [0, 5, 0]), 1);
  assert.equal(L.pickWeighted(0.5, [0, 0]), -1);
  assert.equal(L.pickWeighted(0.5, [-3, 2]), 1);
  assert.deepEqual(L.percents([1, 1, 1]).reduce((a, b) => a + b, 0), 100);
  assert.deepEqual(L.percents([40, 30, 15, 10, 5]), [40, 30, 15, 10, 5]);
});

test('the wheel stops inside the chosen slice, never on an edge', () => {
  const w = weights(defaultWheel('cafe'));
  const arcs = L.wheelArcs(w);
  assert.ok(Math.abs(arcs[arcs.length - 1][1] - 360) < 1e-9);
  for (let i = 0; i < w.length; i++) {
    for (const r2 of [0, 0.25, 0.5, 0.999]) {
      const turn = L.wheelTurn(w, i, r2);
      assert.ok(turn >= 6 * 360, 'spins at least six times');
      const under = (360 - (turn % 360)) % 360;
      const [s, e] = arcs[i];
      assert.ok(under > s + 0.19 * (e - s) && under < e - 0.19 * (e - s), `slice ${i}, r2 ${r2}: ${under} in ${s}-${e}`);
    }
  }
});

test('bottle spin: same chance for everyone, points at the picked seat', () => {
  for (const n of [2, 3, 5, 12]) {
    const counts = new Array(n).fill(0);
    const N = n * 1000;
    for (let i = 0; i < N; i++) counts[L.bottlePick((i + 0.5) / N, n)]++;
    assert.ok(counts.every((c) => c === 1000), `n=${n}: ${counts}`);
    for (let i = 0; i < n; i++) {
      const turn = L.bottleTurn(i, n, 0.7);
      const at = turn % 360;
      const seat = (i * 360) / n;
      const diff = Math.min(Math.abs(at - seat), 360 - Math.abs(at - seat));
      assert.ok(diff <= 0.3 * (360 / n) + 1e-9, `n=${n} seat ${i}: points at ${at}`);
      assert.ok(turn >= 5 * 360);
    }
  }
  assert.equal(L.bottlePick(0.5, 0), -1);
});

test('public config carries the wheel and custom levels; defaults stay out of the link', () => {
  const p = C.publicConfig(shop);
  assert.equal(p.v, undefined, 'default levels are not in the link');
  const back = C.shopFromPublic(C.unpackJSON(C.packJSON(p)));
  assert.deepEqual(back.games.wheel, shop.programs.games.wheel);
  assert.equal(back.games.bottle.on, true);
  assert.deepEqual(back.vip.levels.map((l) => l.name), VIP_LEVELS.map((l) => l.name));
  const custom = { ...shop, programs: { ...shop.programs, vip: { on: true, levels: [{ name: 'Regular', min: 0, perk: '', color: '#111111' }, { name: 'Family', min: 5, perk: 'Free chai', color: '#222222' }] } } };
  const b2 = C.shopFromPublic(C.unpackJSON(C.packJSON(C.publicConfig(custom))));
  assert.deepEqual(b2.vip.levels, custom.programs.vip.levels);
  const off = { ...shop, programs: { ...shop.programs, vip: { on: false, levels: [] }, games: { wheel: { ...shop.programs.games.wheel, on: false }, bottle: { on: false } } } };
  const b3 = C.shopFromPublic(C.unpackJSON(C.packJSON(C.publicConfig(off))));
  assert.equal(b3.vip.on, false);
  assert.equal(b3.games.wheel.on, false);
  assert.equal(b3.games.bottle.on, false);
  // The station rebuilds links from a config it read back: nothing may get lost on the way.
  for (const sh of [shop, custom, off]) {
    const once = C.publicConfig(sh);
    assert.deepEqual(C.publicConfig(C.shopFromPublic(once)), once);
    assert.deepEqual(C.publicConfig(C.shopFromPublic(once), { lite: true }), C.publicConfig(sh, { lite: true }));
  }
  // A link made before games existed: no wheel, default levels.
  const old = C.shopFromPublic({ i: 'x', n: 'Old', c: '#000000', s: 10, r: 'Free coffee' });
  assert.equal(old.games.wheel.on, false);
  assert.equal(old.vip.levels.length, 5);
  for (const [k, v] of [['join', C.joinLink('https://blackdevil-55.github.io/inkloop/', shop)], ['stamp', C.stampLink('https://blackdevil-55.github.io/inkloop/', shop, 'A'.repeat(22))]]) {
    assert.ok(v.length < 700, `${k} link is ${v.length} chars`);
  }
});

test('prize ticket: the station re-derives the same slice, and catches forgery, reuse and expiry', async () => {
  const wheel = shop.programs.games.wheel;
  const w = weights(wheel);
  const now = Date.UTC(2026, 11, 14, 12);
  const raw = await C.makeToken(secret, shop.id, { w: L.windowOf(now) });
  const cid = C.newCardId();
  const [r1] = await C.spinSeed(raw, cid);
  const idx = L.pickWeighted(r1, w);
  const code = C.packSpin({ raw, cid, idx, hash: L.wheelHash(wheel.slices) });
  const sp = C.unpackSpin(code);
  assert.equal(sp.idx, idx);
  assert.equal(sp.cid, cid);
  assert.equal(sp.hash, L.wheelHash(wheel.slices));
  assert.equal(await C.verifyToken(secret, shop.id, sp.token), true);
  const [again] = await C.spinSeed(sp.token.raw, sp.cid);
  assert.equal(L.pickWeighted(again, w), idx, 'station gets the same slice');
  // Not a redeem payload, and a redeem payload is not a prize.
  assert.equal(C.unpackRedeem(code), null);
  assert.equal(C.unpackSpin(C.packRedeem({ tokens: [{ raw }], cardNo: 1 }, 'R')), null);
  assert.equal(C.unpackSpin('nonsense'), null);
  // A token signed by another shop fails the signature check.
  const other = C.unpackSpin(C.packSpin({ raw: await C.makeToken(C.newSecret(), shop.id, { w: L.windowOf(now) }), cid, idx, hash: 1 }));
  assert.equal(await C.verifyToken(secret, shop.id, other.token), false);
  // Validity window: 7 days by default.
  assert.equal(L.prizeStatus(sp.token.w, now + 6 * L.DAY, wheel.valid), 'ok');
  assert.equal(L.prizeStatus(sp.token.w, now + 8 * L.DAY, wheel.valid), 'expired');
  assert.equal(L.prizeStatus(sp.token.w + 100, now, wheel.valid), 'future');
  // Changing the wheel changes its fingerprint.
  assert.notEqual(L.wheelHash([...wheel.slices, { label: 'Free naan', weight: 1 }]), L.wheelHash(wheel.slices));
});

test('different cards get independent spins from the same stamp code', async () => {
  const raw = await C.makeToken(secret, shop.id, { w: 123456 });
  const seen = new Set();
  for (let i = 0; i < 40; i++) seen.add((await C.spinSeed(raw, C.newCardId()))[0].toFixed(6));
  assert.ok(seen.size >= 39);
  const a = await C.spinSeed(raw, 'AAAAAAAA');
  const b = await C.spinSeed(raw, 'AAAAAAAA');
  assert.deepEqual(a, b, 'same card, same code: same spin');
});

test('visits count across full cards and old cards count their history', () => {
  const cfg = { ...shop, cooldownH: 0 };
  let card = { cardNo: 1, tokens: [], history: [{ at: 1, n: 1, kind: 'welcome' }, { at: 2, n: 1, kind: 'station' }] };
  assert.equal(L.visitsOf(card), 1);
  const now = Date.UTC(2026, 11, 14, 9);
  const tok = { raw: 'x', mac: 'm1', w: L.windowOf(now), n: 2, team: true, loc: 0 };
  const r = L.acceptToken(card, tok, now, cfg);
  assert.equal(r.ok, true);
  assert.equal(r.card.visits, 2);
  card = L.nextCard(r.card);
  assert.equal(L.visitsOf(card), 2, 'a new card keeps the visits');
});

test('wheel drawing escapes labels and shows every chance', () => {
  const svg = wheelSVG([{ label: '<b>10% off</b>', weight: 3 }, { label: 'Free "chai"', weight: 1 }]);
  assert.doesNotMatch(svg, /<b>/);
  assert.match(svg, /&lt;b&gt;10% off/);
  const odds = oddsHTML([{ label: 'A', weight: 3 }, { label: 'B', weight: 1 }]);
  assert.match(odds, /75%/);
  assert.match(odds, /25%/);
});

test('a shop saved by the earlier version gets the games and the five levels', () => {
  const old = JSON.parse(JSON.stringify({ ...shopFromIndustry('cafe', 'Old Cafe'), id: 'old1' }));
  delete old.programs.games;
  old.programs.vip.levels = JSON.parse(JSON.stringify(VIP_LEVELS_V1));
  upgradeShop(old);
  assert.equal(old.programs.games.wheel.on, true);
  assert.equal(old.programs.games.bottle.on, true);
  assert.deepEqual(old.programs.vip.levels.map((l) => l.name), ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond']);
  // Levels an owner changed stay as they are.
  const custom = { ...shopFromIndustry('cafe', 'Mine'), id: 'm1' };
  custom.programs.vip.levels = [{ name: 'Regular', min: 0, perk: '', color: '#111111' }];
  upgradeShop(custom);
  assert.equal(custom.programs.vip.levels[0].name, 'Regular');
  // The station turns the upgraded shop into a link that carries the wheel.
  assert.ok(Array.isArray(C.publicConfig(old, { lite: true }).g));
  const noPrograms = { ...shopFromIndustry('restaurant', 'Very old'), id: 'v0' };
  delete noPrograms.programs;
  assert.ok(Array.isArray(C.publicConfig(upgradeShop(noPrograms)).g));
});
