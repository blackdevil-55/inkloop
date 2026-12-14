// Owner app shell: sidebar, shop picker, routes.
import * as S from './store.js';
import { INDUSTRIES, CURRENCIES, BRAND_HTML } from '../config.js';
import { SYMBOLS } from '../core/stamp.js';
import { esc, toast, modal, closeModal, chips } from './ui.js';
import { overview, customers, segments } from './views/grow.js';
import { campaigns } from './views/campaigns.js';
import { card, rewards, programs } from './views/design.js';
import { games } from './views/games.js';
import { poster } from './views/poster.js';
import { station, locations, team, settings } from './views/operate.js';

const LOGO = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" fill="#F7F2E8" stroke="#F7F2E8" stroke-width="2.8"/><circle cx="24" cy="24" r="16.4" fill="none" stroke="#1B2540" stroke-width="1.3" stroke-dasharray="2.4 2.2"/><path d="M28.6 16.1A9.1 9.1 0 1 1 18.9 16.6" fill="none" stroke="#E2552F" stroke-width="3.6" stroke-linecap="round"/><path d="M21.9 14.2 L19.6 20.2 L15.6 15.4 Z" fill="#E2552F"/></svg>';

const ROUTES = [
  ['Grow'], ['overview', 'Overview', '◎', overview], ['customers', 'Customers', '☺', customers], ['campaigns', 'Campaigns', '✉', campaigns], ['segments', 'Segments', '⧉', segments],
  ['Design'], ['card', 'Card & stamp', '▣', card], ['rewards', 'Rewards', '★', rewards], ['programs', 'Programs', '◆', programs], ['games', 'Games', '⚄', games], ['poster', 'Poster', '▤', poster],
  ['Run'], ['station', 'Stamp station', '⌗', station], ['locations', 'Locations', '⌖', locations], ['team', 'Team', '⚑', team], ['settings', 'Settings', '⚙', settings],
];
const VIEWS = Object.fromEntries(ROUTES.filter((r) => r.length > 1).map((r) => [r[0], r]));

const root = document.getElementById('app');
let current = null;

function shell() {
  root.innerHTML = `<div class="app-shell">
    <nav class="side" aria-label="Main">
      <a class="side-brand" href="../">${LOGO}<span>${BRAND_HTML}</span></a>
      ${ROUTES.map((r) => (r.length === 1 ? `<div class="side-sec">${r[0]}</div>` : `<a class="nav" href="#/${r[0]}" data-route="${r[0]}"><span class="ico" aria-hidden="true">${r[2]}</span>${r[1]}</a>`)).join('')}
      <div class="side-foot">Data stays in this browser.<br><a href="../">Website</a> · <a href="https://github.com/blackdevil-55/inkloop">Code</a></div>
    </nav>
    <div class="main">
      <header class="topbar">
        <button class="btn btn-ghost btn-sm menu-btn" data-menu aria-label="Menu">☰</button>
        <div class="shop-pick"><select class="select" data-shop aria-label="Shop"></select></div>
        <button class="btn btn-ghost btn-sm" data-new aria-label="New shop">+<span class="hide-sm">&nbsp;New shop</span></button>
        <div class="spacer"></div>
        <a class="btn btn-ghost btn-sm hide-sm" data-card target="_blank" rel="noopener">Customer view</a>
        <a class="btn btn-primary btn-sm" data-station target="_blank" rel="noopener">Station</a>
      </header>
      <main class="view" id="view" tabindex="-1"></main>
    </div></div>`;
  root.querySelector('[data-shop]').addEventListener('change', (e) => S.setActive(e.target.value));
  root.querySelector('[data-new]').addEventListener('click', onboarding);
  root.querySelector('[data-menu]').addEventListener('click', () => root.querySelector('.side').classList.toggle('open'));
  root.querySelector('.side').addEventListener('click', (e) => { if (e.target.closest('a.nav')) root.querySelector('.side').classList.remove('open'); });
}

async function topbar() {
  const s = S.shop();
  root.querySelector('[data-shop]').innerHTML = S.shops().map((x) => `<option value="${esc(x.id)}" ${x.id === s.id ? 'selected' : ''}>${esc(x.name)}${x.demo ? ' (demo)' : ''}</option>`).join('');
  const { joinLink, siteBase } = await import('../core/codes.js');
  root.querySelector('[data-card]').href = joinLink(siteBase(), s);
  root.querySelector('[data-station]').href = `${siteBase()}station/?shop=${encodeURIComponent(s.id)}`;
}

function route() {
  const name = (location.hash.replace(/^#\/?/, '') || 'overview').split('?')[0];
  if (name === 'new') { onboarding(); history.replaceState(null, '', '#/card'); return route(); }
  const r = VIEWS[name] || VIEWS.overview;
  if (current && current.cleanup) current.cleanup();
  root.querySelectorAll('a.nav').forEach((a) => a.setAttribute('aria-current', a.dataset.route === r[0] ? 'page' : 'false'));
  const view = document.getElementById('view');
  view.innerHTML = '';
  const fresh = document.createElement('div');
  view.appendChild(fresh);
  document.title = `${r[1]} · ${S.shop().name} · digtialcards.online`;
  current = r[3](fresh) || {};
  topbar();
  window.scrollTo(0, 0);
}

function onboarding() {
  let ind = 'cafe';
  const icon = (sym) => `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="0">${SYMBOLS[sym]}</svg>`;
  const m = modal('Create your stamp card', `<div class="onboard"><p class="small muted">Name, kind of shop, done. You can change everything later.</p>
    <label class="field"><span>Shop name</span><input class="input" data-name placeholder="e.g. Chai Corner" autofocus></label>
    <div class="field"><span>Kind of shop</span><div class="ind-grid">${INDUSTRIES.map((i) => `<button type="button" data-ind="${i.id}" aria-pressed="${i.id === ind}">${icon(i.symbol)}${i.name}</button>`).join('')}</div></div>
    <label class="field"><span>Currency</span><select class="select" data-cur>${Object.entries(CURRENCIES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select></label>
    <button class="btn btn-accent btn-block" data-go>Create my card →</button></div>`);
  m.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ind]');
    if (b) { ind = b.dataset.ind; m.querySelectorAll('[data-ind]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }
    if (e.target.closest('[data-go]')) {
      const name = m.querySelector('[data-name]').value.trim();
      if (!name) { m.querySelector('[data-name]').focus(); return; }
      S.createShop({ name, industryId: ind, currency: m.querySelector('[data-cur]').value });
      closeModal();
      toast(`${name} created. Design your card, then print the poster.`);
      location.hash = '#/card';
    }
  });
}

S.on((what) => {
  if (what === 'shop') route();
  else if (what === 'data' && current && current.onData) current.onData();
});
window.addEventListener('hashchange', route);
shell();
route();
