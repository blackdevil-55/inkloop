import test from 'node:test';
import assert from 'node:assert/strict';
import { generateDemo } from '../assets/js/core/demo.js';
import { enrich, kpis, weekly, revenueByKind, liftByKind, csv, measured } from '../assets/js/core/analytics.js';
import { DEMO_SHOP } from '../assets/js/core/demo-shop.js';
import { DAY } from '../assets/js/core/logic.js';

const NOW = Date.UTC(2026, 11, 14, 10);

test('demo data is deterministic and plausible', () => {
  const a = generateDemo(DEMO_SHOP, NOW);
  const b = generateDemo(DEMO_SHOP, NOW);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.equal(a.customers.length, 240);
  const visits = a.customers.reduce((s, c) => s + c.visits.length, 0);
  assert.ok(visits > 1000, `visits ${visits}`);
  for (const c of a.customers) for (let i = 1; i < c.visits.length; i++) assert.ok(c.visits[i].at >= c.visits[i - 1].at);
  assert.ok(a.customers.every((c) => c.visits.every((v) => v.at <= NOW)));
});

test('win-back messages beat the control group in the demo', () => {
  const { customers, messages } = generateDemo(DEMO_SHOP, NOW);
  const wb = messages.filter((m) => m.kind === 'winback');
  assert.ok(wb.some((m) => m.control) && wb.some((m) => !m.control));
  const L = liftByKind(messages, customers, NOW, 365).winback;
  assert.equal(L.enough, true);
  assert.ok(L.points > 10, `lift ${L.points}`);
});

test('KPIs and weekly series are computed from the records', () => {
  const { customers, messages } = generateDemo(DEMO_SHOP, NOW);
  const rich = enrich(customers, NOW, { fallbackDays: 7 });
  assert.ok(rich.some((c) => c.status === 'at_risk'));
  assert.ok(rich.some((c) => c.status === 'regular'));
  const k = kpis(rich, messages, NOW);
  assert.ok(k.activeCards > 0 && k.activeCards <= customers.length);
  assert.ok(k.returnRate > 0 && k.returnRate < 1);
  const w = weekly(rich, NOW);
  assert.equal(w.length, 12);
  assert.ok(w.every((r) => r.back <= r.all));
  assert.ok(revenueByKind(messages, NOW, 60).length > 0);
});

test('measured lift needs enough control data, otherwise it says estimated', () => {
  const ms = [{ kind: 'winback', at: NOW - DAY, control: false, returnedAt: NOW, revenue: 100 }];
  const r = measured(ms, [], NOW - 30 * DAY, NOW);
  assert.equal(r.enough, false);
  assert.equal(r.label, 'estimated');
});

test('CSV export quotes commas and quotes', () => {
  const out = csv([{ n: 'A, "B"', v: 3 }], [{ label: 'Name', get: (r) => r.n }, { label: 'Visits', get: (r) => r.v }]);
  assert.equal(out, 'Name,Visits\n"A, ""B""",3');
});
