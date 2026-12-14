// Stamp station (with a live simulator), Locations, Team, Settings.
import * as S from '../store.js';
import { joinLink, pairLink, stampLink, siteBase, makeToken, newSecret } from '../../core/codes.js';
import { windowOf, msLeftInWindow, CODE_WINDOW_MS, DAY } from '../../core/logic.js';
import { qrSVG } from '../../core/qr.js';
import { CURRENCIES, INDUSTRIES, PLANS } from '../../config.js';
import { money, num, ago } from '../../core/format.js';
import { esc, toast, modal, closeModal, download, field, chips, bindControls } from '../ui.js';
import { demoNote, customersNow } from './grow.js';

export function station(el) {
  let timer = null;
  let shownW = -1;
  let link = '';
  let team = 0;
  const draw = async () => {
    const s = S.shop();
    const base = siteBase();
    el.innerHTML = `${demoNote(s)}<div class="view-head"><div><h1>Stamp station</h1><p>Any old tablet or phone at the counter. The code changes every 20 seconds, so a photo of it is useless later.</p></div>
      <div class="row"><a class="btn btn-accent" href="${base}station/?shop=${encodeURIComponent(s.id)}" target="_blank" rel="noopener">Open station on this device</a><button class="btn btn-ghost" data-pair>Pair a tablet</button></div></div>
    <div class="box"><div class="box-head"><div><h2>Try it here</h2><p>The phone on the left is a real customer card. Press “Customer scans” to hand it the current code, as a phone camera would.</p></div></div>
      <div class="sim"><div class="phone"><div class="phone-notch"></div><div class="phone-screen"><iframe title="Customer card" data-phone src="${joinLink(base, s)}"></iframe></div></div>
        <div style="display:grid;gap:14px;align-content:start">
          <div class="mini-station"><div style="font-weight:800;margin-bottom:.5rem">${esc(s.name)} · station</div><div class="qr" data-qr></div><div class="small" style="margin-top:.5rem;opacity:.8">New code in <b data-secs>20</b> s${s.cooldownH ? ` · cooldown ${s.cooldownH} h` : ' · cooldown off'}</div><div data-teamtag class="badge gold" style="margin-top:.4rem" hidden></div></div>
          <div class="row"><button class="btn btn-primary" data-scan>📱 Customer scans</button><button class="btn btn-ghost" data-team="2">Team +2</button><button class="btn btn-ghost" data-team="3">Team +3</button><a class="btn btn-ghost" data-newtab target="_blank" rel="noopener">Open card in a new tab</a></div>
          <p class="small muted">With a real phone: scan the code with the camera. The first scan creates the card, later scans add stamps. ${s.cooldownH ? `Your cooldown is ${s.cooldownH} h; change it in Settings.` : ''}</p>
          <div class="box" style="padding:.8rem"><b>How the station stays honest</b><ul class="small muted" style="margin:.4rem 0 0;padding-left:1.1rem"><li>Each code is signed with your shop's secret key and expires within about a minute.</li><li>One stamp per visit: the card refuses a second scan inside the cooldown.</li><li>At the reward, the station scans the card and checks every stamp's signature, and that none were used before.</li></ul></div>
        </div></div></div>`;
    tick(true);
  };
  async function tick(force = false) {
    const s = S.shop();
    const now = Date.now();
    const w = windowOf(now);
    const qrEl = el.querySelector('[data-qr]');
    if (!qrEl) return;
    if (force || w !== shownW) {
      if (w !== shownW && !force) team = 0;
      shownW = w;
      const tok = await makeToken(s.secret, s.id, { w, n: team || 1, team: !!team });
      link = stampLink(siteBase(), s, tok);
      qrEl.innerHTML = await qrSVG(link, { ecc: 'L', margin: 1 });
      const nt = el.querySelector('[data-newtab]');
      if (nt) nt.href = link;
      const tag = el.querySelector('[data-teamtag]');
      tag.hidden = !team;
      tag.textContent = team ? `Team code +${team}` : '';
    }
    const secs = el.querySelector('[data-secs]');
    if (secs) secs.textContent = Math.ceil(msLeftInWindow(now) / 1000);
  }
  el.addEventListener('click', async (e) => {
    const s = S.shop();
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-scan')) { S.bc && S.bc.postMessage({ type: 'scan', hash: link.slice(link.indexOf('#')) }); }
    if (b.dataset.team) { team = Number(b.dataset.team); tick(true); toast(`Team code +${team} is on the station for about a minute`); }
    if (b.hasAttribute('data-pair')) {
      const url = pairLink(siteBase(), s, s.secret);
      const m = modal('Pair a tablet', `<p class="small">Scan this with the tablet's camera, then add the page to its home screen. The tablet keeps your shop's signing key.</p><div style="max-width:260px;margin:0 auto">${await qrSVG(url, { ecc: 'L' })}</div>
        <p class="small" style="color:var(--accent-ink);margin-top:.8rem"><b>Keep this code private.</b> Anyone with it can show valid stamp codes. If it leaks, make a new key in Settings.</p><button class="btn btn-ghost btn-block" data-copy>Copy pairing link</button>`);
      m.querySelector('[data-copy]').onclick = async () => { try { await navigator.clipboard.writeText(url); toast('Pairing link copied'); } catch { prompt('', url); } };
    }
  });
  draw();
  timer = setInterval(() => tick(), 250);
  return { cleanup: () => clearInterval(timer) };
}

export function locations(el) {
  const draw = () => {
    const { s, now, cs } = customersNow();
    const L = s.locations;
    const stats = L.map((l) => {
      const v30 = cs.reduce((a, c) => a + c.visits.filter((v) => v.loc === l.id && v.at > now - 30 * DAY).length, 0);
      const today = cs.reduce((a, c) => a + c.visits.filter((v) => v.loc === l.id && v.at > now - DAY).length, 0);
      const home = cs.filter((c) => c.home === l.id);
      const rr = home.length ? home.filter((c) => c.status === 'regular').length / home.length : 0;
      return { ...l, v30, today, customers: home.length, rr };
    });
    const pts = L.filter((l) => l.lat && l.lng);
    const [minLat, maxLat] = [Math.min(...pts.map((p) => p.lat)), Math.max(...pts.map((p) => p.lat))];
    const [minLng, maxLng] = [Math.min(...pts.map((p) => p.lng)), Math.max(...pts.map((p) => p.lng))];
    const pos = (p) => ({ x: pts.length > 1 ? 12 + ((p.lng - minLng) / (maxLng - minLng || 1)) * 76 : 50, y: pts.length > 1 ? 18 + ((maxLat - p.lat) / (maxLat - minLat || 1)) * 70 : 55 });
    el.innerHTML = `${demoNote(s)}<div class="view-head"><div><h1>Locations</h1><p>One card for every location. Stamps count everywhere; numbers per branch.</p></div><button class="btn btn-primary btn-sm" data-add>Add location</button></div>
    <div class="grid-main"><div class="box"><h2>Side by side</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Location</th><th>Stamps today</th><th>Visits 30 d</th><th>Home customers</th><th>Regulars</th><th></th></tr></thead><tbody>
      ${stats.map((l) => `<tr><td><b>${esc(l.name)}</b>${l.lat ? `<br><span class="tiny muted">${l.lat.toFixed(3)}, ${l.lng.toFixed(3)}</span>` : ''}</td><td>${l.today}</td><td>${num(l.v30)}</td><td>${l.customers}</td><td>${Math.round(l.rr * 100)}%</td><td><button class="btn btn-ghost btn-sm" data-edit="${l.id}">Edit</button></td></tr>`).join('')}</tbody></table></div>
      <p class="small muted">${L.length > 1 ? 'Several locations, one customer base: that is the Chain plan.' : 'Add a second location to compare branches.'}</p></div>
      <div class="box"><h2>Map</h2>${pts.length ? `<div class="mapbox">${pts.map((p) => { const q = pos(p); return `<div class="pin" style="left:${q.x}%;top:${q.y}%"><span>${esc(p.name)} · ${stats.find((x) => x.id === p.id).today}</span><i></i></div>`; }).join('')}</div><p class="tiny muted">Positions from each location's coordinates.</p>` : '<div class="empty">Add coordinates to see your locations on the map.</div>'}</div></div>`;
  };
  const edit = (id) => {
    const s = S.shop();
    const l = s.locations.find((x) => x.id === id) || { id: Math.max(-1, ...s.locations.map((x) => x.id)) + 1, name: '', lat: null, lng: null };
    const m = modal(id == null ? 'Add location' : 'Edit location', `${field('Name', `<input class="input" data-n value="${esc(l.name)}">`)}<div class="grid-2">${field('Latitude', `<input class="input" type="number" step="0.0001" data-lat value="${l.lat ?? ''}">`)}${field('Longitude', `<input class="input" type="number" step="0.0001" data-lng value="${l.lng ?? ''}">`)}</div><p class="tiny muted">Coordinates are used for the map, weather campaigns and (with Wallet passes) the nearby reminder.</p><button class="btn btn-primary btn-block" data-save>Save</button>`);
    m.querySelector('[data-save]').onclick = () => {
      const n = { ...l, name: m.querySelector('[data-n]').value || 'Location', lat: parseFloat(m.querySelector('[data-lat]').value) || null, lng: parseFloat(m.querySelector('[data-lng]').value) || null };
      const list = s.locations.filter((x) => x.id !== n.id).concat(n).sort((a, b) => a.id - b.id);
      S.updateShop({ locations: list }, true);
      closeModal();
      draw();
    };
  };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-add')) edit(null);
    if (b.dataset.edit) edit(Number(b.dataset.edit));
  });
  draw();
  return { onData: draw };
}

export function team(el) {
  const draw = () => {
    const { s, now, cs } = customersNow();
    const week = now - 7 * DAY;
    const board = s.team.map((m, i) => ({ ...m, cards: cs.filter((c) => c.visits[0] && c.visits[0].at > week && c.visits[0].staff === i - 1).length, stamps: cs.reduce((a, c) => a + c.visits.filter((v) => v.at > week && v.staff === i - 1).length, 0) })).sort((a, b) => b.cards - a.cards);
    el.innerHTML = `${demoNote(s)}<div class="view-head"><div><h1>Team</h1><p>Everyone stamps with their own login, and sees only what they need.</p></div><button class="btn btn-primary btn-sm" data-add>Add person</button></div>
    <div class="grid-main"><div class="box"><h2>People and permissions</h2>
      ${s.team.map((m, i) => `<div style="padding:.8rem 0;border-bottom:1px solid var(--line)"><div class="row" style="justify-content:space-between"><div class="row"><span class="avatar">${esc(m.name.slice(0, 2).toUpperCase())}</span><b>${esc(m.name)}</b><span class="badge ${m.role === 'owner' ? 'gold' : m.role === 'manager' ? 'blue' : ''}">${m.role}</span></div>
        ${m.role !== 'owner' ? `<div class="row"><select class="select" style="width:auto" data-role="${i}"><option ${m.role === 'manager' ? 'selected' : ''}>manager</option><option ${m.role === 'staff' ? 'selected' : ''}>staff</option></select><button class="btn btn-ghost btn-sm" data-del="${i}">Remove</button></div>` : '<span class="small muted">Everything, including plan and payment</span>'}</div>
        ${m.role !== 'owner' ? `<div class="perm-grid" style="margin-top:.6rem">${Object.entries(S.PERMS).map(([k, v]) => `<label><input type="checkbox" data-perm="${i}:${k}" ${m.perms.includes(k) ? 'checked' : ''}> ${v}</label>`).join('')}</div>` : ''}</div>`).join('')}
      <p class="tiny muted" style="margin-top:.8rem">Team logins and enforced permissions need the server phase; here they are saved as your plan for each person.</p></div>
      <div class="box"><h2>Leaderboard · this week</h2><p class="small muted">Who signs up the most new cards.</p><ul class="list">${board.filter((m) => m.role !== 'owner').map((m, i) => `<li><span class="avatar">${i + 1}</span><span class="grow"><b>${esc(m.name)}</b><span>${m.stamps} stamps given</span></span><b>${m.cards} new</b></li>`).join('') || '<li class="muted">Add your team to see this.</li>'}</ul></div></div>`;
  };
  el.addEventListener('change', (e) => {
    const s = S.shop();
    const T = JSON.parse(JSON.stringify(s.team));
    if (e.target.dataset.role) { T[e.target.dataset.role].role = e.target.value; }
    if (e.target.dataset.perm) {
      const [i, k] = e.target.dataset.perm.split(':');
      T[i].perms = e.target.checked ? [...new Set([...T[i].perms, k])] : T[i].perms.filter((p) => p !== k);
    }
    S.updateShop({ team: T }, true);
    draw();
  });
  el.addEventListener('click', (e) => {
    const s = S.shop();
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.del) { S.updateShop({ team: s.team.filter((_, i) => i !== Number(b.dataset.del)) }, true); draw(); }
    if (b.hasAttribute('data-add')) {
      const m = modal('Add a person', `${field('Name', '<input class="input" data-n>')}${field('Role', '<select class="select" data-r><option>staff</option><option>manager</option></select>')}<button class="btn btn-primary btn-block" data-save>Add</button>`);
      m.querySelector('[data-save]').onclick = () => {
        const name = m.querySelector('[data-n]').value.trim();
        if (!name) return;
        const role = m.querySelector('[data-r]').value;
        S.updateShop({ team: [...s.team, { id: 'p' + Date.now().toString(36), name, role, perms: role === 'manager' ? Object.keys(S.PERMS) : ['stamp', 'redeem'], locs: 'all' }] }, true);
        closeModal();
        draw();
      };
    }
  });
  draw();
  return { onData: draw };
}

export function settings(el) {
  const draw = () => {
    const s = S.shop();
    el.innerHTML = `${demoNote(s)}<div class="view-head"><div><h1>Settings</h1><p>${esc(s.name)}</p></div></div>
    <div class="grid-main"><div class="box">
      <h2>Stamping</h2>
      <div class="field"><span>Cooldown: one stamp per</span>${chips('cooldownH', { 0: 'No limit', 1: '1 h', 3: '3 h', 4: '4 h', 12: '12 h', 24: 'Day' }, s.cooldownH)}</div>
      <p class="small muted">A second scan inside the cooldown says “already stamped”. Team codes skip it.</p>
      <h2 style="margin-top:1.2rem">Money</h2>
      <div class="field"><span>Currency</span><select class="select" data-cur>${Object.entries(CURRENCIES).map(([k, v]) => `<option value="${k}" ${s.currency === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></div>
      <h2 style="margin-top:1.2rem">Signing key</h2>
      <p class="small muted">Every station code is signed with this shop's key. Make a new one if a pairing code got out; stations must then be paired again.</p>
      <button class="btn btn-ghost btn-sm" data-rekey ${s.demo ? 'disabled title="The demo key is fixed"' : ''}>Make a new key</button>
    </div>
    <div class="box"><h2>Your data</h2><p class="small muted">Everything lives in this browser. Back it up, or move it to another computer.</p>
      <div class="row"><button class="btn btn-ghost btn-sm" data-backup>Download backup</button><label class="btn btn-ghost btn-sm">Restore backup<input type="file" accept="application/json" data-restore hidden></label></div>
      <h2 style="margin-top:1.2rem">Shops</h2>
      <ul class="list">${S.shops().map((x) => `<li><span class="avatar" style="background:${esc(x.color)};color:#fff">${esc(x.initials || '')}</span><span class="grow"><b>${esc(x.name)}</b><span>${x.demo ? 'Demo shop' : 'Created ' + new Date(x.createdAt).toLocaleDateString()}</span></span>${x.demo ? '<button class="btn btn-ghost btn-sm" data-resetdemo>Reset</button>' : `<button class="btn btn-ghost btn-sm" data-delshop="${esc(x.id)}">Delete</button>`}</li>`).join('')}</ul>
      <h2 style="margin-top:1.2rem">Plans</h2><p class="small muted">${PLANS.map((p) => `${p.name} ${money(p.monthly[s.currency] || p.monthly.USD, s.currency)}/mo`).join(' · ')}. Prices are placeholders in <code>assets/js/config.js</code>.</p>
    </div></div>`;
  };
  bindControls(el, (name, v) => { if (name === 'cooldownH') { S.updateShop({ cooldownH: Number(v) }, true); toast('Cooldown saved'); } });
  el.addEventListener('change', async (e) => {
    if (e.target.matches('[data-cur]')) { S.updateShop({ currency: e.target.value }, true); toast('Currency saved'); }
    if (e.target.matches('[data-restore]') && e.target.files[0]) {
      try {
        const data = JSON.parse(await e.target.files[0].text());
        if (!data.shops) throw new Error('not a backup');
        localStorage.setItem('inkloop:owner:v1', JSON.stringify(data));
        location.reload();
      } catch { toast('That file is not a digtialcards.online backup'); }
    }
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-backup')) download(`digtialcards-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(S.all()), 'application/json');
    if (b.hasAttribute('data-rekey')) { S.updateShop({ secret: newSecret() }, true); toast('New key made. Pair your stations again.'); }
    if (b.hasAttribute('data-resetdemo')) { S.resetDemo(); toast('Demo shop reset'); }
    if (b.dataset.delshop) {
      const m = modal('Delete shop?', `<p>This removes the shop and its data from this browser. It cannot be undone.</p><div class="row"><button class="btn btn-accent" data-yes>Delete</button><button class="btn btn-ghost" data-close>Cancel</button></div>`);
      m.querySelector('[data-yes]').onclick = () => { S.deleteShop(b.dataset.delshop); closeModal(); };
    }
  });
  draw();
}
