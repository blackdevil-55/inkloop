// Campaigns: automations, own campaigns with reach and control group, results, calendar.
import * as S from '../store.js';
import { liftByKind, revenueByKind } from '../../core/analytics.js';
import { evaluateSegment, inControlGroup, marketingAllowed, weatherMatches, fillPlaceholders } from '../../core/logic.js';
import { writeMessage, CALENDAR } from '../../core/writer.js';
import { money, ago } from '../../core/format.js';
import { esc, toast, chips, toggle } from '../ui.js';
import { customersNow, demoNote, KIND_NAMES } from './grow.js';

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const AUTOS = [
  { id: 'winback', title: 'Win-back autopilot', text: 'When a customer is away 50% longer than their own rhythm, one message with a small incentive goes to their phone.' },
  { id: 'birthday', title: 'Birthday stamp', text: 'On their birthday at 9:00, a birthday stamp and a short note.' },
  { id: 'review', title: 'Review requests', text: 'After the 3rd visit, ask happy customers for a Google review.' },
  { id: 'friend', title: 'Bring a friend', text: 'Every card has an invite link. Both get a bonus when the friend makes a real visit, not just signs up.' },
  { id: 'double', title: 'Double-stamp hours', text: 'Every visit counts twice in hours you choose. Fills quiet times without discounts.' },
  { id: 'nearby', title: 'Nearby reminder', text: 'The card shows on the lock screen when a customer walks past. Uses no message.', needsWallet: true },
  { id: 'weather', title: 'Weather campaigns', text: 'Rain, sun, heat, cold or snow, today or tomorrow, per location. Forecast from MET Norway.' },
];

let open = null;
let draft = { prompt: '', who: 'risk', when: 'now', at: '', bonus: 1, text: '', variant: 0 };

export function campaigns(el) {
  const draw = () => {
    const { s, r, now, cs } = customersNow();
    const lifts = liftByKind(r.messages, cs, now, 120);
    const rev = Object.fromEntries(revenueByKind(r.messages, now, 30));
    const A = s.automations;
    const seg = draft.who === 'all' ? { rules: [] } : s.segments.find((g) => g.id === draft.who) || { rules: [] };
    const audience = cs.filter((c) => evaluateSegment(c, seg, now, s));
    const capped = audience.filter((c) => !marketingAllowed(c.lastMarketingAt, now)).length;
    const control = audience.filter((c) => marketingAllowed(c.lastMarketingAt, now) && inControlGroup(c.id)).length;
    const reach = audience.length - capped - control;
    const upcoming = CALENDAR.filter((c) => ((c.month - new Date(now).getMonth() + 12) % 12) < 3);
    el.innerHTML = `${demoNote(s)}<div class="view-head"><div><h1>Campaigns</h1><p>Messages land on the lock screen with your name. At most one marketing message per customer per week; about 1 in 10 customers is held out so results are measured, not guessed.</p></div></div>
    <div class="grid-main">
      <div class="box"><div class="box-head"><h2>Automations</h2><span class="small muted">Switch on once, runs by itself</span></div>
        ${AUTOS.map((a) => {
          const L = lifts[a.id];
          return `<div class="auto-row">${toggle('auto:' + a.id, A[a.id].on, a.title)}
            <div><h4>${a.title} ${a.needsWallet ? '<span class="pill-note">needs Wallet passes</span>' : ''}</h4><p>${a.text}</p><button class="btn btn-ghost btn-sm" style="margin-top:.4rem" data-open="${a.id}">${open === a.id ? 'Close' : 'Settings'}</button></div>
            <div class="stat">${rev[a.id] ? `<b>+ ${money(rev[a.id], s.currency)}</b>this month` : ''}${L && L.enough ? `<div>+${Math.round(L.points)} pts vs control</div>` : L ? '<div>not enough data yet</div>' : ''}</div>
            ${open === a.id ? `<div class="auto-detail">${detail(a.id, s)}</div>` : ''}</div>`;
        }).join('')}
      </div>
      <div class="box"><h2>New campaign</h2><p class="small muted">Say what you want in one sentence. The writer drafts the message; you pick who and when.</p>
        <div class="row" style="flex-wrap:nowrap"><input class="input" data-prompt placeholder="e.g. Bring back everyone who has been away 6 weeks" value="${esc(draft.prompt)}"><button class="btn btn-primary btn-sm" data-write>Write it</button></div>
        <div class="field" style="margin-top:.8rem"><span>Who</span><select class="select" data-who><option value="all" ${draft.who === 'all' ? 'selected' : ''}>Everyone</option>${s.segments.map((g) => `<option value="${g.id}" ${draft.who === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></div>
        <div class="field"><span>When</span>${chips('when', { now: 'Right away', later: 'Schedule' }, draft.when)}${draft.when === 'later' ? `<input class="input" type="datetime-local" data-at value="${esc(draft.at)}" style="margin-top:.4rem">` : ''}</div>
        <div class="field"><span>Then</span>${chips('bonus', { 0: 'No bonus', 1: '+1 stamp', 2: '+2 stamps', 9: 'Double stamps today' }, draft.bonus)}</div>
        <label class="field"><span>Message <span class="muted" data-len>${draft.text.length}/120</span></span><textarea class="textarea" maxlength="160" data-text>${esc(draft.text)}</textarea></label>
        <div class="lockscreen" style="width:100%;min-height:0;padding:12px"><div class="notif"><span class="notif-icon" style="background:${esc(s.color)}">${esc(s.initials || '')}</span><span><b>${esc(s.name)}</b>${esc(fillPlaceholders(draft.text || 'Your message appears here.', { name: 'Asha', reward: s.reward }))}</span><span class="notif-time">now</span></div></div>
        <p class="reach" style="margin:.9rem 0 .2rem">Reaches <b>${reach}</b> customers</p>
        <p class="small muted" style="margin:0 0 .8rem">${control} held out as control · ${capped} already messaged this week</p>
        <button class="btn btn-accent btn-block" data-start ${!draft.text || !reach ? 'disabled' : ''}>Start campaign</button>
        ${upcoming.length ? `<h3 style="font-size:.95rem;margin:1.2rem 0 .5rem">Ideas for the next weeks</h3><div class="chips">${upcoming.map((c) => `<button class="chip" data-idea="${esc(c.prompt)}">${esc(c.title)}</button>`).join('')}</div>` : ''}
      </div>
    </div>
    <div class="box" style="margin-top:14px"><h2>Results</h2><p class="small muted">Return within 14 days: messaged customers vs. the control group.</p>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Campaign</th><th>Sent</th><th>Came back</th><th>Control</th><th>Lift</th></tr></thead><tbody>
      ${Object.entries(lifts).map(([k, L]) => `<tr><td><b>${KIND_NAMES[k] || k}</b></td><td>${L.enough ? '' : ''}${r.messages.filter((m) => m.kind === k && !m.control).length}</td><td>${L.enough ? Math.round(L.rateT * 100) + '%' : '—'}</td><td>${L.enough ? Math.round(L.rateC * 100) + '%' : '—'}</td><td>${L.enough ? `<b style="color:var(--leaf)">+${Math.round(L.points)} pts</b>` : '<span class="muted">not enough data yet</span>'}</td></tr>`).join('')}
      ${(s.campaigns || []).slice().reverse().map((c) => `<tr><td><b>${esc(c.text.slice(0, 48))}${c.text.length > 48 ? '…' : ''}</b><br><span class="small muted">${esc(c.audience)} · ${c.when === 'later' ? 'scheduled ' + esc(c.at.replace('T', ' ')) : 'sent ' + ago(c.created)}</span></td><td>${c.reach}</td><td colspan="3" class="muted">measuring…</td></tr>`).join('')}
      </tbody></table></div></div>`;
  };

  function detail(id, s) {
    const A = s.automations[id];
    const bonus = chips(`bonus:${id}`, { 1: '+1 stamp', 2: '+2 stamps' }, A.bonus || 1);
    if (id === 'winback') return `<div class="field"><span>Incentive</span>${bonus}</div><p class="small muted" style="margin:0">Example: “${esc(writeMessage('come back after weeks away', { shop: s, bonus: A.bonus || 1, name: 'Asha' }).text)}”</p>`;
    if (id === 'birthday') return `<div class="field"><span>Gift</span>${bonus}</div>`;
    if (id === 'friend') return `<div class="field"><span>Bonus for both</span>${bonus}</div><p class="small muted" style="margin:0">Each card gets a personal link like …/r/asha. The bonus lands on the friend's first real stamp.</p>`;
    if (id === 'review') return `<label class="field"><span>Google review link</span><input class="input" data-cfg="review.link" value="${esc(A.link || '')}" placeholder="https://g.page/r/…"></label>`;
    if (id === 'nearby') return `<label class="field"><span>Lock-screen text</span><input class="input" data-cfg="nearby.text" value="${esc(A.text)}"></label><p class="small muted" style="margin:0">Placeholders: {toGo}, {reward}. Shown by Apple and Google Wallet near your locations; turns on with real passes.</p>`;
    if (id === 'double') return A.rules.map((r, i) => `<div class="row"><div class="chips">${DOW.map((d, k) => `<button class="chip" data-dow="${i}:${k}" aria-pressed="${r.dow.includes(k)}">${d}</button>`).join('')}</div><input class="input" type="time" style="width:auto" data-cfg="double.${i}.from" value="${r.from}"> – <input class="input" type="time" style="width:auto" data-cfg="double.${i}.to" value="${r.to}"></div>`).join('');
    if (id === 'weather') return `${A.rules.map((r, i) => `<div class="grid-2"><select class="select" data-cfg="weather.${i}.kind">${['rain', 'sun', 'heat', 'cold', 'snow'].map((k) => `<option ${r.kind === k ? 'selected' : ''}>${k}</option>`).join('')}</select><select class="select" data-cfg="weather.${i}.when"><option ${r.when === 'today' ? 'selected' : ''}>today</option><option ${r.when === 'tomorrow' ? 'selected' : ''}>tomorrow</option></select></div><input class="input" data-cfg="weather.${i}.text" value="${esc(r.text)}">`).join('')}
      <button class="btn btn-ghost btn-sm" data-forecast>Preview the forecast</button><div data-fc class="small"></div>`;
    return '';
  }

  function setCfg(path, value) {
    const s = S.shop();
    const A = JSON.parse(JSON.stringify(s.automations));
    const [id, a, b] = path.split('.');
    if (id === 'double' || id === 'weather') A[id].rules[Number(a)][b] = value; else A[id][a] = value;
    S.updateShop({ automations: A }, true);
  }

  el.addEventListener('click', async (e) => {
    const s = S.shop();
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.open) { open = open === b.dataset.open ? null : b.dataset.open; return draw(); }
    if (b.dataset.dow) {
      const [i, k] = b.dataset.dow.split(':').map(Number);
      const A = JSON.parse(JSON.stringify(s.automations));
      const d = A.double.rules[i].dow;
      A.double.rules[i].dow = d.includes(k) ? d.filter((x) => x !== k) : [...d, k];
      S.updateShop({ automations: A }, true);
      return draw();
    }
    const chip = b.closest('[data-chips]');
    if (chip) {
      const name = chip.dataset.chips;
      if (name.startsWith('bonus:')) setCfg(name.slice(6) + '.bonus', Number(b.dataset.v));
      else if (name === 'when') draft.when = b.dataset.v;
      else if (name === 'bonus') draft.bonus = Number(b.dataset.v);
      return draw();
    }
    if (b.hasAttribute('data-write') || b.dataset.idea) {
      if (b.dataset.idea) draft.prompt = b.dataset.idea;
      else draft.prompt = el.querySelector('[data-prompt]').value;
      const w = writeMessage(draft.prompt, { shop: s, bonus: draft.bonus === 9 ? 0 : draft.bonus, variant: draft.variant++ });
      draft.text = w.text;
      const pick = { winback: 'risk', birthday: 'bday', quiet: 'vip', new: 'vip', friend: 'vip' }[w.intent];
      if (pick && s.segments.some((g) => g.id === pick)) draft.who = pick;
      if (/away|weeks?|days?/i.test(draft.prompt)) {
        const n = Number((draft.prompt.match(/(\d+)\s*(weeks?|days?)/i) || [])[1]);
        if (n) {
          const days = /week/i.test(draft.prompt) ? n * 7 : n;
          const id = 'away' + days;
          if (!s.segments.some((g) => g.id === id)) S.updateShop({ segments: [...s.segments, { id, name: `Away ${days}+ days`, mode: 'all', rules: [{ field: 'daysSince', op: '>=', value: days }] }] }, true);
          draft.who = id;
        }
      }
      return draw();
    }
    if (b.hasAttribute('data-start')) {
      const { cs, now } = customersNow();
      const seg = draft.who === 'all' ? { rules: [] } : s.segments.find((g) => g.id === draft.who);
      const list = cs.filter((c) => evaluateSegment(c, seg, now, s) && marketingAllowed(c.lastMarketingAt, now));
      const reach = list.filter((c) => !inControlGroup(c.id)).length;
      if (draft.when === 'now') S.addMessages(list.map((c) => ({ kind: 'campaign', customerId: c.id, at: now, control: inControlGroup(c.id), returnedAt: null, revenue: 0 })));
      S.updateShop({ campaigns: [...(s.campaigns || []), { text: draft.text, audience: seg.name || 'Everyone', when: draft.when, at: draft.at, bonus: draft.bonus, reach, created: now }] }, true);
      toast(draft.when === 'now' ? (s.demo ? `Campaign sent (simulated) to ${reach} customers` : `Campaign queued for ${reach} customers. Sending needs Wallet passes (server phase).`) : 'Campaign scheduled');
      draft = { prompt: '', who: draft.who, when: 'now', at: '', bonus: 1, text: '', variant: 0 };
      return draw();
    }
    if (b.hasAttribute('data-forecast')) {
      const box = el.querySelector('[data-fc]');
      const loc = s.locations.find((l) => l.lat && l.lng);
      if (!loc) { box.textContent = 'Add coordinates to a location (Locations page) to preview the forecast.'; return; }
      box.textContent = 'Loading forecast…';
      try {
        const res = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${loc.lat.toFixed(3)}&lon=${loc.lng.toFixed(3)}`);
        const j = await res.json();
        const days = {};
        for (const ts of j.properties.timeseries) {
          const d = ts.time.slice(0, 10);
          const x = (days[d] = days[d] || { tmax: -99, tmin: 99, precipMm: 0, cloud: [], date: d });
          const t = ts.data.instant.details.air_temperature;
          x.tmax = Math.max(x.tmax, t); x.tmin = Math.min(x.tmin, t);
          x.cloud.push(ts.data.instant.details.cloud_area_fraction);
          const p = ts.data.next_1_hours || (ts.time.slice(11, 13) % 6 === 0 ? ts.data.next_6_hours : null);
          if (p && p.details) x.precipMm += p.details.precipitation_amount || 0;
        }
        const list = Object.values(days).slice(0, 3).map((d) => ({ ...d, cloud: d.cloud.reduce((a, v) => a + v, 0) / d.cloud.length }));
        box.innerHTML = `<b>${esc(loc.name)}</b>: ` + list.map((d, i) => {
          const fires = s.automations.weather.rules.filter((r) => (r.when === 'today' ? i === 0 : i === 1) && weatherMatches(d, r));
          return `${i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.date.slice(5)} ${Math.round(d.tmax)}°/${Math.round(d.tmin)}° ${d.precipMm.toFixed(1)} mm${fires.length ? ` <span class="badge green">${fires.map((f) => f.kind).join(', ')} rule fires</span>` : ''}`;
        }).join(' · ') + '<br><span class="muted">Weather data: MET Norway (CC BY 4.0)</span>';
      } catch {
        box.textContent = 'The forecast could not be loaded from this browser. The rules still apply once the server phase is running.';
      }
    }
  });
  el.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('[data-toggle^="auto:"]')) {
      const id = t.dataset.toggle.slice(5);
      const A = JSON.parse(JSON.stringify(S.shop().automations));
      A[id].on = t.checked;
      S.updateShop({ automations: A }, true);
      toast(`${AUTOS.find((a) => a.id === id).title} ${t.checked ? 'on' : 'off'}`);
    } else if (t.matches('[data-cfg]')) { setCfg(t.dataset.cfg, t.value); }
    else if (t.matches('[data-who]')) { draft.who = t.value; draw(); }
    else if (t.matches('[data-at]')) { draft.at = t.value; }
  });
  el.addEventListener('input', (e) => {
    if (e.target.matches('[data-text]')) {
      draft.text = e.target.value;
      el.querySelector('[data-len]').textContent = `${draft.text.length}/120`;
      const n = el.querySelector('.lockscreen .notif span:nth-child(2)');
      if (n) n.innerHTML = `<b>${esc(S.shop().name)}</b>${esc(fillPlaceholders(draft.text || 'Your message appears here.', { name: 'Asha', reward: S.shop().reward }))}`;
      el.querySelector('[data-start]').disabled = !draft.text;
    }
    if (e.target.matches('[data-prompt]')) draft.prompt = e.target.value;
  });
  draw();
  return { onData: draw };
}
