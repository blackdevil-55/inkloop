// Customer card page: join, collect stamps, membership level, spin the wheel, halfway gift, reward, backup.
import { parseHash, unpackJSON, packJSON, shopFromPublic, parseToken, packRedeem, siteBase, packSpin, spinSeed, newCardId } from '../core/codes.js';
import { acceptToken, cardStamps, nextCard, fillPlaceholders, visitsOf, vipLevel, nextVip, pickWeighted, wheelTurn, wheelHash, prizeUntil } from '../core/logic.js';
import { walletCardHTML, signupHTML, esc } from '../core/card.js';
import { qrSVG } from '../core/qr.js';
import { playEffect, chime, vibrate } from '../core/effects.js';
import { startScanner } from '../core/scan.js';
import { pickLang, translator, LANGS } from '../core/i18n.js';
import { duration } from '../core/format.js';
import { wheelSVG, wheelPointerSVG, oddsHTML } from '../core/wheel.js';
import { BRAND_HTML, METAL_NAMES } from '../config.js';

const STORE = 'inkloop:cards:v1';
const LOGO = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" fill="#F7F2E8" stroke="#1B2540" stroke-width="2.8"/><circle cx="24" cy="24" r="16.4" fill="none" stroke="#1B2540" stroke-width="1.3" stroke-dasharray="2.4 2.2"/><path d="M28.6 16.1A9.1 9.1 0 1 1 18.9 16.6" fill="none" stroke="#E2552F" stroke-width="3.6" stroke-linecap="round"/><path d="M21.9 14.2 L19.6 20.2 L15.6 15.4 Z" fill="#E2552F"/></svg>';
const app = document.getElementById('app');
const bc = 'BroadcastChannel' in window ? new BroadcastChannel('inkloop') : null;
const embedded = window.self !== window.top;
let lang = pickLang(localStorage.getItem('inkloop:lang'));
let t = translator(lang);
let current = null;
let stopScan = null;

const load = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
let cards = load();
const save = () => localStorage.setItem(STORE, JSON.stringify(cards));
const cfgOf = (id) => shopFromPublic(cards[id].p);

function toast(msg) {
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.h);
  toast.h = setTimeout(() => el.classList.remove('show'), 3200);
}

function modal(title, body) {
  closeModal();
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<div class="modal-sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="modal-head"><h3>${esc(title)}</h3><button class="icon-btn" data-close aria-label="${t('close')}">✕</button></div>${body}</div>`;
  m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) closeModal(); });
  document.body.appendChild(m);
  return m;
}
function closeModal() {
  if (stopScan) { stopScan(); stopScan = null; }
  document.querySelectorAll('.modal').forEach((m) => m.remove());
}

// Keep the card in the address too, so a home-screen copy can restore it.
function mirror(id) {
  if (embedded || !cards[id]) return;
  history.replaceState(null, '', `${location.pathname}#c=${packJSON({ p: cards[id].p, k: compact(cards[id]) })}`);
}
const compact = (c) => ({
  pr: c.profile, no: c.cardNo, tk: c.tokens.map((x) => [x.raw, x.at]), ls: c.lastSelfAt, hc: c.halfwayClaimed ? 1 : 0, sp: (c.spent || []).slice(-60), rw: c.rewards || 0, j: c.joinedAt, h: (c.history || []).slice(-20),
  vc: visitsOf(c), ci: c.cid, so: c.spin ? [c.spin.raw, c.spin.at] : 0, sn: (c.spun || []).slice(-30),
  pz: (c.prizes || []).map((z) => [z.raw, z.idx, z.hash, z.label, z.until, z.at]),
});
function expand(p, k) {
  return {
    p, profile: k.pr || {}, cardNo: k.no || 1, lastSelfAt: k.ls || null, halfwayClaimed: !!k.hc, spent: k.sp || [], rewards: k.rw || 0, joinedAt: k.j || Date.now(), history: k.h || [],
    tokens: (k.tk || []).map(([raw, at]) => ({ ...parseToken(raw), at })).filter((x) => x.mac),
    ...(Number.isFinite(k.vc) ? { visits: k.vc } : {}), ...(k.ci ? { cid: k.ci } : {}),
    spin: k.so ? { raw: k.so[0], at: k.so[1] } : null, spun: k.sn || [],
    prizes: (k.pz || []).map(([raw, idx, hash, label, until, at]) => ({ raw, idx, hash, label, until, at })),
  };
}
function merge(a, b) {
  if (!a) return b;
  const games = mergeGames(a, b);
  if ((b.cardNo || 1) > (a.cardNo || 1)) return { ...b, p: a.p, ...games };
  const macs = new Set(a.tokens.map((x) => x.mac));
  return { ...a, tokens: [...a.tokens, ...b.tokens.filter((x) => !macs.has(x.mac) && !(a.spent || []).includes(x.mac))], halfwayClaimed: a.halfwayClaimed || b.halfwayClaimed, lastSelfAt: Math.max(a.lastSelfAt || 0, b.lastSelfAt || 0) || null, ...games };
}
// Visits, card id, spins and prizes from two copies of the same card. A spin that was used stays used.
function mergeGames(a, b) {
  const spun = [...new Set([...(a.spun || []), ...(b.spun || [])])].slice(-30);
  const prizes = [...(a.prizes || [])];
  for (const z of b.prizes || []) if (!prizes.some((y) => y.raw === z.raw)) prizes.push(z);
  const used = (o) => !o || spun.includes(o.raw) || prizes.some((z) => z.raw === o.raw);
  const spin = [a.spin, b.spin].filter((o) => !used(o)).sort((x, y) => y.at - x.at)[0] || null;
  return { visits: Math.max(visitsOf(a), visitsOf(b)), cid: a.cid || b.cid, spun, prizes, spin };
}

function langSelect() {
  return `<select class="cp-lang" aria-label="Language" data-lang>${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === lang ? 'selected' : ''}>${v}</option>`).join('')}</select>`;
}
function top(back = false) {
  const many = Object.keys(cards).length > 1;
  return `<div class="cp-top">${back && many ? `<button class="btn btn-ghost btn-sm" data-list>← ${t('yourCards')}</button>` : `<a class="cp-brand" href="../">${LOGO}<span>${BRAND_HTML}</span></a>`}${langSelect()}</div>`;
}

function renderList() {
  current = null;
  const ids = Object.keys(cards);
  if (ids.length === 1) return renderCard(ids[0]);
  app.innerHTML = top() + (ids.length ? `<h2>${t('yourCards')}</h2><div class="cp-list">${ids.map((id) => {
    const c = cfgOf(id);
    return `<button data-open="${esc(id)}"><span class="dot" style="background:${esc(c.color)}">${esc(c.initials || '')}</span><span><b>${esc(c.name)}</b><br><span class="small muted">${cardStamps(cards[id], c)}/${c.stamps} · ${esc(c.reward)}</span></span></button>`;
  }).join('')}</div>` : `<div class="cp-empty"><h2>${t('yourCards')}</h2><p class="muted">${t('noCards')}</p><div class="row" style="justify-content:center"><a class="btn btn-ghost" href="../">${BRAND_HTML}</a><a class="btn btn-ghost" href="../games/">🍾 ${t('bottleTitle')}</a></div></div>`);
}

const when = (ms) => new Date(ms).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' });
const levelName = (l) => (METAL_NAMES.includes(l.name) ? t('lv_' + l.name) : l.name);

// Membership level from the visits on this card: { level, next, visits, pct } or null when the shop has none.
function membership(card, cfg) {
  if (!cfg.vip || !cfg.vip.on || !cfg.vip.levels.length) return null;
  const visits = visitsOf(card);
  const level = vipLevel(visits, cfg.vip.levels) || cfg.vip.levels[0];
  const next = nextVip(visits, cfg.vip.levels);
  const pct = next ? Math.max(4, Math.min(100, ((visits - level.min) / Math.max(1, next.min - level.min)) * 100)) : 100;
  return { level, next, visits, pct };
}

// Drop prizes and spin offers that ran out; true if something changed.
function tidy(card, cfg, now = Date.now()) {
  const before = JSON.stringify([card.prizes || [], card.spin || null]);
  card.prizes = (card.prizes || []).filter((z) => z.until >= now);
  if (card.spin) {
    const tok = parseToken(card.spin.raw);
    if (!cfg.games.wheel.on || !tok || prizeUntil(tok.w, cfg.games.wheel.valid) < now || (card.spun || []).includes(card.spin.raw)) card.spin = null;
  }
  return JSON.stringify([card.prizes, card.spin]) !== before;
}

async function renderCard(id, { pop = -1, finale = false } = {}) {
  current = id;
  const card = cards[id];
  const cfg = cfgOf(id);
  if (tidy(card, cfg)) { save(); mirror(id); }
  const stamps = cardStamps(card, cfg);
  const full = stamps >= cfg.stamps;
  const halfwayDue = cfg.halfway.on && stamps >= cfg.halfway.at && !full && !card.halfwayClaimed;
  const mode = full ? 'R' : halfwayDue ? 'H' : 'C';
  const qr = await qrSVG('IL2:' + packRedeem(card, mode), { ecc: 'L', margin: 1 });
  const visits = visitsOf(card);
  const vars = { name: card.profile.name || '', visits: visits || stamps, reward: cfg.reward };
  const studio = cfg.studio;
  const ms = membership(card, cfg);
  const level = ms ? { label: t('member', { level: levelName(ms.level) }), color: ms.level.color } : null;
  const prizes = card.prizes || [];
  app.innerHTML = `${top(true)}
    <div class="cp-card"><div id="wc">${walletCardHTML(cfg, { stamps, member: card.profile.name, qr, pop, finish: full ? studio.finish : null, edition: full ? t('rewardEdition') : '', visits, level, labels: { stamps: t('stamps'), reward: t('reward'), toGo: t('toGoLbl'), ready: t('readyLbl'), halfway: t('halfwayLbl', { n: cfg.halfway.at }), visits: visits ? t('visitsN', { n: visits }) : '' } })}</div></div>
    <div class="cp-status" aria-live="polite">${full ? t('ready', { reward: esc(cfg.reward) }) : t('toGo', { n: cfg.stamps - stamps, reward: esc(cfg.reward) })}</div>
    ${ms ? `<div class="cp-level" style="--lv:${esc(ms.level.color || '#D4A72C')}"><div class="cp-level-gem" aria-hidden="true">◆</div><div class="cp-level-text"><b>${esc(t('member', { level: levelName(ms.level) }))}</b><span class="small">${ms.next ? esc(t('nextLevel', { n: ms.next.min - ms.visits, level: levelName(ms.next) })) : esc(t('topLevel'))}</span>${ms.level.perk ? `<span class="small">${esc(t('perk', { perk: ms.level.perk }))}</span>` : ''}</div><div class="cp-level-bar" aria-hidden="true"><span style="width:${ms.pct.toFixed(0)}%"></span></div></div>` : ''}
    ${card.spin ? `<div class="cp-banner spin"><h3>🎡 ${t('spinEarned')}</h3><p class="small" style="margin:0">${t('spinHint')}</p><button class="btn btn-accent" data-spin>${t('spinNow')}</button></div>` : ''}
    ${prizes.length ? `<div class="cp-prizes"><b>🎁 ${t('yourPrizes')}</b>${prizes.map((z, i) => `<div class="cp-prize"><span><b>${esc(z.label)}</b><br><span class="small muted">${esc(t('validUntil', { date: when(z.until) }))}</span></span><button class="btn btn-primary btn-sm" data-prize="${i}">${t('showPrize')}</button></div>`).join('')}</div>` : ''}
    ${halfwayDue ? `<div class="cp-banner halfway"><h3>${t('halfway', { gift: esc(cfg.halfway.gift) })}</h3><p class="small" style="margin:0">${t('halfwayShow', { gift: esc(cfg.halfway.gift) })}</p><button class="btn btn-primary" data-halfway>${t('received')}</button></div>` : ''}
    ${full ? `<div class="cp-banner reward"><h3>${esc(fillPlaceholders(studio.headline || t('ready', { reward: cfg.reward }), vars))}</h3><p style="margin:0;opacity:.85">${esc(fillPlaceholders(studio.message || '', vars))}</p>
      <div class="swipe" data-swipe><div class="swipe-label">${t('swipe')} →</div><div class="swipe-knob" role="button" tabindex="0" aria-label="${t('swipe')}">→</div></div></div>` : ''}
    <div class="cp-actions">
      ${full ? '' : `<button class="btn btn-accent btn-block" data-scan>📷 ${t('scan')}</button>`}
      ${cfg.games.bottle.on ? `<a class="btn btn-ghost btn-block" href="../games/#n=${encodeURIComponent(cfg.name)}&c=${encodeURIComponent(cfg.color || '')}">🍾 ${t('tableGame')}: ${t('bottleTitle')}</a>` : ''}
      <div class="row"><button class="btn btn-ghost btn-sm" data-home>${t('addHome')}</button><button class="btn btn-ghost btn-sm" data-backup>${t('backup')}</button></div>
    </div>
    ${(card.history || []).length ? `<div class="cp-history"><b>${t('stamps')}</b><ul>${card.history.slice(-6).reverse().map((h) => `<li><span>${h.kind === 'welcome' ? '🎁' : h.kind === 'team' ? '👋' : '✓'} +${h.n}</span><span class="muted">${new Date(h.at).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' })}</span></li>`).join('')}</ul></div>` : ''}`;
  if (finale) runFinale(cfg);
}

function runFinale(cfg) {
  const s = cfg.studio;
  const el = document.querySelector('#wc');
  if (el) {
    el.classList.remove('finale-flip', 'finale-spin', 'finale-rays');
    void el.offsetWidth;
    el.classList.add(`finale-${s.finale || 'flip'}`);
  }
  playEffect(s.effect || 'confetti', { intensity: s.intensity, ink: cfg.ink });
  if (s.sound) chime();
  vibrate([40, 60, 40, 60, 120]);
}

function applyToken(id, raw) {
  const cfg = cfgOf(id);
  const card = cards[id];
  const before = cardStamps(card, cfg);
  const r = acceptToken(card, parseToken(raw), Date.now(), cfg);
  if (!r.ok) {
    const msg = { expired: t('expired'), duplicate: t('duplicate'), cooldown: t('cooldown', { time: duration(r.waitMs || 0) }), full: t('full'), invalid: t('invalid') }[r.reason];
    toast(msg || t('invalid'));
    renderCard(id);
    return;
  }
  cards[id] = r.card;
  if (cfg.games.wheel.on && cfg.games.wheel.slices.some((x) => x.weight > 0)) cards[id].spin = { raw, at: Date.now() };
  save();
  mirror(id);
  vibrate();
  toast(r.added > 1 ? t('collectedN', { n: r.added }) : t('collected'));
  bc && bc.postMessage({ type: 'stamp', shopId: id, n: r.added, name: card.profile.name, at: Date.now(), team: !!parseToken(raw).team });
  renderCard(id, { pop: before + r.added, finale: r.events.includes('full') });
  if (r.events.includes('halfway')) {
    playEffect('sparkle', { intensity: 'subtle' });
    if (cfg.studio.sound) chime();
  }
}

function joinScreen(cfg, p, pendingToken) {
  current = null;
  app.innerHTML = `${top()}<div class="panel" style="padding:0;overflow:hidden">${signupHTML(cfg, t)}</div>`;
  app.querySelector('.signup-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const bd = String(f.get('birthday') || '').match(/^(\d{1,2})\/(\d{1,2})$/);
    cards[cfg.id] = {
      p, profile: { name: String(f.get('name') || '').trim(), birthday: bd ? `${bd[2].padStart(2, '0')}-${bd[1].padStart(2, '0')}` : '', contact: String(f.get('contact') || '') },
      cardNo: 1, tokens: [], lastSelfAt: null, halfwayClaimed: false, spent: [], rewards: 0, joinedAt: Date.now(),
      history: cfg.welcome ? [{ at: Date.now(), n: cfg.welcome, kind: 'welcome' }] : [],
    };
    save();
    mirror(cfg.id);
    bc && bc.postMessage({ type: 'join', shopId: cfg.id, name: cards[cfg.id].profile.name, at: Date.now() });
    toast(t('welcome', { name: cards[cfg.id].profile.name || '' }));
    if (pendingToken) applyToken(cfg.id, pendingToken);
    else renderCard(cfg.id, { pop: cfg.welcome || -1 });
  });
}

// Handle a link (#j=…&t=…, #c=…) or the same fields from a scanned URL.
function handle(h) {
  if (h.c) {
    try {
      const { p, k } = unpackJSON(h.c);
      const id = p.i;
      cards[id] = merge(cards[id], expand(p, k));
      save();
      return renderCard(id);
    } catch { toast(t('invalid')); }
  }
  if (h.j) {
    let p;
    try { p = unpackJSON(h.j); } catch { toast(t('invalid')); return renderList(); }
    const cfg = shopFromPublic(p);
    if (!cards[cfg.id]) return joinScreen(cfg, p, h.t);
    // Design updates travel with every scan; a lite station config keeps the saved signup texts.
    cards[cfg.id].p = p.z ? { ...p, pg: cards[cfg.id].p.pg } : p;
    save();
    if (h.t) return applyToken(cfg.id, h.t);
    mirror(cfg.id);
    return renderCard(cfg.id);
  }
  renderList();
}

function openScanner() {
  const m = modal(t('scan'), `<div class="scan-frame"><video class="scan-video" muted playsinline></video></div><p class="muted small" style="margin:.7rem 0 0">${t('scanHint')}</p>`);
  startScanner(m.querySelector('video'), (text) => {
    const hashAt = text.indexOf('#');
    if (hashAt < 0) return true;
    const h = parseHash(text.slice(hashAt));
    if (!h.j && !h.c) return true;
    closeModal();
    handle(h);
    return false;
  }, { onError: () => { m.querySelector('.scan-frame').innerHTML = `<p class="st-result bad">${t('cameraDenied')}</p>`; } }).then((stop) => { stopScan = stop; });
}

async function openBackup() {
  const id = current;
  const link = `${siteBase()}card/#c=${packJSON({ p: cards[id].p, k: compact(cards[id]) })}`;
  const m = modal(t('backup'), `<div style="max-width:240px;margin:0 auto">${await qrSVG(link, { ecc: 'L' })}</div><p class="muted small" style="margin-top:.8rem">${t('backupHint')}</p><button class="btn btn-primary btn-block" data-copy>${t('copy')}</button>`);
  m.querySelector('[data-copy]').onclick = async () => {
    try { await navigator.clipboard.writeText(link); toast(t('copied')); } catch { prompt('', link); }
  };
}

function openHome() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  modal(t('addHome'), `<p>${ios ? t('addHomeIOS') : t('addHomeAndroid')}</p>`);
}

function openTicket() {
  const id = current;
  const cfg = cfgOf(id);
  const card = cards[id];
  const style = cfg.studio.ticket || 'holo';
  const m = modal(cfg.reward, `<div class="ticket t-${esc(style)}"><div><div class="small" style="font-weight:700;opacity:.9">${esc(cfg.name)}</div><div style="font-family:var(--font-display);font-size:1.7rem;font-weight:700;margin:.2rem 0">${esc(cfg.reward)}</div><div class="ticket-clock" data-clock></div><div class="small" style="opacity:.9;margin-top:.3rem">✓ ${esc(card.profile.name || '')}</div></div></div>
    <p class="small muted" style="margin:.8rem 0">${t('showTeam')}</p><div data-qr style="max-width:200px;margin:0 auto 1rem"></div><button class="btn btn-primary btn-block" data-done>${t('done')}</button>`);
  qrSVG('IL2:' + packRedeem(card, 'R'), { ecc: 'L' }).then((s) => { const q = m.querySelector('[data-qr]'); if (q) q.innerHTML = s; });
  const clock = m.querySelector('[data-clock]');
  const tick = () => { if (!document.body.contains(clock)) return clearInterval(iv); clock.textContent = new Date().toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit', second: '2-digit' }); };
  const iv = setInterval(tick, 250);
  tick();
  m.querySelector('[data-done]').onclick = () => {
    cards[id] = nextCard(card);
    cards[id].history = [...(card.history || []), { at: Date.now(), n: cfg.thankYou || 0, kind: 'welcome' }];
    save();
    mirror(id);
    bc && bc.postMessage({ type: 'redeem', shopId: id, name: card.profile.name, at: Date.now() });
    closeModal();
    renderCard(id);
  };
}

// Spin the wheel: the slice comes from the stamp's code and this card's id, so it can't be re-rolled,
// and the station can work it out again when the team checks the prize.
function openWheel() {
  const id = current;
  const cfg = cfgOf(id);
  const card = cards[id];
  const offer = card.spin;
  if (!offer) return;
  const wheel = cfg.games.wheel;
  const weights = wheel.slices.map((x) => x.weight);
  const m = modal(t('spinNow'), `<div class="wheel-stage"><div class="wheel-rot" data-rot>${wheelSVG(wheel.slices, { title: t('spinNow') })}</div>${wheelPointerSVG}</div>
    <div data-after><p class="small muted" style="margin:.2rem 0 .4rem;text-align:center">${t('odds')}</p>${oddsHTML(wheel.slices)}<button class="btn btn-accent btn-block" data-go style="margin-top:.8rem">🎡 ${t('spin')}</button></div>`);
  const go = m.querySelector('[data-go]');
  go.onclick = async () => {
    go.disabled = true;
    const tok = parseToken(offer.raw);
    if (!tok) { toast(t('invalid')); closeModal(); return; }
    if (!card.cid) card.cid = newCardId();
    const [r1, r2] = await spinSeed(offer.raw, card.cid);
    const idx = pickWeighted(r1, weights);
    if (idx < 0) { toast(t('invalid')); closeModal(); return; }
    const prize = { raw: offer.raw, idx, hash: wheelHash(wheel.slices), label: wheel.slices[idx].label, until: prizeUntil(tok.w, wheel.valid), at: Date.now() };
    // Saved before the wheel turns, so closing the page mid-spin can't give a second spin.
    card.spin = null;
    card.spun = [...(card.spun || []), offer.raw].slice(-30);
    card.prizes = [...(card.prizes || []).filter((z) => z.raw !== offer.raw), prize];
    save();
    mirror(id);
    // Closing the sheet at any point shows the card with the new prize.
    m.addEventListener('click', () => { if (!document.body.contains(m)) renderCard(id); });
    const rot = m.querySelector('[data-rot]');
    const quick = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ms = quick ? 900 : 4800;
    rot.style.transition = `transform ${ms}ms cubic-bezier(.12,.66,.1,1)`;
    requestAnimationFrame(() => { rot.style.transform = `rotate(${wheelTurn(weights, idx, r2).toFixed(2)}deg)`; });
    setTimeout(() => {
      if (!document.body.contains(m)) return;
      const after = m.querySelector('[data-after]');
      after.innerHTML = `<div class="wheel-won"><h3>🎉 ${esc(t('won', { prize: prize.label }))}</h3><p class="small muted" style="margin:.2rem 0 .9rem">${esc(t('validUntil', { date: when(prize.until) }))}</p><button class="btn btn-primary btn-block" data-show>${t('showPrize')}</button></div>`;
      after.querySelector('[data-show]').onclick = () => { const i = (cards[id].prizes || []).findIndex((z) => z.raw === prize.raw); renderCard(id); if (i >= 0) openPrize(i); };
      playEffect('confetti', { intensity: 'normal', ink: cfg.ink });
      if (cfg.studio.sound) chime();
      vibrate([40, 60, 40, 60, 120]);
    }, ms + 120);
  };
}

// The prize ticket the team checks: a moving pattern, the time, and a code the station verifies.
function openPrize(i) {
  const id = current;
  const cfg = cfgOf(id);
  const card = cards[id];
  const z = (card.prizes || [])[i];
  if (!z || !card.cid) return;
  const style = cfg.studio.ticket || 'holo';
  const m = modal(z.label, `<div class="ticket t-${esc(style)}"><div><div class="small" style="font-weight:700;opacity:.9">${esc(cfg.name)} · 🎡</div><div style="font-family:var(--font-display);font-size:1.9rem;font-weight:700;margin:.2rem 0">${esc(z.label)}</div><div class="ticket-clock" data-clock></div><div class="small" style="opacity:.9;margin-top:.3rem">✓ ${esc(card.profile.name || '')} · ${esc(t('validUntil', { date: when(z.until) }))}</div></div></div>
    <p class="small muted" style="margin:.8rem 0">${t('prizeShow')}</p><div data-qr style="max-width:200px;margin:0 auto 1rem"></div>
    <div class="row" style="flex-wrap:nowrap"><button class="btn btn-ghost" style="flex:1" data-close>${t('close')}</button><button class="btn btn-primary" style="flex:1" data-used>${t('usedIt')}</button></div>`);
  qrSVG('IL2:' + packSpin({ raw: z.raw, cid: card.cid, idx: z.idx, hash: z.hash }), { ecc: 'L' }).then((svg) => { const q = m.querySelector('[data-qr]'); if (q) q.innerHTML = svg; });
  const clock = m.querySelector('[data-clock]');
  const tick = () => { if (!document.body.contains(clock)) return clearInterval(iv); clock.textContent = new Date().toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit', second: '2-digit' }); };
  const iv = setInterval(tick, 250);
  tick();
  const used = m.querySelector('[data-used]');
  used.onclick = () => {
    if (!used.classList.contains('confirm')) { used.classList.add('confirm'); used.textContent = `${t('usedIt')} ✓?`; setTimeout(() => { used.classList.remove('confirm'); used.textContent = t('usedIt'); }, 4000); return; }
    cards[id].prizes = (cards[id].prizes || []).filter((y) => y.raw !== z.raw);
    save();
    mirror(id);
    closeModal();
    renderCard(id);
  };
}

function bindSwipe(el) {
  const knob = el.querySelector('.swipe-knob');
  let startX = 0;
  let dx = 0;
  const max = () => el.clientWidth - knob.clientWidth - 8;
  const move = (e) => { dx = Math.max(0, Math.min(max(), e.clientX - startX)); knob.style.transform = `translateX(${dx}px)`; };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    if (dx > max() * 0.85) openTicket();
    knob.style.transition = 'transform .25s';
    knob.style.transform = '';
    setTimeout(() => { knob.style.transition = ''; }, 260);
    dx = 0;
  };
  knob.addEventListener('pointerdown', (e) => { startX = e.clientX; window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); });
  knob.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openTicket(); } });
}

app.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.open) renderCard(b.dataset.open);
  else if (b.hasAttribute('data-list')) renderList();
  else if (b.hasAttribute('data-scan')) openScanner();
  else if (b.hasAttribute('data-backup')) openBackup();
  else if (b.hasAttribute('data-home')) openHome();
  else if (b.hasAttribute('data-halfway')) { cards[current].halfwayClaimed = true; save(); mirror(current); renderCard(current); }
  else if (b.hasAttribute('data-spin')) openWheel();
  else if (b.dataset.prize !== undefined) openPrize(Number(b.dataset.prize));
});
app.addEventListener('change', (e) => {
  if (e.target.matches('[data-lang]')) {
    lang = e.target.value;
    localStorage.setItem('inkloop:lang', lang);
    t = translator(lang);
    document.documentElement.lang = lang;
    if (current) renderCard(current);
    else handle(parseHash(location.hash));
  }
});
new MutationObserver(() => { const s = app.querySelector('[data-swipe]'); if (s && !s.dataset.bound) { s.dataset.bound = '1'; bindSwipe(s); } }).observe(app, { childList: true, subtree: true });

// Same-browser demo: the station or the website can hand over a scan.
bc && bc.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.type === 'scan' && d.hash) handle(parseHash(d.hash));
});
window.addEventListener('storage', (e) => { if (e.key === STORE) { cards = load(); if (current && cards[current]) renderCard(current); } });
window.addEventListener('hashchange', () => handle(parseHash(location.hash)));

document.documentElement.lang = lang;
if (embedded) document.body.classList.add('embedded');
handle(parseHash(location.hash));
