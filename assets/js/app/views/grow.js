// Overview, Customers, Segments
import * as S from '../store.js';
import { industry } from '../../config.js';
import { enrich, kpis, weekly, revenueByKind, activity, csv } from '../../core/analytics.js';
import { inControlGroup, marketingAllowed, evaluateSegment, SEGMENT_FIELDS, DAY } from '../../core/logic.js';
import { money, num, ago, rhythmText, awayText, initials } from '../../core/format.js';
import { esc, delta, svgBars, toast, drawer, closeDrawer, download, modal, closeModal } from '../ui.js';

export const KIND_NAMES = { winback: 'Win-back autopilot', birthday: 'Birthday', friend: 'Bring a friend', double: 'Double-stamp hours', campaign: 'Own campaigns', review: 'Reviews', weather: 'Weather' };
const STATUS = { regular: ['Regular', 'green'], at_risk: ['At risk', 'red'], new: ['New', 'blue'] };

export function customersNow() {
  const s = S.shop();
  const r = S.records();
  const now = Date.now();
  return { s, r, now, cs: enrich(r.customers, now, { fallbackDays: industry(s.industry).rhythm, vip: s.programs.vip.levels }) };
}

export function demoNote(s) {
  return s.demo ? `<div class="demo-note"><span>👀 You're exploring <b>${esc(s.name)}</b>, a demo shop with sample data. Everything works; nothing leaves this browser.</span><a class="btn btn-primary btn-sm" href="#/new">Create your own card</a></div>` : '';
}

// Win back: messages go to customers allowed by the weekly cap; the control group is held out.
export function winBack(list) {
  const s = S.shop();
  const now = Date.now();
  let sent = 0, held = 0, skipped = 0;
  const msgs = [];
  for (const c of list) {
    if (!marketingAllowed(c.lastMarketingAt, now)) { skipped++; continue; }
    const control = inControlGroup(c.id);
    msgs.push({ kind: 'winback', customerId: c.id, at: now, control, returnedAt: null, revenue: 0 });
    control ? held++ : sent++;
  }
  if (msgs.length) S.addMessages(msgs);
  S.addEvent({ kind: 'Win-back', name: `${sent} customer${sent === 1 ? '' : 's'}`, n: sent });
  const where = s.demo ? 'Sent (simulated)' : 'Queued. Sending to phones needs Wallet passes (server phase)';
  toast(`${where}: ${sent} · ${held} held out as control${skipped ? ` · ${skipped} already messaged this week` : ''}`);
}

export function overview(el) {
  const draw = () => {
    const { s, r, now, cs } = customersNow();
    const k = kpis(cs, r.messages, now);
    const wk = weekly(cs, now);
    wk[wk.length - 1].label = 'This wk';
    const risk = cs.filter((c) => c.status === 'at_risk').sort((a, b) => b.value - a.value);
    const kinds = revenueByKind(r.messages, now, 30);
    const maxKind = Math.max(1, ...kinds.map((x) => x[1]));
    const act = [...r.events.map((e) => ({ ...e, live: true })), ...activity(cs, now)].sort((a, b) => b.at - a.at).slice(0, 8);
    const cur = s.currency;
    el.innerHTML = `${demoNote(s)}
    <div class="view-head"><div><h1>Overview</h1><p>Last 30 days compared with the 30 before.</p></div>
      <div class="row"><a class="btn btn-ghost btn-sm" href="#/campaigns">Campaigns</a><a class="btn btn-accent btn-sm" href="#/station">Open stamp station</a></div></div>
    <div class="cards4">
      <div class="kpi"><small>Brought back <span class="pill-note" title="${k.label === 'measured' ? 'Messaged customers vs. the held-out control group' : 'Not enough control-group data yet'}">${k.label}</span></small><b>${money(k.broughtBack, cur)}</b>${delta(k.broughtBack, k.broughtBackPrev)}</div>
      <div class="kpi"><small>Customers back</small><b>${num(k.customersBack)}</b>${delta(k.customersBack, k.customersBackPrev, false)}</div>
      <div class="kpi"><small>Active cards</small><b>${num(k.activeCards)}</b>${delta(k.activeCards, k.activePrev, false)}</div>
      <div class="kpi"><small>Return rate</small><b>${Math.round(k.returnRate * 100)}%</b>${delta(k.returnRate * 100, k.returnRatePrev * 100, false).replace('</span>', ' pts</span>')}</div>
    </div>
    <div class="grid-main">
      <div class="box"><div class="box-head"><div><h2>Visits per week</h2><p>All visits, and the ones a message brought back</p></div><div class="legend"><span><i style="background:#D9CDB4"></i>All</span><span><i style="background:#E2552F"></i>Brought back</span></div></div>${svgBars(wk)}</div>
      <div class="box"><div class="box-head"><div><h2>At risk <span class="badge red">${risk.length}</span></h2><p>Much later than their own rhythm</p></div>${risk.length ? `<button class="btn btn-primary btn-sm" data-winall>Win back all ${risk.length}</button>` : ''}</div>
        <ul class="list">${risk.slice(0, 5).map((c) => `<li><span class="avatar">${initials(c.name)}</span><span class="grow"><b>${esc(c.name)}</b><span>${rhythmText(c.rhythm)} · away ${awayText(c.daysAway)}</span></span><button class="btn btn-ghost btn-sm" data-win="${c.id}" ${marketingAllowed(c.lastMarketingAt, now) ? '' : 'disabled title="Already messaged this week"'}>Win back</button></li>`).join('') || '<li class="muted">Nobody is overdue. 🎉</li>'}</ul></div>
    </div>
    <div class="grid-main">
      <div class="box"><div class="box-head"><h2>Live activity</h2><span class="badge green">● Live</span></div>
        <ul class="list">${act.map((a) => `<li><span class="avatar">${a.kind === 'Back!' ? '↩' : a.kind === 'New card' ? '＋' : a.kind === 'Reward' ? '★' : '✓'}</span><span class="grow"><b>${esc(a.kind)} · ${esc(a.name)}</b><span>${a.amount ? `+ ${money(a.amount, cur)} · ` : ''}${s.locations[a.loc] && s.locations.length > 1 ? esc(s.locations[a.loc].name) + ' · ' : ''}${ago(a.at, now)}</span></span>${a.live ? '<span class="badge gold">this browser</span>' : ''}</li>`).join('') || '<li class="muted">No visits yet. Open the stamp station and scan with a phone.</li>'}</ul></div>
      <div class="box"><div class="box-head"><div><h2>What brings the most</h2><p>Revenue from visits each one brought back, this month</p></div></div>
        <div class="bars">${kinds.map(([kind, v]) => `<div class="bar-row"><span>${KIND_NAMES[kind] || kind}</span><span class="bar-track"><span style="width:${(v / maxKind) * 100}%"></span></span><b>${money(v, cur)}</b></div>`).join('') || '<p class="muted small">Switch on win-back and birthdays in Campaigns to see results here.</p>'}</div></div>
    </div>`;
    el.querySelector('[data-winall]')?.addEventListener('click', () => winBack(risk));
    el.querySelectorAll('[data-win]').forEach((b) => b.addEventListener('click', () => winBack(risk.filter((c) => c.id === b.dataset.win))));
  };
  draw();
  return { onData: draw };
}

export function customers(el) {
  let q = '';
  let status = 'all';
  let seg = '';
  let sort = { key: 'last', dir: -1 };
  const cols = [
    { key: 'name', label: 'Name', get: (c) => c.name },
    { key: 'visits', label: 'Visits', get: (c) => c.visits.length },
    { key: 'rhythm', label: 'Rhythm', get: (c) => c.rhythm ?? 999, show: (c) => rhythmText(c.rhythm) },
    { key: 'last', label: 'Last visit', get: (c) => c.last || 0, show: (c) => (c.last ? ago(c.last) : '—') },
    { key: 'value', label: 'Value', get: (c) => c.value },
    { key: 'stamps', label: 'Card', get: (c) => c.card.stamps },
    { key: 'status', label: 'Status', get: (c) => c.status },
  ];
  const filtered = (cs, s, now) => cs.filter((c) => (!q || c.name.toLowerCase().includes(q)) && (status === 'all' || c.status === status) && (!seg || evaluateSegment(c, s.segments.find((x) => x.id === seg), now, s)));
  const draw = () => {
    const { s, now, cs } = customersNow();
    const list = filtered(cs, s, now);
    const col = cols.find((c) => c.key === sort.key);
    list.sort((a, b) => { const x = col.get(a); const y = col.get(b); return (x > y ? 1 : x < y ? -1 : 0) * sort.dir; });
    const counts = { all: cs.length, regular: 0, at_risk: 0, new: 0 };
    cs.forEach((c) => counts[c.status]++);
    el.innerHTML = `${demoNote(s)}<div class="view-head"><div><h1>Customers</h1><p>${num(cs.length)} cards · click a row for details</p></div><button class="btn btn-ghost btn-sm" data-export>Export CSV (${list.length})</button></div>
      <div class="filters"><input class="input" type="search" placeholder="Search by name" value="${esc(q)}" data-q>
        <div class="chips">${Object.entries({ all: 'All', regular: 'Regular', at_risk: 'At risk', new: 'New' }).map(([k, v]) => `<button class="chip" data-status="${k}" aria-pressed="${status === k}">${v} ${counts[k]}</button>`).join('')}</div>
        <select class="select" style="width:auto" data-seg><option value="">All segments</option>${s.segments.map((x) => `<option value="${x.id}" ${seg === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
      <div class="box tbl-wrap"><table class="tbl"><thead><tr>${cols.map((c) => `<th data-sort="${c.key}">${c.label}${sort.key === c.key ? (sort.dir > 0 ? ' ↑' : ' ↓') : ''}</th>`).join('')}</tr></thead>
      <tbody>${list.slice(0, 300).map((c) => `<tr data-id="${c.id}"><td><b>${esc(c.name)}</b>${c.vipName && c.vipRank > 0 ? ` <span class="badge gold">${esc(c.vipName)}</span>` : ''}</td><td>${c.visits.length}</td><td>${rhythmText(c.rhythm)}</td><td>${c.last ? ago(c.last, now) : '—'}</td><td>${money(c.value, s.currency)}</td><td>${c.card.stamps}/${s.stamps}</td><td><span class="badge ${STATUS[c.status][1]}">${STATUS[c.status][0]}</span></td></tr>`).join('')}</tbody></table>
      ${list.length > 300 ? `<p class="small muted">Showing 300 of ${list.length}. Narrow the search to see more.</p>` : ''}${!list.length ? '<div class="empty">No customers match.</div>' : ''}</div>`;
  };
  el.addEventListener('input', (e) => { if (e.target.matches('[data-q]')) { q = e.target.value.toLowerCase(); const pos = e.target.selectionStart; draw(); const i = el.querySelector('[data-q]'); i.focus(); i.setSelectionRange(pos, pos); } });
  el.addEventListener('change', (e) => { if (e.target.matches('[data-seg]')) { seg = e.target.value; draw(); } });
  el.addEventListener('click', (e) => {
    const st = e.target.closest('[data-status]');
    if (st) { status = st.dataset.status; return draw(); }
    const th = e.target.closest('[data-sort]');
    if (th) { sort = { key: th.dataset.sort, dir: sort.key === th.dataset.sort ? -sort.dir : -1 }; return draw(); }
    if (e.target.closest('[data-export]')) {
      const { s, now, cs } = customersNow();
      const rows = filtered(cs, s, now);
      download(`${s.name.replace(/\W+/g, '-').toLowerCase()}-customers.csv`, csv(rows, [
        { label: 'Name', get: (c) => c.name }, { label: 'Visits', get: (c) => c.visits.length }, { label: 'Rhythm (days)', get: (c) => (c.rhythm ? c.rhythm.toFixed(1) : '') },
        { label: 'Last visit', get: (c) => (c.last ? new Date(c.last).toISOString().slice(0, 10) : '') }, { label: 'Value', get: (c) => c.value }, { label: 'Stamps', get: (c) => c.card.stamps },
        { label: 'Status', get: (c) => c.status }, { label: 'Birthday', get: (c) => c.birthday || '' }, { label: 'Contact', get: (c) => c.contact || '' },
      ]), 'text/csv');
      return;
    }
    const tr = e.target.closest('tr[data-id]');
    if (tr) openCustomer(tr.dataset.id);
  });
  function openCustomer(id) {
    const { s, now, cs } = customersNow();
    const c = cs.find((x) => x.id === id);
    if (!c) return;
    const d = drawer(`<div class="modal-head"><h3>${esc(c.name)}</h3><button class="icon-btn" data-close aria-label="Close">✕</button></div>
      <div class="row" style="margin-bottom:.8rem"><span class="badge ${STATUS[c.status][1]}">${STATUS[c.status][0]}</span>${c.vipName ? `<span class="badge gold">${esc(c.vipName)}</span>` : ''}${c.control ? '<span class="badge" title="Held out to measure results">Control group</span>' : ''}</div>
      <div class="grid-2"><div class="kpi"><small>Visits</small><b>${c.visits.length}</b></div><div class="kpi"><small>Value</small><b>${money(c.value, s.currency)}</b></div><div class="kpi"><small>Rhythm</small><b style="font-size:1.2rem">${rhythmText(c.rhythm)}</b></div><div class="kpi"><small>Card</small><b>${c.card.stamps}/${s.stamps}</b></div></div>
      <p class="small muted" style="margin-top:.8rem">Joined ${new Date(c.joinedAt).toLocaleDateString()}${c.birthday ? ` · birthday ${c.birthday.split('-').reverse().join('/')}` : ''}${c.contact ? ` · ${esc(c.contact)}` : ''}</p>
      <div class="row" style="margin:.6rem 0 1rem"><button class="btn btn-primary btn-sm" data-add="1">+1 stamp</button><button class="btn btn-ghost btn-sm" data-add="2">+2</button><button class="btn btn-ghost btn-sm" data-wb ${marketingAllowed(c.lastMarketingAt, now) ? '' : 'disabled'}>Send win-back</button></div>
      <h3 style="font-size:1rem">Visits</h3><ul class="list">${c.visits.slice(-12).reverse().map((v) => `<li><span class="grow"><b>${new Date(v.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</b><span>${v.source === 'team' ? 'Team scan' : 'Station'}${s.locations[v.loc] ? ' · ' + esc(s.locations[v.loc].name) : ''}${v.broughtBy ? ` · brought back by ${KIND_NAMES[v.broughtBy] || v.broughtBy}` : ''}</span></span><b>${v.amount ? money(v.amount, s.currency) : ''}</b></li>`).join('') || '<li class="muted">No visits yet.</li>'}</ul>`);
    d.addEventListener('click', (e) => {
      const add = e.target.closest('[data-add]');
      if (add) { S.addVisit(c.id, { n: Number(add.dataset.add), source: 'team' }); toast(`+${add.dataset.add} stamp for ${c.name}`); openCustomer(id); }
      if (e.target.closest('[data-wb]')) { winBack([c]); openCustomer(id); }
    });
  }
  draw();
  return { onData: draw };
}

const FIELD_LABELS = { visits: 'Visits', daysSince: 'Days since last visit', stampsToGo: 'Stamps to the reward', spend: 'Total spend', vip: 'VIP level (0 = first)', birthdayInDays: 'Days until birthday', location: 'Home location', status: 'Status' };

export function segments(el) {
  let editing = null;
  const draw = () => {
    const { s, now, cs } = customersNow();
    const count = (seg) => cs.filter((c) => evaluateSegment(c, seg, now, s)).length;
    const ed = editing;
    el.innerHTML = `${demoNote(s)}<div class="view-head"><div><h1>Segments</h1><p>Groups that update themselves. Use them in campaigns and the export.</p></div><button class="btn btn-primary btn-sm" data-new>New segment</button></div>
    <div class="grid-main">
      <div class="box"><h2>Your segments</h2><ul class="list">${s.segments.map((g) => `<li><span class="grow"><b>${esc(g.name)}</b><span>${g.rules.length} rule${g.rules.length === 1 ? '' : 's'} · ${g.mode === 'any' ? 'any' : 'all'} must match</span></span><span class="badge">${count(g)}</span><button class="btn btn-ghost btn-sm" data-edit="${g.id}">Edit</button></li>`).join('')}</ul></div>
      <div class="box">${ed ? `<h2>${ed.id ? 'Edit segment' : 'New segment'}</h2>
        <label class="field"><span>Name</span><input class="input" data-name value="${esc(ed.name)}"></label>
        <div class="row" style="margin-bottom:.6rem"><span class="small">Customers must match</span><select class="select" style="width:auto" data-mode><option value="all" ${ed.mode !== 'any' ? 'selected' : ''}>all rules</option><option value="any" ${ed.mode === 'any' ? 'selected' : ''}>at least one rule</option></select></div>
        ${ed.rules.map((r, i) => `<div class="rule-row" data-i="${i}"><select class="select" data-f>${SEGMENT_FIELDS.map((f) => `<option value="${f}" ${r.field === f ? 'selected' : ''}>${FIELD_LABELS[f]}</option>`).join('')}</select>
          <select class="select" data-op>${['>=', '<=', '=', '!='].map((o) => `<option ${r.op === o ? 'selected' : ''}>${o}</option>`).join('')}</select>
          <input class="input" data-v value="${esc(r.value)}" placeholder="${r.field === 'status' ? 'at_risk / regular / new' : 'value'}"><button class="icon-btn" data-del="${i}" aria-label="Remove rule">✕</button></div>`).join('')}
        <button class="btn btn-ghost btn-sm" data-addrule ${ed.rules.length >= 20 ? 'disabled' : ''}>+ Rule</button>
        <p class="reach" style="margin:1rem 0">Matches <b>${count(ed)}</b> customers right now</p>
        <div class="row"><button class="btn btn-primary" data-save>Save</button>${ed.id ? '<button class="btn btn-ghost" data-remove>Delete</button>' : ''}<button class="btn btn-ghost" data-cancel>Cancel</button></div>`
        : `<h2>Start from a template</h2><p class="muted small">Almost full, not seen for a while, birthday soon, at risk, regulars.</p><div class="chips">${S.SEGMENT_TEMPLATES.map((tpl) => `<button class="chip" data-tpl="${tpl.id}">${tpl.name}</button>`).join('')}</div>`}</div>
    </div>`;
  };
  const sync = () => {
    if (!editing) return;
    editing.name = el.querySelector('[data-name]')?.value ?? editing.name;
    editing.mode = el.querySelector('[data-mode]')?.value ?? editing.mode;
    el.querySelectorAll('.rule-row').forEach((row) => {
      const r = editing.rules[row.dataset.i];
      r.field = row.querySelector('[data-f]').value;
      r.op = row.querySelector('[data-op]').value;
      r.value = row.querySelector('[data-v]').value;
    });
  };
  el.addEventListener('change', () => { sync(); draw(); });
  el.addEventListener('click', (e) => {
    const s = S.shop();
    const b = e.target.closest('button');
    if (!b) return;
    sync();
    if (b.hasAttribute('data-new')) editing = { name: 'New segment', mode: 'all', rules: [{ field: 'visits', op: '>=', value: 5 }] };
    else if (b.dataset.tpl) editing = JSON.parse(JSON.stringify({ ...S.SEGMENT_TEMPLATES.find((x) => x.id === b.dataset.tpl), id: null }));
    else if (b.dataset.edit) editing = JSON.parse(JSON.stringify(s.segments.find((x) => x.id === b.dataset.edit)));
    else if (b.hasAttribute('data-addrule')) editing.rules.push({ field: 'daysSince', op: '>=', value: 14 });
    else if (b.dataset.del) editing.rules.splice(Number(b.dataset.del), 1);
    else if (b.hasAttribute('data-cancel')) editing = null;
    else if (b.hasAttribute('data-remove')) { S.updateShop({ segments: s.segments.filter((x) => x.id !== editing.id) }, true); editing = null; toast('Segment deleted'); }
    else if (b.hasAttribute('data-save')) {
      const list = [...s.segments];
      if (editing.id) list[list.findIndex((x) => x.id === editing.id)] = editing;
      else list.push({ ...editing, id: 'g' + Date.now().toString(36) });
      S.updateShop({ segments: list }, true);
      editing = null;
      toast('Segment saved');
    } else return;
    draw();
  });
  draw();
  return { onData: draw };
}
