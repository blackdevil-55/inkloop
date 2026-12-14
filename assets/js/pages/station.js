// Stamp station: rotating signed code, team stamps, reward and prize check.
import { parseHash, unpackJSON, shopFromPublic, publicConfig, makeToken, verifyToken, unpackRedeem, unpackSpin, spinSeed, stampLink, siteBase } from '../core/codes.js';
import { windowOf, msLeftInWindow, CODE_WINDOW_MS, checkRedeem, stampsForSpend, pickWeighted, wheelHash, prizeStatus, prizeUntil } from '../core/logic.js';
import { qrSVG } from '../core/qr.js';
import { startScanner } from '../core/scan.js';
import { pickLang, translator, LANGS } from '../core/i18n.js';
import { DEMO_SHOP, DEMO_SECRET } from '../core/demo-shop.js';
import { esc } from '../core/card.js';
import { upgradeShop } from '../config.js';
import { chime } from '../core/effects.js';

const KEY = 'inkloop:station:v1';
const root = document.getElementById('station');
const bc = 'BroadcastChannel' in window ? new BroadcastChannel('inkloop') : null; // internal channel name, kept so paired devices keep working
const today = () => new Date().toISOString().slice(0, 10);
const params = new URLSearchParams(location.search);

let st = (() => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } })();
const save = () => localStorage.setItem(KEY, JSON.stringify(st));

function pair(p, sec, loc = 0) {
  st = { p, sec, loc, used: [], log: [], day: today(), counts: { team: 0, rewards: 0, stamps: 0 }, lang2: st && st.lang2 };
  save();
}

const h = parseHash(location.hash);
if (h.p) {
  try { const d = unpackJSON(h.p); pair(d.cfg, d.sec, d.loc || 0); } catch { /* bad link */ }
  history.replaceState(null, '', location.pathname + location.search);
} else if (h.demo !== undefined || params.has('demo') || location.hash === '#demo') {
  if (!st || st.p.i !== DEMO_SHOP.id) pair(publicConfig(DEMO_SHOP), DEMO_SECRET);
  else { st.p = publicConfig(DEMO_SHOP); save(); }
  history.replaceState(null, '', location.pathname);
} else if (params.get('shop')) {
  try {
    const owner = JSON.parse(localStorage.getItem('inkloop:owner:v1'));
    const s = upgradeShop(owner.shops[params.get('shop')]);
    if (s && (!st || st.p.i !== s.id)) pair(publicConfig(s), s.secret);
    else if (s) { st.p = publicConfig(s); save(); }
  } catch { /* no owner data in this browser */ }
}
if (st && st.day !== today()) { st.day = today(); st.counts = { team: 0, rewards: 0, stamps: 0 }; save(); }

const t1 = translator(pickLang());
let t2 = st && st.lang2 && st.lang2 !== pickLang() ? translator(st.lang2) : null;
let team = null; // { n, untilW }
let shownW = -1;
let stopScan = null;
let link = '';

if (!st) {
  root.innerHTML = `<div class="st-empty"><h1>Stamp station</h1><p style="opacity:.8">Open this page from your digtialcards.online dashboard (Station → Pair a tablet), or scan the pairing code with this tablet.</p>
    <div class="row" style="justify-content:center;margin-top:1.4rem"><a class="btn btn-accent" href="?demo">Try the demo station</a><a class="btn" style="border-color:rgba(255,255,255,.4);color:#fff" href="../app/">Open the dashboard</a></div></div>`;
} else {
  boot();
}

function boot() {
  const cfg = shopFromPublic(st.p);
  const R = 46;
  const C = 2 * Math.PI * R;
  root.innerHTML = `
  <header class="st-top">
    <div class="wcard-logo" style="background:${esc(cfg.color)};color:#fff">${cfg.logo ? `<img src="${esc(cfg.logo)}" alt="">` : esc(cfg.initials || '')}</div>
    <div class="st-shop">${esc(cfg.name)}<small>Stamp station${cfg.cooldownH ? ` · 1 stamp per ${cfg.cooldownH} h` : ' · demo, no cooldown'}</small></div>
    <div class="spacer"></div>
    <button class="btn btn-sm" data-full aria-label="Full screen">⛶</button>
    <button class="btn btn-sm" data-panel>Team</button>
  </header>
  <main class="st-main">
    <div class="st-qr-wrap">
      <svg class="st-ring" viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="${R}"/><circle class="fg" cx="50" cy="50" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="0"/></svg>
      <div class="st-qr" data-qr aria-label="Stamp code"></div>
      <div class="st-tag" data-tag hidden></div>
    </div>
    <h1 data-h1></h1>
    <p class="st-sub" data-sub></p>
    <div class="st-stats"><span class="st-stat">Stamps here today <b data-c-stamps>0</b></span><span class="st-stat">Team stamps <b data-c-team>0</b></span><span class="st-stat">Rewards <b data-c-rewards>0</b></span><span class="st-stat">New code in <b data-secs>20</b> s</span></div>
  </main>
  <aside class="st-panel" data-sheet aria-label="Team tools">
    <div class="row" style="justify-content:space-between"><b style="font-family:var(--font-display);font-size:1.3rem">Team tools</b><button class="icon-btn" data-panel aria-label="Close">✕</button></div>
    <h3>Give stamps</h3>
    <p class="small muted">Shows a one-time team code for about a minute. Team codes skip the cooldown.</p>
    <div class="st-multi"><button class="btn btn-ghost" data-n="1">+1</button><button class="btn btn-ghost" data-n="2">+2</button><button class="btn btn-ghost" data-n="3">+3</button></div>
    <div class="row" style="margin-top:.6rem;flex-wrap:nowrap"><input class="input" type="number" min="0" step="0.01" placeholder="Bill amount" data-amount><input class="input" type="number" min="1" step="1" value="${cfg.perVisit.mode === 'spend' ? cfg.perVisit.amount : 100}" title="Amount per stamp" data-per style="max-width:90px"><button class="btn btn-primary btn-sm" data-spend>Go</button></div>
    <p class="tiny muted" style="margin-top:.3rem">One stamp per amount in the small box.</p>
    <h3>Check a card, reward or prize</h3>
    <p class="small muted">The customer shows the code on their card or prize ticket. Rewards, halfway gifts and spin-the-wheel prizes are checked and marked as used on this station.</p>
    <button class="btn btn-accent btn-block" data-verify>📷 Scan customer card</button>
    <div data-result></div>
    <h3>Try it on this device</h3>
    <div class="row"><a class="btn btn-ghost btn-sm" data-open target="_blank" rel="noopener">Open as a phone</a><button class="btn btn-ghost btn-sm" data-sim>Send scan to open card</button></div>
    <h3>Second language on screen</h3>
    <select class="select" data-lang2><option value="">None</option>${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${st.lang2 === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
    <h3>Log</h3>
    <ul class="st-log" data-log></ul>
    <button class="btn btn-ghost btn-sm" style="margin-top:1rem" data-unpair>Unpair this station</button>
  </aside>`;

  const $ = (s) => root.querySelector(s);
  const fg = $('.st-ring .fg');
  const qrEl = $('[data-qr]');

  const headline = () => {
    $('[data-h1]').innerHTML = team ? `Team code: <em>+${team.n}</em> stamp${team.n > 1 ? 's' : ''}` : esc(t1('stationScan'));
    $('[data-sub]').textContent = team ? 'Scan now. The code ends in about a minute.' : [t1('stationNew'), t2 && t2('stationScan')].filter(Boolean).join(' · ');
  };
  const counts = () => {
    $('[data-c-stamps]').textContent = st.counts.stamps;
    $('[data-c-team]').textContent = st.counts.team;
    $('[data-c-rewards]').textContent = st.counts.rewards;
    $('[data-log]').innerHTML = st.log.slice(-30).reverse().map((l) => `<li><span>${esc(l.text)}</span><span class="muted">${new Date(l.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></li>`).join('') || '<li class="muted">Nothing yet today.</li>';
  };
  const log = (text) => { st.log.push({ at: Date.now(), text }); st.log = st.log.slice(-200); save(); counts(); };

  async function refresh(force = false) {
    const now = Date.now();
    const w = windowOf(now);
    if (team && w > team.untilW) { team = null; force = true; }
    if (w !== shownW || force) {
      shownW = w;
      const tok = await makeToken(st.sec, cfg.id, { w, loc: st.loc || 0, n: team ? team.n : 1, team: !!team });
      link = stampLink(siteBase(), cfg, tok);
      qrEl.innerHTML = await qrSVG(link, { ecc: 'L', margin: 1 });
      $('[data-open]').href = link;
      const tag = $('[data-tag]');
      tag.hidden = !team;
      tag.textContent = team ? `TEAM +${team.n}` : '';
      headline();
    }
    const left = msLeftInWindow(now);
    fg.setAttribute('stroke-dashoffset', String(C * (1 - left / CODE_WINDOW_MS)));
    $('[data-secs]').textContent = Math.ceil(left / 1000);
  }

  function giveTeam(n) {
    if (!(n > 0)) return;
    team = { n: Math.min(20, n), untilW: windowOf(Date.now()) + 2 };
    st.counts.team += team.n;
    log(`Team code +${team.n}`);
    refresh(true);
  }

  // Spin-the-wheel prize: genuine stamp, still valid, not used here before, and the same slice the wheel gives.
  async function verifySpin(sp) {
    const box = $('[data-result]');
    const wheel = cfg.games.wheel;
    const bad = (msg) => { log(`Prize refused: ${msg}`); box.innerHTML = `<div class="st-result bad">✕ Not valid: ${esc(msg)}</div>`; };
    if (!(await verifyToken(st.sec, cfg.id, sp.token))) return bad('the stamp on this prize is not from this shop');
    if (!wheel.on || !wheel.slices.length) return bad('the prize wheel is switched off for this shop');
    const status = prizeStatus(sp.token.w, Date.now(), wheel.valid);
    if (status === 'expired') return bad(`this prize ran out on ${new Date(prizeUntil(sp.token.w, wheel.valid)).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`);
    if (status !== 'ok') return bad('the prize has a stamp time in the future');
    if (sp.hash !== wheelHash(wheel.slices)) return bad('the prize is from an earlier version of your wheel; check the card with the owner');
    const key = 'W' + sp.token.mac + sp.cid;
    if (st.used.includes(key)) return bad('this prize was already used');
    const [r1] = await spinSeed(sp.token.raw, sp.cid);
    const idx = pickWeighted(r1, wheel.slices.map((x) => x.weight));
    if (idx !== sp.idx || idx < 0) return bad('the prize on the card does not match the wheel');
    const what = wheel.slices[idx].label;
    st.used.push(key);
    st.used = st.used.slice(-5000);
    log(`Prize checked: ${what}`);
    box.innerHTML = `<div class="st-result ok">✓ Valid prize. Give: <b>${esc(what)}</b></div>`;
    chime();
  }

  async function verify(text) {
    const box = $('[data-result]');
    const code = String(text).replace(/^IL2:/, '');
    const sp = unpackSpin(code);
    if (sp) return verifySpin(sp);
    const payload = unpackRedeem(code);
    if (!payload) { box.innerHTML = '<div class="st-result bad">That is not a digtialcards.online card code.</div>'; return; }
    const valid = [];
    for (const tk of payload.tokens) if (await verifyToken(st.sec, cfg.id, tk)) valid.push(tk);
    const forged = payload.tokens.length - valid.length;
    const used = new Set(st.used);
    if (payload.mode === 'C') {
      const r = checkRedeem(valid, cfg, { cardNo: payload.cardNo, mode: 'C', used: new Set() });
      box.innerHTML = `<div class="st-result ${forged ? 'bad' : 'ok'}">${forged ? `⚠ ${forged} stamp${forged > 1 ? 's' : ''} not from this shop. ` : '✓ Genuine card. '}${r.total} of ${cfg.stamps} stamps.</div>`;
      return;
    }
    const r = checkRedeem(valid, cfg, { cardNo: payload.cardNo, mode: payload.mode, used });
    const what = payload.mode === 'H' ? cfg.halfway.gift : cfg.reward;
    if (r.ok && !forged) {
      valid.forEach((tk) => st.used.push(payload.mode + tk.mac));
      st.used = st.used.slice(-5000);
      if (payload.mode === 'R') st.counts.rewards++;
      log(`${payload.mode === 'H' ? 'Halfway gift' : 'Reward'} checked: ${what}`);
      box.innerHTML = `<div class="st-result ok">✓ Valid. Hand over: <b>${esc(what)}</b></div>`;
      chime();
    } else {
      const reasons = [...new Set([...(forged ? [`${forged} stamp${forged > 1 ? 's' : ''} not signed by this shop`] : []), ...r.reasons])];
      log(`Check refused: ${reasons[0]}`);
      box.innerHTML = `<div class="st-result bad">✕ Not valid: ${esc(reasons.join('; '))}</div>`;
    }
  }

  root.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-panel')) $('[data-sheet]').classList.toggle('open');
    else if (b.dataset.n) giveTeam(Number(b.dataset.n));
    else if (b.hasAttribute('data-spend')) giveTeam(stampsForSpend(Number($('[data-amount]').value), Number($('[data-per]').value)));
    else if (b.hasAttribute('data-full')) { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); }
    else if (b.hasAttribute('data-sim')) { bc && bc.postMessage({ type: 'scan', hash: link.slice(link.indexOf('#')) }); log('Scan sent to the open card'); }
    else if (b.hasAttribute('data-unpair')) { localStorage.removeItem(KEY); location.href = location.pathname; }
    else if (b.hasAttribute('data-verify')) {
      if (stopScan) { stopScan(); stopScan = null; }
      const box = $('[data-result]');
      box.innerHTML = '<div class="scan-frame" style="margin-top:.7rem"><video class="scan-video" muted playsinline></video></div>';
      stopScan = await startScanner(box.querySelector('video'), (text) => {
        if (!String(text).startsWith('IL2:')) return true;
        stopScan && stopScan();
        stopScan = null;
        verify(text);
        return false;
      }, { onError: () => { box.innerHTML = '<div class="st-result bad">Camera blocked. Allow the camera for this page and try again.</div>'; } });
    }
  });
  root.addEventListener('change', (e) => {
    if (e.target.matches('[data-lang2]')) {
      st.lang2 = e.target.value;
      save();
      t2 = st.lang2 ? translator(st.lang2) : null;
      headline();
    }
  });
  bc && bc.addEventListener('message', (e) => {
    const d = e.data || {};
    if (d.shopId !== cfg.id) return;
    if (d.type === 'stamp') { st.counts.stamps += d.n || 1; log(`Stamp +${d.n || 1}${d.name ? ' · ' + d.name : ''}`); }
    if (d.type === 'join') log(`New card${d.name ? ' · ' + d.name : ''}`);
    if (d.type === 'redeem') log(`Reward redeemed${d.name ? ' · ' + d.name : ''}`);
  });
  window.verifyCardCode = verify; // handy for testing in the console
  counts();
  refresh(true);
  setInterval(() => refresh(), 250);
  if (params.has('team')) $('[data-sheet]').classList.add('open');
}
