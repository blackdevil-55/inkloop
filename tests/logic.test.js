import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../assets/js/core/logic.js';

const { DAY, HOUR } = L;
const NOW = Date.UTC(2026, 11, 14, 10, 0, 0);
const cfg = { stamps: 10, welcome: 1, thankYou: 1, cooldownH: 4, halfway: { on: true, at: 5, gift: 'Cookie' } };
const tok = (w, extra = {}) => ({ raw: 'r' + w + (extra.n || 1), mac: 'm' + w + (extra.n || 1) + (extra.team ? 't' : ''), w, n: 1, team: false, loc: 0, ...extra });

test('rhythm needs 3 visits and uses the median gap', () => {
  assert.equal(L.visitRhythmDays([NOW, NOW - 7 * DAY]), null);
  assert.equal(L.visitRhythmDays([NOW - 28 * DAY, NOW - 21 * DAY, NOW - 14 * DAY, NOW]), 7);
  assert.equal(L.visitRhythmDays([0, 2 * DAY, 4 * DAY, 30 * DAY]), 2);
});

test('observed sample: "every 4 wks, gone 7 wks" is at risk (SPEC E1)', () => {
  const last = NOW - 49 * DAY;
  const times = [last - 56 * DAY, last - 28 * DAY, last];
  assert.equal(L.customerStatus(times, NOW), 'at_risk');
});

test('a customer inside 1.5 × rhythm is a regular', () => {
  const last = NOW - 4 * DAY;
  assert.equal(L.customerStatus([last - 42 * DAY, last - 21 * DAY, last], NOW), 'regular');
  // exactly 1.5 × is not yet at risk
  const l2 = NOW - 42 * DAY;
  assert.equal(L.customerStatus([l2 - 56 * DAY, l2 - 28 * DAY, l2], NOW), 'regular');
});

test('few visits: new until twice the shop rhythm has passed', () => {
  assert.equal(L.customerStatus([NOW - 3 * DAY], NOW, 7), 'new');
  assert.equal(L.customerStatus([NOW - 20 * DAY], NOW, 7), 'at_risk');
  assert.equal(L.customerStatus([], NOW), 'new');
});

test('cooldown blocks a second stamp and reports the wait', () => {
  assert.deepEqual(L.canStamp(null, NOW, 4), { ok: true, waitMs: 0 });
  const r = L.canStamp(NOW - HOUR, NOW, 4);
  assert.equal(r.ok, false);
  assert.equal(r.waitMs, 3 * HOUR);
  assert.equal(L.canStamp(NOW - 4 * HOUR, NOW, 4).ok, true);
});

test('stamp events: halfway and full fire once', () => {
  assert.deepEqual(L.stampEvents(4, 5, cfg), ['halfway']);
  assert.deepEqual(L.stampEvents(5, 6, cfg), []);
  assert.deepEqual(L.stampEvents(9, 10, cfg), ['full']);
  assert.deepEqual(L.stampEvents(3, 10, cfg), ['full']);
});

test('acceptToken: fresh token adds a stamp on top of the welcome stamp', () => {
  const card = { cardNo: 1, tokens: [], history: [] };
  const w = L.windowOf(NOW);
  const r = L.acceptToken(card, tok(w), NOW, cfg);
  assert.equal(r.ok, true);
  assert.equal(L.cardStamps(r.card, cfg), 2);
  assert.equal(r.added, 1);
});

test('acceptToken: expired, duplicate and cooldown are refused', () => {
  const w = L.windowOf(NOW);
  const card = { cardNo: 1, tokens: [], history: [] };
  assert.equal(L.acceptToken(card, tok(w - 10), NOW, cfg).reason, 'expired');
  const once = L.acceptToken(card, tok(w), NOW, cfg).card;
  assert.equal(L.acceptToken(once, tok(w), NOW, cfg).reason, 'duplicate');
  const r = L.acceptToken(once, tok(w + 1), NOW + 20000, cfg);
  assert.equal(r.reason, 'cooldown');
});

test('acceptToken: team tokens skip the cooldown and can add several stamps', () => {
  const w = L.windowOf(NOW);
  const card = L.acceptToken({ cardNo: 1, tokens: [], history: [] }, tok(w), NOW, cfg).card;
  const r = L.acceptToken(card, tok(w, { team: true, n: 3 }), NOW + 1000, cfg);
  assert.equal(r.ok, true);
  assert.equal(L.cardStamps(r.card, cfg), 5);
  assert.deepEqual(r.events, ['halfway']);
});

test('acceptToken: a full card takes no more stamps', () => {
  const w = L.windowOf(NOW);
  const card = { cardNo: 1, tokens: [tok(w - 1, { team: true, n: 9 })], history: [] };
  assert.equal(L.cardStamps(card, cfg), 10);
  assert.equal(L.acceptToken(card, tok(w, { team: true }), NOW, cfg).reason, 'full');
});

test('nextCard starts with thank-you stamps and remembers spent tokens', () => {
  const card = { cardNo: 1, tokens: [tok(1, { n: 9 })], history: [] };
  const n = L.nextCard(card);
  assert.equal(n.cardNo, 2);
  assert.equal(L.cardStamps(n, cfg), 1);
  assert.deepEqual(n.spent, [card.tokens[0].mac]);
});

test('checkRedeem: valid card passes; reuse, cooldown and shortfall fail', () => {
  const gap = (4 * HOUR) / 20000;
  const tokens = Array.from({ length: 9 }, (_, i) => tok(1000 + i * gap));
  assert.equal(L.checkRedeem(tokens, cfg).ok, true);
  const used = new Set(['R' + tokens[0].mac]);
  assert.equal(L.checkRedeem(tokens, cfg, { used }).ok, false);
  const tooClose = [...tokens.slice(0, 8), tok(1000 + 8 * gap - 1)];
  assert.match(L.checkRedeem(tooClose, cfg).reasons.join(), /cooldown/);
  const short = L.checkRedeem(tokens.slice(0, 5), cfg);
  assert.equal(short.ok, false);
  assert.equal(short.total, 6);
  assert.equal(L.checkRedeem(tokens.slice(0, 4), cfg, { mode: 'H' }).ok, true);
});

test('observed sample: 42.80 at one stamp per 10 gives 4 stamps (SPEC E1)', () => {
  assert.equal(L.stampsForSpend(42.8, 10), 4);
  assert.equal(L.stampsForSpend(9.99, 10), 0);
  assert.equal(L.stampsForSpend(30, 10), 3);
  assert.equal(L.stampsForVisit({ perVisit: { mode: 'item' } }, { items: 2 }), 2);
  assert.equal(L.stampsForVisit({ perVisit: { mode: 'visit' } }, {}), 1);
});

test('VIP level and next level', () => {
  const levels = [{ name: 'Bronze', min: 0 }, { name: 'Silver', min: 10 }, { name: 'Gold', min: 25 }];
  assert.equal(L.vipLevel(12, levels).name, 'Silver');
  assert.equal(L.nextVip(12, levels).name, 'Gold');
  assert.equal(L.nextVip(30, levels), null);
});

test('weekly streak counts consecutive weeks', () => {
  const wkAgo = (n) => NOW - n * 7 * DAY;
  assert.equal(L.weeklyStreak([wkAgo(0), wkAgo(1), wkAgo(2), wkAgo(4)], NOW), 3);
  assert.equal(L.weeklyStreak([wkAgo(1), wkAgo(2)], NOW), 2);
  assert.equal(L.weeklyStreak([wkAgo(3)], NOW), 0);
});

test('control group holds out about one in ten (SPEC E2)', () => {
  let n = 0;
  for (let i = 0; i < 10000; i++) if (L.inControlGroup('cust' + i)) n++;
  assert.ok(n > 850 && n < 1150, `got ${n}`);
  assert.equal(L.inControlGroup('abc'), L.inControlGroup('abc'));
});

test('observed sample: 30 % with message vs 10 % control is +20 points (SPEC E2)', () => {
  const r = L.lift({ treated: 100, treatedBack: 30, control: 50, controlBack: 5 });
  assert.equal(r.enough, true);
  assert.equal(Math.round(r.points), 20);
  assert.equal(Math.round(r.extraVisits), 20);
  assert.equal(L.lift({ treated: 10, treatedBack: 3, control: 5, controlBack: 1 }).enough, false);
});

test('marketing cap: one a week', () => {
  assert.equal(L.marketingAllowed(null, NOW), true);
  assert.equal(L.marketingAllowed(NOW - 6 * DAY, NOW), false);
  assert.equal(L.marketingAllowed(NOW - 7 * DAY, NOW), true);
});

test('ROI: customers × 12 × extra return rate × receipt', () => {
  const r = L.roi({ customersPerMonth: 300, avgRevenue: 39, extraReturnPct: 8, planCostYear: 528 });
  assert.equal(Math.round(r.extraVisits), 288);
  assert.equal(Math.round(r.extraRevenue), 11232);
  assert.equal(r.paybackDays, 18);
});

test('chain pricing adds tiered extra locations', () => {
  const tiers = [{ upTo: 10, price: 12 }, { upTo: 25, price: 9 }, { upTo: Infinity, price: 6 }];
  assert.equal(L.chainMonthly(5, 99, 5, tiers), 99);
  assert.equal(L.chainMonthly(8, 99, 5, tiers), 135);
  assert.equal(L.chainMonthly(12, 99, 5, tiers), 99 + 5 * 12 + 2 * 9);
  assert.equal(L.chainMonthly(27, 99, 5, tiers), 99 + 5 * 12 + 15 * 9 + 2 * 6);
});

test('observed sample: a 59 mm QR scans from about 59 cm (SPEC E1)', () => {
  assert.equal(L.scanDistanceCm(59), 59);
});

test('placeholders, birthdays, reviews, double stamps, weather', () => {
  assert.equal(L.fillPlaceholders('Hi {name}, {visits} visits for {reward}{x}', { name: 'Asha', visits: 10, reward: 'tea' }), 'Hi Asha, 10 visits for tea{x}');
  assert.equal(L.daysUntilBirthday('12-14', NOW), 0);
  assert.equal(L.daysUntilBirthday('12-20', NOW), 6);
  assert.equal(L.daysUntilBirthday('01-01', NOW), 18);
  assert.equal(L.daysUntilBirthday('bad', NOW), null);
  assert.equal(L.shouldAskReview(3, false), true);
  assert.equal(L.shouldAskReview(3, true), false);
  const tue3pm = new Date(2026, 11, 15, 15, 0);
  assert.equal(L.stampMultiplier(tue3pm, [{ dow: [2], from: '14:00', to: '17:00' }]), 2);
  assert.equal(L.stampMultiplier(tue3pm, [{ dow: [3], from: '14:00', to: '17:00' }]), 1);
  assert.equal(L.weatherMatches({ tmax: 7, tmin: 2, precipMm: 6 }, { kind: 'rain' }), true);
  assert.equal(L.weatherMatches({ tmax: 33, tmin: 22, precipMm: 0 }, { kind: 'heat' }), true);
  assert.equal(L.weatherMatches({ tmax: 11, tmin: 4, precipMm: 0, cloud: 10 }, { kind: 'sun' }), true);
});

test('segments: all / any with live fields', () => {
  const c = { visits: [{ at: NOW - 20 * DAY, amount: 300 }, { at: NOW - 15 * DAY, amount: 200 }], card: { stamps: 8 }, vipRank: 2, birthday: '12-20', loc: 1, status: 'at_risk' };
  const seg = { mode: 'all', rules: [{ field: 'stampsToGo', op: '<=', value: 2 }, { field: 'daysSince', op: '>=', value: 14 }, { field: 'vip', op: '>=', value: 2 }] };
  assert.equal(L.evaluateSegment(c, seg, NOW, cfg), true);
  assert.equal(L.evaluateSegment(c, { mode: 'all', rules: [...seg.rules, { field: 'spend', op: '>=', value: 1000 }] }, NOW, cfg), false);
  assert.equal(L.evaluateSegment(c, { mode: 'any', rules: [{ field: 'spend', op: '>=', value: 1000 }, { field: 'birthdayInDays', op: '<=', value: 7 }] }, NOW, cfg), true);
  assert.equal(L.evaluateSegment(c, { rules: [{ field: 'status', op: '=', value: 'at_risk' }] }, NOW, cfg), true);
});
