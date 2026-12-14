// Games page: the bottle-spin table game, and where the prize wheel lives.
// Names stay in this browser only. Everyone at the table has the same chance.
import { pickLang, translator, LANGS } from '../core/i18n.js';
import { bottleSVG } from '../core/wheel.js';
import { bottlePick, bottleTurn } from '../core/logic.js';
import { esc } from '../core/card.js';
import { playEffect, chime, vibrate } from '../core/effects.js';
import { parseHash } from '../core/codes.js';
import { BRAND_HTML } from '../config.js';

const KEY = 'inkloop:games:v1'; // internal storage key, shared prefix with the card page
const LOGO = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" fill="#F7F2E8" stroke="#1B2540" stroke-width="2.8"/><circle cx="24" cy="24" r="16.4" fill="none" stroke="#1B2540" stroke-width="1.3" stroke-dasharray="2.4 2.2"/><path d="M28.6 16.1A9.1 9.1 0 1 1 18.9 16.6" fill="none" stroke="#E2552F" stroke-width="3.6" stroke-linecap="round"/><path d="M21.9 14.2 L19.6 20.2 L15.6 15.4 Z" fill="#E2552F"/></svg>';
const DARES = { pays: 'darePays', sings: 'dareSings', joke: 'dareJoke', dessert: 'dareDessert', own: 'dareOwn' };
const MAX = 12;
const app = document.getElementById('app');

let lang = pickLang(localStorage.getItem('inkloop:lang'));
let t = translator(lang);

// A shop's card can open the game with its name and colour: #n=<name>&c=<#rrggbb>
const h = parseHash(location.hash);
const decode = (v) => { try { return decodeURIComponent(v || ''); } catch { return ''; } };
const shop = h.n ? { name: decode(h.n).slice(0, 60), color: /^#[0-9a-f]{6}$/i.test(decode(h.c)) ? decode(h.c) : '' } : null;

const load = () => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)) || {};
    return { names: Array.isArray(s.names) ? s.names.filter((x) => typeof x === 'string' && x.trim()).slice(0, MAX) : [], dare: DARES[s.dare] ? s.dare : 'pays', own: typeof s.own === 'string' ? s.own.slice(0, 40) : '' };
  } catch { return { names: [], dare: 'pays', own: '' }; }
};
const st = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* private mode */ } };

let angle = 0;       // the bottle's turn so far, in degrees
let spinning = false;
let picked = -1;     // seat the bottle points at after the last spin

const dareText = () => (st.dare === 'own' ? st.own.trim() || t('dareOwn') : t(DARES[st.dare]));

function seatsHTML() {
  const n = st.names.length;
  return st.names.map((name, i) => {
    const a = (i * 2 * Math.PI) / Math.max(n, 1);
    const left = 50 + 41 * Math.sin(a);
    const top = 50 - 41 * Math.cos(a);
    return `<div class="seat ${i === picked ? 'picked' : ''}" style="left:${left.toFixed(2)}%;top:${top.toFixed(2)}%">${esc(name)}</div>`;
  }).join('');
}

function render() {
  const n = st.names.length;
  document.title = `${t('bottleTitle')} · digtialcards.online`;
  app.innerHTML = `<div class="cp-top"><a class="cp-brand" href="../">${LOGO}<span>${BRAND_HTML}</span></a><select class="cp-lang" aria-label="Language" data-lang>${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === lang ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="game-head">${shop ? `<div class="eyebrow">${esc(t('shopGame', { shop: shop.name }))}</div>` : ''}<h1>🍾 ${t('bottleTitle')}</h1><p class="muted">${t('bottleSub')}</p></div>
    <div class="bottle-table" style="${shop && shop.color ? `--felt:${shop.color}` : ''}">
      <div class="bottle-seats" data-seats>${seatsHTML()}</div>
      <button class="bottle-spin" type="button" data-go aria-label="${t('spinBottle')}" ${n < 2 ? 'disabled' : ''}><span class="bottle-rot" data-rot style="transform:rotate(${angle}deg)">${bottleSVG}</span></button>
    </div>
    <div class="game-result" data-result aria-live="polite"></div>
    <button class="btn btn-accent btn-block" type="button" data-go ${n < 2 ? 'disabled' : ''}>🍾 ${picked >= 0 ? t('spinAgain') : t('spinBottle')}</button>
    <p class="small muted" style="text-align:center;margin:.5rem 0 0">${n < 2 ? t('needTwo') : t('fair')}</p>
    <section class="game-box"><h3>${t('players')}</h3>
      <form class="row game-add" data-add style="flex-wrap:nowrap"><input class="input" name="n" maxlength="18" placeholder="${t('namePh')}" autocomplete="off" enterkeyhint="done" ${n >= MAX ? 'disabled' : ''}><button class="btn btn-primary btn-sm" ${n >= MAX ? 'disabled' : ''}>${t('addName')}</button></form>
      ${n ? `<div class="chips" style="margin-top:.6rem">${st.names.map((x, i) => `<button type="button" class="chip" data-del="${i}" aria-label="${esc(t('remove'))}: ${esc(x)}">${esc(x)} ✕</button>`).join('')}</div>` : ''}
      ${n >= MAX ? `<p class="small muted" style="margin:.5rem 0 0">${t('maxNames')}</p>` : ''}
      ${n > 1 ? `<button type="button" class="btn btn-ghost btn-sm" data-clear style="margin-top:.6rem">${t('clearAll')}</button>` : ''}
    </section>
    <section class="game-box"><h3>${t('dare')}</h3>
      <div class="chips">${Object.keys(DARES).map((k) => `<button type="button" class="chip dare" data-dare="${k}" aria-pressed="${st.dare === k}">${esc(k === 'own' ? t('dareOwn') : t(DARES[k]))}</button>`).join('')}</div>
      ${st.dare === 'own' ? `<input class="input" data-own maxlength="40" value="${esc(st.own)}" placeholder="${t('dareOwn')}" style="margin-top:.6rem">` : ''}
    </section>
    <section class="game-box wheel-info"><h3>🎡 ${t('wheelInfoTitle')}</h3><p class="small muted" style="margin:.2rem 0 .7rem">${t('wheelInfo')}</p><a class="btn btn-ghost btn-sm" href="../card/">${t('myCards')}</a></section>`;
}

function spin() {
  const n = st.names.length;
  if (spinning || n < 2) return;
  spinning = true;
  picked = -1;
  app.querySelectorAll('.seat.picked').forEach((x) => x.classList.remove('picked'));
  app.querySelectorAll('[data-go]').forEach((b) => { b.disabled = true; });
  const res = app.querySelector('[data-result]');
  res.classList.remove('show');
  res.textContent = '';
  const r = crypto.getRandomValues(new Uint32Array(2));
  const idx = bottlePick(r[0] / 2 ** 32, n);
  const turn = bottleTurn(idx, n, r[1] / 2 ** 32);
  angle = angle - (((angle % 360) + 360) % 360) + turn;
  const quick = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ms = quick ? 800 : 4200;
  const rot = app.querySelector('[data-rot]');
  rot.style.transition = `transform ${ms}ms cubic-bezier(.15,.7,.12,1)`;
  requestAnimationFrame(() => { rot.style.transform = `rotate(${angle.toFixed(2)}deg)`; });
  const name = st.names[idx];
  const dare = dareText();
  setTimeout(() => {
    spinning = false;
    picked = idx;
    const seat = app.querySelectorAll('.seat')[idx];
    if (seat) seat.classList.add('picked');
    res.innerHTML = `<b>${esc(t('resultLine', { name, dare }))}</b>`;
    res.classList.add('show');
    app.querySelectorAll('[data-go]').forEach((b) => { b.disabled = st.names.length < 2; });
    const label = app.querySelector('.btn[data-go]');
    if (label) label.textContent = `🍾 ${t('spinAgain')}`;
    playEffect('confetti', { intensity: 'subtle' });
    chime();
    vibrate([30, 50, 90]);
  }, ms + 100);
}

app.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || spinning) return;
  if (b.hasAttribute('data-go')) spin();
  else if (b.dataset.del !== undefined) { st.names.splice(Number(b.dataset.del), 1); picked = -1; save(); render(); }
  else if (b.dataset.dare) { st.dare = b.dataset.dare; save(); render(); }
  else if (b.hasAttribute('data-clear')) { st.names = []; picked = -1; save(); render(); }
});
app.addEventListener('submit', (e) => {
  if (!e.target.matches('[data-add]')) return;
  e.preventDefault();
  if (spinning) return;
  const input = e.target.querySelector('input');
  const name = String(input.value || '').replace(/\s+/g, ' ').trim().slice(0, 18);
  if (!name || st.names.length >= MAX) return;
  st.names.push(name);
  picked = -1;
  save();
  render();
  const next = app.querySelector('[data-add] input');
  if (next && !next.disabled) next.focus();
});
app.addEventListener('input', (e) => {
  if (e.target.matches('[data-own]')) { st.own = e.target.value.slice(0, 40); save(); }
});
app.addEventListener('change', (e) => {
  if (e.target.matches('[data-lang]')) {
    lang = e.target.value;
    try { localStorage.setItem('inkloop:lang', lang); } catch { /* private mode */ }
    t = translator(lang);
    document.documentElement.lang = lang;
    render();
  }
});

document.documentElement.lang = lang;
render();
