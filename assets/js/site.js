// Website interactions: hero card, live demo station, mini designer, reward moment,
// campaign previews, dashboard numbers, pricing and calculators.
import { PLANS, CURRENCIES, YEARLY_DISCOUNT, INDUSTRIES, industry } from './config.js';
import { DEMO_SHOP, DEMO_SECRET } from './core/demo-shop.js';
import { walletCardHTML } from './core/card.js';
import { SYMBOLS, SYMBOL_NAMES } from './core/stamp.js';
import { qrSVG } from './core/qr.js';
import { makeToken, stampLink, joinLink, siteBase } from './core/codes.js';
import { windowOf, msLeftInWindow, CODE_WINDOW_MS, roi, chainMonthly, pickWeighted, wheelTurn } from './core/logic.js';
import { playEffect, chime, EFFECTS } from './core/effects.js';
import { generateDemo } from './core/demo.js';
import { enrich, kpis } from './core/analytics.js';
import { money, num } from './core/format.js';
import { wheelSVG, wheelPointerSVG, bottleSVG } from './core/wheel.js';

const $ = (s) => document.querySelector(s);
const base = siteBase();
const bc = 'BroadcastChannel' in window ? new BroadcastChannel('inkloop') : null;
document.getElementById('year').textContent = new Date().getFullYear();

// Nav
const nav = $('.nav');
addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 8), { passive: true });
$('[data-navtoggle]').addEventListener('click', () => $('.nav-links').classList.toggle('open'));
document.querySelectorAll('.nav-links a').forEach((a) => a.addEventListener('click', () => $('.nav-links').classList.remove('open')));

// Reveal on scroll
const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12 }) : null;
document.querySelectorAll('.reveal').forEach((el) => (io ? io.observe(el) : el.classList.add('in')));

// Hero card: stamps fill up, one by one
const heroShop = { ...DEMO_SHOP };
let heroN = 3;
async function heroTick() {
  const el = $('#hero-card');
  if (!el) return;
  heroN = heroN >= heroShop.stamps ? 2 : heroN + 1;
  const full = heroN >= heroShop.stamps;
  el.innerHTML = walletCardHTML(heroShop, { stamps: heroN, member: 'Meera', pop: heroN, finish: full ? 'gold' : null, edition: full ? 'Reward edition' : '', qr: await qrSVG('IL2:hero', { ecc: 'L', margin: 1 }) });
}
heroTick();
setInterval(heroTick, 1600);

// Live demo: a real rotating station code for the demo café
const demoShop = DEMO_SHOP;
let shownW = -1;
let link = '';
const phone = $('#demo-phone');
let phoneLoaded = false;
const loadPhone = () => { if (!phoneLoaded) { phone.src = joinLink(base, demoShop); phoneLoaded = true; } };
if ('IntersectionObserver' in window) new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && loadPhone()), { rootMargin: '300px' }).observe(phone);
else loadPhone();
async function demoTick() {
  const now = Date.now();
  const w = windowOf(now);
  if (w !== shownW) {
    shownW = w;
    const tok = await makeToken(DEMO_SECRET, demoShop.id, { w });
    link = stampLink(base, demoShop, tok);
    $('#demo-qr').innerHTML = await qrSVG(link, { ecc: 'L', margin: 1 });
  }
  const left = msLeftInWindow(now);
  $('#demo-secs').textContent = Math.ceil(left / 1000);
  $('#demo-ring').style.width = `${(left / CODE_WINDOW_MS) * 100}%`;
}
demoTick();
setInterval(demoTick, 250);
$('#demo-scan').addEventListener('click', () => {
  loadPhone();
  bc && bc.postMessage({ type: 'scan', hash: link.slice(link.indexOf('#')) });
});
$('#demo-reset').addEventListener('click', () => {
  try {
    const cards = JSON.parse(localStorage.getItem('inkloop:cards:v1')) || {};
    delete cards[demoShop.id];
    localStorage.setItem('inkloop:cards:v1', JSON.stringify(cards));
  } catch { /* nothing to reset */ }
  phone.src = joinLink(base, demoShop) + '&r=' + Date.now();
});

// Mini designer
const md = { ...DEMO_SHOP, name: 'Your shop', initials: 'YS' };
const COLORS = ['#2B1D14', '#1B2540', '#14342B', '#3A1414', '#4A1F3D', '#0F3550', '#C4572B', '#F2E6D0'];
function chipRow(name, opts, val) {
  return `<div class="chips" data-md="${name}">${Object.entries(opts).map(([k, v]) => `<button type="button" class="chip" data-v="${k}" aria-pressed="${String(k) === String(val)}">${v}</button>`).join('')}</div>`;
}
function drawDesigner() {
  $('#mini-designer').innerHTML = `
    <label class="field" style="margin:0"><span>Shop name</span><input class="input" id="md-name" value="${md.name}"></label>
    <div><span class="label">Template</span>${chipRow('industry', Object.fromEntries(INDUSTRIES.map((i) => [i.id, i.name])), md.industry)}</div>
    <div><span class="label">Card colour</span><div class="swatches" style="margin-top:.35rem">${COLORS.map((c) => `<button type="button" class="swatch" style="background:${c}" data-col="${c}" aria-pressed="${c === md.color}" aria-label="${c}"></button>`).join('')}</div></div>
    <div><span class="label">Stamp</span><div class="chips" style="margin-top:.35rem">${SYMBOL_NAMES.slice(0, 9).map((n) => `<button type="button" class="chip" data-sym="${n}" aria-pressed="${md.symbol === n}" style="padding:.35rem" aria-label="${n}"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" stroke="currentColor" stroke-width="0">${SYMBOLS[n]}</svg></button>`).join('')}</div></div>
    <div class="grid-2"><div><span class="label">Shape</span>${chipRow('shape', { round: 'Round', square: 'Square', seal: 'Seal' }, md.shape)}</div><div><span class="label">Style</span>${chipRow('style', { inked: 'Inked', clean: 'Clean' }, md.style)}</div></div>
    <div><span class="label">Stamps to the reward</span>${chipRow('stamps', { 6: '6', 8: '8', 10: '10', 12: '12' }, md.stamps)}</div>
    <a class="btn btn-primary" href="app/#/new">Design yours for real →</a>`;
}
async function drawMiniCard() {
  $('#mini-card').innerHTML = walletCardHTML(md, { stamps: Math.ceil(md.stamps * 0.6), member: 'Asha', qr: await qrSVG('IL2:mini', { ecc: 'L', margin: 1 }) });
}
drawDesigner();
drawMiniCard();
$('#mini-designer').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const g = b.closest('[data-md]');
  if (g) {
    const k = g.dataset.md;
    if (k === 'industry') {
      const i = industry(b.dataset.v);
      Object.assign(md, { industry: i.id, symbol: i.symbol, color: i.color, ink: i.ink, reward: i.reward, stamps: i.stamps, halfway: { on: true, at: Math.floor(i.stamps / 2), gift: i.halfway } });
    } else if (k === 'stamps') { md.stamps = Number(b.dataset.v); md.halfway = { ...md.halfway, at: Math.floor(md.stamps / 2) }; } else md[k] = b.dataset.v;
  }
  if (b.dataset.col) md.color = b.dataset.col;
  if (b.dataset.sym) { md.symbol = b.dataset.sym; md.stampShows = 'symbol'; }
  drawDesigner();
  drawMiniCard();
});
$('#mini-designer').addEventListener('input', (e) => {
  if (e.target.id === 'md-name') { md.name = e.target.value || 'Your shop'; md.initials = md.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(); drawMiniCard(); }
});

// Reward moment
const rw = { effect: 'stampRain', finish: 'gold' };
const FIN = { gold: 'Gold', holo: 'Holo', metal: 'Metal', brand: 'Your brand' };
function drawRewardChips() {
  $('#fx-chips').innerHTML = Object.entries(EFFECTS).map(([k, v]) => `<button class="chip" data-fx="${k}" aria-pressed="${rw.effect === k}">${v}</button>`).join('');
  $('#finish-chips').innerHTML = Object.entries(FIN).map(([k, v]) => `<button class="chip" data-fin="${k}" aria-pressed="${rw.finish === k}">${v}</button>`).join('');
}
async function drawRewardCard(anim = false) {
  const el = $('#reward-card');
  el.innerHTML = walletCardHTML(DEMO_SHOP, { stamps: DEMO_SHOP.stamps, member: 'Meera · 10 visits', finish: rw.finish, edition: 'Reward edition', qr: await qrSVG('IL2:reward', { ecc: 'L', margin: 1 }) });
  if (anim) { el.classList.remove('finale-flip'); void el.offsetWidth; el.classList.add('finale-flip'); }
}
drawRewardChips();
drawRewardCard();
document.querySelector('.rewards').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.fx) { rw.effect = b.dataset.fx; drawRewardChips(); }
  if (b.dataset.fin) { rw.finish = b.dataset.fin; drawRewardChips(); drawRewardCard(true); }
  if (b.id === 'fx-play') { drawRewardCard(true); playEffect(rw.effect, { ink: DEMO_SHOP.ink }); chime(); }
});
const hw = $('#hw-range');
const hwText = () => {
  const n = Number(hw.value);
  $('#hw-text').innerHTML = n >= 10 ? '🎉 Card full: free coffee!' : n >= 5 ? `<b>Halfway!</b> The free cookie is waiting. ${10 - n} more to the coffee.` : `${5 - n} more to the halfway cookie.`;
};
hw.addEventListener('input', () => {
  hwText();
  const el = $('#reward-card');
  el.innerHTML = walletCardHTML(DEMO_SHOP, { stamps: Number(hw.value), member: 'Meera', pop: Number(hw.value) });
  if (Number(hw.value) === 5) playEffect('sparkle', { intensity: 'subtle' });
});
hwText();

// Campaign previews on a lock screen
const CAMPS = [
  { ico: '↩', t: 'Win-back autopilot', d: 'Away 50% longer than usual? One friendly nudge.', n: ['Long time no see, Meera! A bonus stamp is waiting ☕'] },
  { ico: '🎂', t: 'Birthday stamp', d: 'On the day, at 9:00.', n: ['Happy birthday, Arjun! 🎉 A birthday stamp is waiting at Marigold Café.'] },
  { ico: '⭐', t: 'Review request', d: 'After the third visit.', n: ['Enjoying Marigold Café? A quick review helps us a lot ⭐'] },
  { ico: '×2', t: 'Double-stamp hours', d: 'Fill the quiet afternoons.', n: ['Double stamps today 2–5 pm at Marigold Café ☕'] },
  { ico: '👯', t: 'Bring a friend', d: 'Both get a bonus on the first visit.', n: ['Your friend Kavya just got her first stamp. +1 for you too! 🎁'] },
  { ico: '⛅', t: 'Weather', d: 'Rain tomorrow? Invite people in.', n: ['Rain outside, cosy inside. A bonus stamp today ☕'] },
];
let camp = 0;
function drawCamps() {
  $('#camp-list').innerHTML = CAMPS.map((c, i) => `<button class="camp reveal in" data-camp="${i}" aria-pressed="${i === camp}"><span class="ico">${c.ico}</span><span><b>${c.t}</b><span class="small">${c.d}</span></span><span aria-hidden="true">›</span></button>`).join('');
  $('#lock-notifs').innerHTML = [CAMPS[camp], CAMPS[(camp + 1) % CAMPS.length]].map((c, i) => `<div class="notif" style="${i ? 'opacity:.75' : ''}"><span class="notif-icon" style="background:#2B1D14">MC</span><span><b>Marigold Café</b>${c.n[0]}</span><span class="notif-time">${i ? '2 d' : 'now'}</span></div>`).join('');
}
$('#lock-date').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
drawCamps();
$('#camp-list').addEventListener('click', (e) => { const b = e.target.closest('[data-camp]'); if (b) { camp = Number(b.dataset.camp); drawCamps(); } });
setInterval(() => { camp = (camp + 1) % CAMPS.length; drawCamps(); }, 4200);

// Dashboard teaser, computed from the same sample data as the app
(() => {
  const now = Date.now();
  const t = industry(DEMO_SHOP.industry);
  const { customers, messages } = generateDemo(DEMO_SHOP, now, { receipt: t.receipt.INR, rhythm: t.rhythm });
  const k = kpis(enrich(customers, now, { fallbackDays: t.rhythm }), messages, now);
  $('#dash-kpis').innerHTML = [
    ['Brought back · 30 d', money(k.broughtBack, 'INR')], ['Customers back', num(k.customersBack)], ['Active cards', num(k.activeCards)], ['Return rate', `${Math.round(k.returnRate * 100)}%`],
  ].map(([a, b]) => `<div><small>${a}</small><b>${b}</b></div>`).join('');
})();

// Pricing
let bill = 'm';
let cur = (navigator.language || '').endsWith('IN') || /Kolkata|Calcutta/.test(Intl.DateTimeFormat().resolvedOptions().timeZone || '') ? 'INR'
  : /^en-(GB)/.test(navigator.language) ? 'GBP' : /^(de|fr|es|it|nl|pt|fi|el)/.test(navigator.language) ? 'EUR' : 'USD';
$('#cur').innerHTML = Object.entries(CURRENCIES).map(([k, v]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${v.label}</option>`).join('');
const RECEIPT = { INR: [320, 50, 3000, 10], USD: [12, 1, 100, 1], EUR: [11, 1, 100, 1], GBP: [10, 1, 100, 1] };
function priceOf(p) { const m = p.monthly[cur]; return bill === 'y' ? Math.round(m * (1 - YEARLY_DISCOUNT)) : m; }
function drawPlans() {
  $('#plans').innerHTML = PLANS.map((p) => `<div class="plan ${p.recommended ? 'rec' : ''}"><h3>${p.name}</h3><p class="muted" style="margin:0">${p.blurb}</p>
    <p class="price">${money(priceOf(p), cur)}<small> / month</small></p><p class="small muted" style="margin:.2rem 0 0">${bill === 'y' ? `${money(priceOf(p) * 12, cur)} billed yearly` : 'billed monthly, cancel any month'}${p.included ? ` · ${p.included} locations included` : ''}</p>
    <ul>${p.features.map((f) => `<li>${f}</li>`).join('')}</ul><a class="btn ${p.recommended ? 'btn-accent' : 'btn-ghost'}" href="app/#/new">Start free</a></div>`).join('');
}
function drawCalcs() {
  const [def, min, max, step] = RECEIPT[cur];
  const ra = $('#r-a');
  if (ra.dataset.cur !== cur) { ra.min = min; ra.max = max; ra.step = step; ra.value = def; ra.dataset.cur = cur; }
  const growth = PLANS.find((p) => p.id === 'growth');
  const yearCost = priceOf(growth) * 12;
  const r = roi({ customersPerMonth: Number($('#r-c').value), avgRevenue: Number(ra.value), extraReturnPct: Number($('#r-p').value), planCostYear: yearCost });
  $('#r-c-v').textContent = num($('#r-c').value);
  $('#r-a-v').textContent = money(Number(ra.value), cur);
  $('#r-p-v').textContent = `${$('#r-p').value}%`;
  $('#r-out').textContent = `+ ${money(r.extraRevenue, cur)}`;
  $('#r-pay').textContent = `${num(r.extraVisits)} extra visits a year. Growth (${money(yearCost, cur)}/yr) pays for itself after ${isFinite(r.paybackDays) ? r.paybackDays + ' days' : '—'}. Formula: customers × 12 × extra return rate × average bill.`;
  const chain = PLANS.find((p) => p.id === 'chain');
  const n = Number($('#l-n').value);
  const monthly = chainMonthly(Math.max(n, chain.included), priceOf(chain), chain.included, chain.extra[cur].map((x) => ({ ...x, price: bill === 'y' ? Math.round(x.price * (1 - YEARLY_DISCOUNT)) : x.price })));
  $('#l-v').textContent = n;
  $('#l-out').textContent = `${money(monthly, cur)} / month`;
  const tiers = chain.extra[cur];
  $('#l-note').textContent = `${money(monthly / Math.max(n, 1), cur)} per location. Chain includes ${chain.included} locations; more cost ${money(tiers[0].price, cur)} each (6–10), ${money(tiers[1].price, cur)} (11–25), ${money(tiers[2].price, cur)} from 26.`;
}
drawPlans();
drawCalcs();
document.querySelectorAll('[data-bill]').forEach((b) => b.addEventListener('click', () => {
  bill = b.dataset.bill;
  document.querySelectorAll('[data-bill]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  drawPlans();
  drawCalcs();
}));
$('#cur').addEventListener('change', (e) => { cur = e.target.value; drawPlans(); drawCalcs(); });
['#r-c', '#r-a', '#r-p', '#l-n'].forEach((id) => $(id).addEventListener('input', drawCalcs));

// Games section: a prize wheel to try, and a bottle-spin table.
(() => {
  const stage = document.getElementById('site-wheel');
  const btn = document.getElementById('site-spin');
  const out = document.getElementById('site-spin-out');
  if (!stage || !btn) return;
  const slices = DEMO_SHOP.programs.games.wheel.slices;
  const weights = slices.map((x) => x.weight);
  stage.innerHTML = `<div class="wheel-rot" data-rot>${wheelSVG(slices)}</div>${wheelPointerSVG}`;
  const rot = stage.querySelector('[data-rot]');
  let angle = 0;
  btn.addEventListener('click', () => {
    const r = crypto.getRandomValues(new Uint32Array(2));
    const idx = pickWeighted(r[0] / 2 ** 32, weights);
    if (idx < 0) return;
    angle = angle - (((angle % 360) + 360) % 360) + wheelTurn(weights, idx, r[1] / 2 ** 32);
    btn.disabled = true;
    out.textContent = '';
    rot.style.transition = 'transform 4.2s cubic-bezier(.12,.66,.1,1)';
    requestAnimationFrame(() => { rot.style.transform = `rotate(${angle.toFixed(2)}deg)`; });
    setTimeout(() => { btn.disabled = false; out.textContent = `You won: ${slices[idx].label}`; }, 4300);
  });
  const table = document.getElementById('site-bottle');
  if (table) {
    const names = ['Priya', 'Ravi', 'Sneha', 'Kiran', 'Anil'];
    table.innerHTML = `<div class="bottle-seats">${names.map((n, i) => { const a = (i * 2 * Math.PI) / names.length; return `<div class="seat ${i === 1 ? 'picked' : ''}" style="left:${(50 + 41 * Math.sin(a)).toFixed(2)}%;top:${(50 - 41 * Math.cos(a)).toFixed(2)}%">${n}</div>`; }).join('')}</div><div class="bottle-spin" style="cursor:default"><span class="bottle-rot" style="transform:rotate(72deg)">${bottleSVG}</span></div>`;
  }
})();
