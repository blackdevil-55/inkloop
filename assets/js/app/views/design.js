// Card & stamp designer, reward studio, programs.
import * as S from '../store.js';
import { INDUSTRIES, industry, initialsOf, METAL_NAMES, METAL_COLORS } from '../../config.js';
import { SYMBOLS, SYMBOL_NAMES } from '../../core/stamp.js';
import { walletCardHTML, signupHTML } from '../../core/card.js';
import { translator } from '../../core/i18n.js';
import { playEffect, chime, EFFECTS } from '../../core/effects.js';
import { fillPlaceholders } from '../../core/logic.js';
import { qrSVG } from '../../core/qr.js';
import { esc, toast, chips, toggle, field, bindControls, imageToDataURL } from '../ui.js';
import { demoNote, customersNow } from './grow.js';

const COLORS = ['#1B2540', '#2B1D14', '#3A1414', '#14342B', '#0F3550', '#4A1F3D', '#2E2A4F', '#5A3A1A', '#C4572B', '#E2552F', '#2E8B62', '#F2E6D0'];
const INKS = ['#C4572B', '#B5401D', '#1B2540', '#2E8B62', '#3C7DD9', '#7A4C9E', '#D9467A', '#D98B2B'];
const t = translator('en');

function swatches(name, list, value) {
  return `<div class="swatches">${list.map((c) => `<button type="button" class="swatch" style="background:${c}" data-swatch="${name}" data-v="${c}" aria-label="${c}" aria-pressed="${c.toLowerCase() === String(value).toLowerCase()}"></button>`).join('')}<input type="color" class="swatch" data-color="${name}" value="${esc(value)}" aria-label="Custom colour"></div>`;
}

let tab = 'card';
let previewStamps = 4;

export function card(el) {
  const draw = () => {
    const s = S.shop();
    el.innerHTML = `${demoNote(s)}<div class="view-head"><div><h1>Card & stamp</h1><p>Design the card, the stamp and the page customers see when they scan. Changes reach phones with their next scan.</p></div></div>
    <div class="split"><div class="controls">
      <div class="tabs" role="tablist">${[['card', 'Card'], ['stamp', 'Stamp'], ['page', 'Signup page']].map(([k, v]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}">${v}</button>`).join('')}</div>
      <div data-panel>${panel(s)}</div>
    </div><div class="preview-stage" data-preview></div></div>`;
    preview();
  };

  function panel(s) {
    if (tab === 'card') return `
      <h3>Template</h3>${chips('industry', Object.fromEntries(INDUSTRIES.map((i) => [i.id, i.name])), s.industry)}
      <h3>Shop</h3>${field('Shop name', `<input class="input" data-k="name" value="${esc(s.name)}">`)}
      <div class="field"><span>Logo</span><div class="row"><label class="btn btn-ghost btn-sm">Upload logo<input type="file" accept="image/*" data-img="logo" hidden></label>${s.logo ? '<button class="btn btn-ghost btn-sm" data-clear="logo">Remove</button>' : ''}</div><input class="input" data-k="logo" placeholder="…or an https:// link (travels with the card link)" value="${s.logo && s.logo.startsWith('http') ? esc(s.logo) : ''}" style="margin-top:.4rem"></div>
      <div class="field"><span>Card colour</span>${swatches('color', COLORS, s.color)}</div>
      <div class="field"><span>Banner behind the stamps (optional)</span><div class="row"><label class="btn btn-ghost btn-sm">Upload photo<input type="file" accept="image/*" data-img="banner" hidden></label>${s.banner ? '<button class="btn btn-ghost btn-sm" data-clear="banner">Remove</button>' : ''}</div></div>
      <h3>Reward</h3><div class="field"><span>Stamps to the reward</span>${chips('stamps', { 6: '6', 8: '8', 10: '10', 12: '12' }, s.stamps)}</div>
      ${field('Reward', `<input class="input" data-k="reward" value="${esc(s.reward)}">`)}
      <div class="row" style="justify-content:space-between"><b class="small">Halfway bonus</b>${toggle('halfway', s.halfway.on, 'Halfway bonus')}</div>
      ${s.halfway.on ? `<div class="grid-2" style="margin-top:.5rem">${field('At stamp', `<input class="input" type="number" min="1" max="${s.stamps - 1}" data-k="halfway.at" value="${s.halfway.at}">`)}${field('Gift', `<input class="input" data-k="halfway.gift" value="${esc(s.halfway.gift)}">`)}</div>` : ''}`;
    if (tab === 'stamp') return `
      <h3>The stamp shows</h3>${chips('stampShows', { symbol: 'Symbol', logo: 'Logo', initials: 'Initials' }, s.stampShows)}
      ${s.stampShows === 'symbol' ? `<h3>Symbol</h3><div class="chips">${SYMBOL_NAMES.map((n) => `<button class="chip" data-symbol="${n}" aria-pressed="${s.symbol === n}" title="${n}" style="padding:.35rem"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" stroke="currentColor" stroke-width="0">${SYMBOLS[n]}</svg></button>`).join('')}</div>` : ''}
      ${s.stampShows === 'initials' ? field('Initials (max. 3)', `<input class="input" maxlength="3" data-k="initials" value="${esc(s.initials)}">`) : ''}
      ${s.stampShows === 'logo' ? `<p class="small muted">${s.logo ? 'Uses the logo from the Card tab.' : 'No logo yet: upload one in the Card tab.'}</p>` : ''}
      <h3>Shape</h3>${chips('shape', { round: 'Round', square: 'Square', seal: 'Seal' }, s.shape)}
      <h3>Style</h3>${chips('style', { inked: 'Inked', clean: 'Clean' }, s.style)}
      <h3>Ink colour</h3>${swatches('ink', INKS, s.ink)}
      <h3>Last slot (reward)</h3>${chips('lastSlot', { gift: 'Gift', star: 'Star', same: 'Same as stamp' }, s.lastSlot)}`;
    return `
      <div class="field"><span>Cover photo</span><div class="row"><label class="btn btn-ghost btn-sm">Upload photo<input type="file" accept="image/*" data-img="page.cover" hidden></label>${s.page.cover ? '<button class="btn btn-ghost btn-sm" data-clear="page.cover">Remove</button>' : ''}</div></div>
      ${field('Headline', `<input class="input" data-k="page.headline" value="${esc(s.page.headline)}">`)}
      ${field('Welcome text', `<textarea class="textarea" data-k="page.text">${esc(s.page.text)}</textarea>`)}
      <div class="field"><span>Welcome stamps for signing up</span>${chips('welcome', { 0: 'None', 1: '1', 2: '2', 3: '3' }, s.welcome)}</div>
      <h3>Ask customers for</h3>
      <div class="row" style="justify-content:space-between"><span class="small">First name</span>${toggle('ask.name', s.ask.name)}</div>
      <div class="row" style="justify-content:space-between;margin:.4rem 0"><span class="small">Birthday (for the birthday stamp)</span>${toggle('ask.birthday', s.ask.birthday)}</div>
      ${chips('ask.contact', { none: 'No contact', phone: 'Phone', email: 'Email' }, s.ask.contact)}
      <h3>Shop details</h3>
      ${field('Opening hours', `<input class="input" data-k="page.hours" value="${esc(s.page.hours)}" placeholder="Mon–Sat 9–19">`)}
      ${field('Address', `<input class="input" data-k="page.address" value="${esc(s.page.address)}">`)}
      ${field('Instagram', `<input class="input" data-k="page.instagram" value="${esc(s.page.instagram)}" placeholder="@yourshop">`)}
      <div class="row" style="justify-content:space-between"><span class="small">Show “powered by digtialcards.online”</span>${toggle('branding', s.branding)}</div>
      <p class="tiny muted">Hiding the branding and using your own domain are part of the Growth plan.</p>`;
  }

  async function preview() {
    const s = S.shop();
    const box = el.querySelector('[data-preview]');
    if (!box) return;
    const n = Math.min(previewStamps, s.stamps);
    const qr = await qrSVG('IL2:preview', { ecc: 'L', margin: 1 });
    box.innerHTML = `<div style="width:340px"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.5rem"><span class="label">Card · ${n}/${s.stamps}</span><input type="range" min="0" max="${s.stamps}" value="${n}" data-pv style="width:150px" aria-label="Preview stamps"></div>${walletCardHTML(s, { stamps: n, member: 'Asha', qr })}</div>
      <div class="phone"><div class="phone-notch"></div><div class="phone-screen" style="overflow:auto">${signupHTML(s, t, { preview: true })}</div></div>
      <div class="lockscreen"><div class="clock">9:41</div><div class="date">${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        <div class="notif"><span class="notif-icon" style="background:${esc(s.color)}">${esc(s.initials)}</span><span><b>${esc(s.name)}</b>Stamp collected. ${s.stamps - n - 1 > 0 ? `${s.stamps - n - 1} more to ${esc(s.reward)}.` : `Your ${esc(s.reward)} is ready!`}</span><span class="notif-time">now</span></div>
        ${s.halfway.on ? `<div class="notif"><span class="notif-icon" style="background:${esc(s.ink)}">★</span><span><b>${esc(s.name)}</b>Halfway! Your ${esc(s.halfway.gift)} is waiting.</span><span class="notif-time">2 d</span></div>` : ''}</div>`;
  }

  function set(path, value, redraw = false) {
    const s = S.shop();
    const patch = {};
    const [a, b] = path.split('.');
    if (b) patch[a] = { ...s[a], [b]: value }; else patch[a] = value;
    if (a === 'name' && (!s.initials || s.initials === initialsOf(s.name))) patch.initials = initialsOf(value);
    if (a === 'stamps' && s.halfway.at >= value) patch.halfway = { ...s.halfway, at: Math.floor(value / 2) };
    S.updateShop(patch, true);
    redraw ? draw() : preview();
  }

  bindControls(el, (name, v) => {
    const s = S.shop();
    if (name === 'industry') {
      const i = industry(v);
      S.updateShop({ industry: v, symbol: i.symbol, color: i.color, ink: i.ink, reward: i.reward, stamps: i.stamps, cooldownH: i.cooldownH, halfway: { ...s.halfway, at: Math.floor(i.stamps / 2), gift: i.halfway } }, true);
      return draw();
    }
    if (name === 'stamps' || name === 'welcome') return set(name, Number(v), true);
    if (name === 'halfway') return set('halfway.on', v, true);
    if (['stampShows'].includes(name)) return set(name, v, true);
    set(name, v);
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.tab) { tab = b.dataset.tab; draw(); }
    else if (b.dataset.symbol) { el.querySelectorAll('[data-symbol]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); set('symbol', b.dataset.symbol); }
    else if (b.dataset.swatch) { b.parentElement.querySelectorAll('[data-swatch]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); set(b.dataset.swatch, b.dataset.v); }
    else if (b.dataset.clear) set(b.dataset.clear, '', true);
  });
  el.addEventListener('input', (e) => {
    const k = e.target.dataset.k;
    if (k) set(k, k === 'halfway.at' ? Math.max(1, Math.min(S.shop().stamps - 1, Number(e.target.value) || 1)) : e.target.value);
    if (e.target.matches('[data-color]')) set(e.target.dataset.color, e.target.value);
    if (e.target.matches('[data-pv]')) { previewStamps = Number(e.target.value); preview(); }
  });
  el.addEventListener('change', async (e) => {
    if (e.target.matches('[data-img]') && e.target.files[0]) {
      try {
        const url = await imageToDataURL(e.target.files[0], e.target.dataset.img === 'logo' ? 256 : 900);
        set(e.target.dataset.img, url, true);
        toast('Image added');
      } catch { toast('That image could not be read'); }
    }
  });
  draw();
}

export function rewards(el) {
  const draw = () => {
    const s = S.shop();
    const st = s.studio;
    el.innerHTML = `${demoNote(s)}<div class="view-head"><div><h1>Rewards</h1><p>Design the moment the card is full: the finish, the effect, the redeem ticket and your words.</p></div></div>
    <div class="split"><div class="controls">
      <h3>Card finish</h3>${chips('finish', { gold: 'Gold', holo: 'Holo', metal: 'Metal', brand: 'Your brand' }, st.finish)}
      <h3>Effect on the last stamp</h3>${chips('effect', EFFECTS, st.effect)}
      <h3>Finale</h3>${chips('finale', { flip: 'Flip', spin: 'Spin', rays: 'Rays' }, st.finale)}
      <h3>Redeem ticket</h3>${chips('ticket', { holo: 'Holo', pulse: 'Pulse', aurora: 'Aurora' }, st.ticket)}
      <h3>Your words</h3>${field('Headline', `<input class="input" data-k="headline" value="${esc(st.headline)}">`)}${field('Message', `<input class="input" data-k="message" value="${esc(st.message)}">`)}
      <p class="tiny muted">Placeholders: {name}, {visits}, {reward}</p>
      <h3>Intensity</h3>${chips('intensity', { subtle: 'Subtle', normal: 'Normal', maximum: 'Maximum' }, st.intensity)}
      <div class="row" style="justify-content:space-between;margin-top:.8rem"><b class="small">Sound</b>${toggle('sound', st.sound)}</div>
      <h3>Thank-you stamps on the next card</h3>${chips('thankYou', { 0: 'None', 1: '1', 2: '2' }, s.thankYou)}
      <h3>Halfway bonus</h3><div class="row" style="justify-content:space-between"><span class="small">${s.halfway.on ? `${esc(s.halfway.gift)} at stamp ${s.halfway.at}` : 'Off'}</span><a class="btn btn-ghost btn-sm" href="#/card">Edit</a></div>
    </div>
    <div class="preview-stage" data-preview></div></div>`;
    preview();
  };
  async function preview() {
    const s = S.shop();
    const box = el.querySelector('[data-preview]');
    const vars = { name: 'Asha', visits: s.stamps, reward: s.reward };
    const qr = await qrSVG('IL2:preview', { ecc: 'L', margin: 1 });
    box.innerHTML = `<div style="width:340px;display:grid;gap:12px"><div id="rw-card">${walletCardHTML(s, { stamps: s.stamps, member: 'Asha', qr, finish: s.studio.finish, edition: 'Reward edition' })}</div>
      <div class="cp-banner reward" style="margin:0"><h3 style="color:#fff">${esc(fillPlaceholders(s.studio.headline, vars))}</h3><p style="margin:0;opacity:.85">${esc(fillPlaceholders(s.studio.message, vars))}</p></div>
      <button class="btn btn-accent btn-block" data-play>▶ Play the moment</button></div>
      <div style="width:300px"><span class="label">Redeem ticket</span><div class="ticket t-${esc(s.studio.ticket)}" style="margin-top:.4rem"><div><div class="small" style="font-weight:700">${esc(s.name)}</div><div style="font-family:var(--font-display);font-size:1.6rem;font-weight:700">${esc(s.reward)}</div><div class="ticket-clock" data-clock></div><div class="small">✓ Asha</div></div></div><p class="small muted" style="margin-top:.5rem">The pattern and clock move, so a screenshot gives itself away. The card also shows a code the station can check.</p></div>`;
    const clock = box.querySelector('[data-clock]');
    const iv = setInterval(() => { if (!document.body.contains(clock)) return clearInterval(iv); clock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }); }, 250);
  }
  bindControls(el, (name, v) => {
    const s = S.shop();
    if (name === 'thankYou') S.updateShop({ thankYou: Number(v) }, true);
    else S.updateShop({ studio: { ...s.studio, [name]: v } }, true);
    preview();
  });
  el.addEventListener('input', (e) => {
    const k = e.target.dataset.k;
    if (k) { S.updateShop({ studio: { ...S.shop().studio, [k]: e.target.value } }, true); preview(); }
  });
  el.addEventListener('click', (e) => {
    if (!e.target.closest('[data-play]')) return;
    const s = S.shop();
    const c = el.querySelector('#rw-card');
    c.classList.remove('finale-flip', 'finale-spin', 'finale-rays');
    void c.offsetWidth;
    c.classList.add(`finale-${s.studio.finale}`);
    playEffect(s.studio.effect, { intensity: s.studio.intensity, ink: s.ink });
    if (s.studio.sound) chime();
  });
  draw();
}

export function programs(el) {
  const draw = () => {
    const s = S.shop();
    const P = s.programs;
    const { cs } = customersNow();
    const dist = P.vip.levels.map((l, i) => cs.filter((c) => c.vipRank === i).length);
    el.innerHTML = `${demoNote(s)}<div class="view-head"><div><h1>Programs</h1><p>Not every shop counts the same way.</p></div></div>
    <div class="grid-main">
      <div class="box"><h2>How stamps are earned</h2>
        ${chips('pv', { visit: 'One per visit', item: 'One per item', spend: 'By amount spent' }, s.perVisit.mode)}
        ${s.perVisit.mode === 'spend' ? field(`One stamp per (${esc(s.currency)})`, `<input class="input" type="number" min="1" data-pv-amount value="${s.perVisit.amount || 100}">`) : ''}
        <p class="small muted" style="margin-top:.6rem">${s.perVisit.mode === 'spend' ? 'The team types the bill amount at the station; digtialcards.online works out the stamps.' : s.perVisit.mode === 'item' ? 'The team gives +2, +3 at the station for several items.' : 'One stamp per visit, with the cooldown you set in Settings.'}</p>
        <h2 style="margin-top:1.2rem">Membership levels</h2><p class="small muted">Bronze, Silver, Gold, Platinum, Diamond. Customers move up by visits; each card shows its level, the next one and the perk. Type a name, the visits it needs and the perk.</p>
        ${P.vip.levels.map((l, i) => `<div class="grid-2" style="grid-template-columns:1fr 80px 1.4fr auto;align-items:center;margin-bottom:.4rem"><input class="input" data-vip="${i}.name" value="${esc(l.name)}"><input class="input" type="number" min="0" data-vip="${i}.min" value="${l.min}" title="Visits"><input class="input" data-vip="${i}.perk" value="${esc(l.perk)}" placeholder="Perk"><span class="badge">${dist[i]}</span></div>`).join('')}
        <div class="row">${P.vip.levels.length < 5 ? '<button class="btn btn-ghost btn-sm" data-addvip>+ Level</button>' : ''}${P.vip.levels.length > 1 ? '<button class="btn btn-ghost btn-sm" data-delvip>Remove last</button>' : ''}</div>
      </div>
      <div class="box"><div class="row" style="justify-content:space-between"><h2>Session passes</h2>${toggle('pass', P.pass.on)}</div>
        <p class="small muted">Prepaid packs for yoga, gyms, salons or car washes. Every visit counts down.</p>
        <div class="grid-2">${field('Name', `<input class="input" data-pass="name" value="${esc(P.pass.name)}">`)}${field('Sessions', `<input class="input" type="number" min="2" max="50" data-pass="size" value="${P.pass.size}">`)}</div>
        <div class="wcard" style="--bg:${esc(s.color)};margin:.4rem 0 1rem"><div class="wcard-head"><div class="wcard-logo">${esc(s.initials)}</div><div class="wcard-name">${esc(s.name)}</div><div class="wcard-count"><small>Pass</small><b>${Math.max(0, P.pass.size - 3)}/${P.pass.size}</b></div></div><div style="padding:.2rem .95rem 1rem"><small style="opacity:.7;font-size:.6rem;letter-spacing:.1em;text-transform:uppercase;font-weight:700">${esc(P.pass.name)}</small><div style="font-size:1.6rem;font-weight:800">${Math.max(0, P.pass.size - 3)} sessions left</div></div></div>
        <div class="row" style="justify-content:space-between"><h2>Visit streaks</h2>${toggle('streak', P.streak.on)}</div>
        <p class="small muted">Come every week, earn a bonus.</p>
        <div class="grid-2">${field('Weeks in a row', `<input class="input" type="number" min="2" max="12" data-streak="weeks" value="${P.streak.weeks}">`)}${field('Bonus stamps', `<input class="input" type="number" min="1" max="5" data-streak="bonus" value="${P.streak.bonus}">`)}</div>
        <p class="small muted">Double-stamp hours live in <a href="#/campaigns">Campaigns</a>.</p>
      </div>
    </div>`;
  };
  const setP = (fn) => { const P = JSON.parse(JSON.stringify(S.shop().programs)); fn(P); S.updateShop({ programs: P }, true); };
  bindControls(el, (name, v) => {
    if (name === 'pv') { S.updateShop({ perVisit: { mode: v, amount: S.shop().perVisit.amount || 100 } }, true); draw(); }
    else if (name === 'pass' || name === 'streak') setP((P) => { P[name].on = v; });
  });
  el.addEventListener('change', (e) => {
    const t2 = e.target;
    if (t2.dataset.vip) { const [i, k] = t2.dataset.vip.split('.'); setP((P) => { P.vip.levels[i][k] = k === 'min' ? Number(t2.value) : t2.value; P.vip.levels.sort((a, b) => a.min - b.min); }); draw(); }
    if (t2.dataset.pass) { setP((P) => { P.pass[t2.dataset.pass] = t2.dataset.pass === 'size' ? Number(t2.value) : t2.value; }); draw(); }
    if (t2.dataset.streak) setP((P) => { P.streak[t2.dataset.streak] = Number(t2.value); });
    if (t2.matches('[data-pv-amount]')) S.updateShop({ perVisit: { mode: 'spend', amount: Number(t2.value) } }, true);
  });
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-addvip]')) { setP((P) => { const last = P.vip.levels[P.vip.levels.length - 1]; const i = Math.min(P.vip.levels.length, METAL_NAMES.length - 1); P.vip.levels.push({ name: METAL_NAMES.find((n) => !P.vip.levels.some((l) => l.name === n)) || `Level ${P.vip.levels.length + 1}`, min: (last ? last.min : 0) + 25, perk: '', color: METAL_COLORS[i] }); }); draw(); }
    if (e.target.closest('[data-delvip]')) { setP((P) => { P.vip.levels.pop(); }); draw(); }
  });
  draw();
}
