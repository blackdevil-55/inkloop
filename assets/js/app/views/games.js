// Games: the prize wheel customers spin after a stamp, and the bottle-spin table game.
import * as S from '../store.js';
import { WHEEL_VALID_HOURS, WHEEL_MAX_SLICES, defaultWheel } from '../../config.js';
import { percents, wheelTurn, pickWeighted } from '../../core/logic.js';
import { wheelSVG, wheelPointerSVG, oddsHTML } from '../../core/wheel.js';
import { qrSVG } from '../../core/qr.js';
import { siteBase } from '../../core/codes.js';
import { esc, toast, toggle, field, bindControls } from '../ui.js';
import { demoNote } from './grow.js';

const VALID_LABEL = { 3: '3 hours (this visit)', 24: '1 day', 168: '7 days', 336: '14 days', 720: '30 days' };

export function games(el) {
  let angle = 0;
  const draw = () => {
    const s = S.shop();
    const G = s.programs.games;
    const W = G.wheel;
    const pc = percents(W.slices.map((x) => x.weight));
    const gameLink = `${siteBase()}games/#n=${encodeURIComponent(s.name)}&c=${encodeURIComponent(s.color || '')}`;
    el.innerHTML = `${demoNote(s)}<div class="view-head"><div><h1>Games</h1><p>Two games that make a visit fun: a prize wheel after every stamp, and a bottle spin for the table.</p></div></div>
    <div class="grid-main">
      <div class="box"><div class="row" style="justify-content:space-between"><h2>Spin the wheel</h2>${toggle('wheel', W.on, 'Spin the wheel')}</div>
        <p class="small muted">After each stamp the customer's card offers one spin. The prize comes from the stamp code and the card, so spinning again can't change it, and customers see every chance. Your team scans the prize ticket at the station: it is checked, marked as used, and can't be used twice.</p>
        <div>${W.slices.map((x, i) => `<div class="grid-2" style="grid-template-columns:1fr 78px 52px auto;align-items:center;margin-bottom:.4rem"><input class="input" data-sl="${i}.label" value="${esc(x.label)}" maxlength="24" aria-label="Prize ${i + 1}"><input class="input" type="number" min="0" max="1000" step="1" data-sl="${i}.weight" value="${x.weight}" aria-label="Chance of prize ${i + 1}"><span class="badge">${pc[i]}%</span><button class="icon-btn" type="button" data-delsl="${i}" aria-label="Remove prize ${i + 1}" ${W.slices.length <= 2 ? 'disabled' : ''}>✕</button></div>`).join('')}</div>
        <div class="row">${W.slices.length < WHEEL_MAX_SLICES ? '<button class="btn btn-ghost btn-sm" type="button" data-addsl>+ Prize</button>' : ''}<button class="btn btn-ghost btn-sm" type="button" data-resetsl>Default prizes</button></div>
        <p class="tiny muted">The middle box is the prize's weight; the badge shows its chance. Slice sizes on the wheel match the chances.</p>
        ${field('A won prize can be used for', `<select class="select" data-valid>${WHEEL_VALID_HOURS.map((h) => `<option value="${h}" ${h === W.valid ? 'selected' : ''}>${VALID_LABEL[h]}</option>`).join('')}</select>`)}
        <p class="tiny muted">A paired tablet uses the wheel it was paired with: after changing prizes, pair it again (Stamp station), or reload a station opened from this dashboard.</p>
      </div>
      <div class="box"><h2>Preview</h2>
        <div class="wheel-stage"><div class="wheel-rot" data-rot style="transform:rotate(${angle}deg)">${wheelSVG(W.slices)}</div>${wheelPointerSVG}</div>
        ${oddsHTML(W.slices)}
        <button class="btn btn-accent btn-sm" type="button" data-try style="margin-top:.8rem">🎡 Try a spin</button>
        <div class="row" style="justify-content:space-between;margin-top:1.4rem"><h2 style="margin:0">Bottle spin</h2>${toggle('bottle', G.bottle.on, 'Bottle spin')}</div>
        <p class="small muted">A table game on the customer's phone: add everyone's name, spin the bottle, and it picks who pays the bill or sings a song. Every name has the same chance. When this is on, the card shows a “Table game” button.</p>
        <a class="btn btn-ghost btn-sm" href="${esc(gameLink)}" target="_blank" rel="noopener">Open the game</a>
        <div data-gqr style="max-width:140px;margin-top:.8rem"></div>
        <p class="tiny muted">Print this code on a table tent so every table can play.</p>
      </div>
    </div>`;
    qrSVG(gameLink, { ecc: 'M' }).then((svg) => { const q = el.querySelector('[data-gqr]'); if (q) q.innerHTML = svg; });
  };
  const setG = (fn) => { const P = JSON.parse(JSON.stringify(S.shop().programs)); fn(P.games); S.updateShop({ programs: P }, true); };
  bindControls(el, (name, v) => {
    if (name === 'wheel') setG((G) => { G.wheel.on = v; });
    else if (name === 'bottle') setG((G) => { G.bottle.on = v; });
  });
  el.addEventListener('change', (e) => {
    const t2 = e.target;
    if (t2.dataset.sl) {
      const [i, k] = t2.dataset.sl.split('.');
      setG((G) => {
        const x = G.wheel.slices[Number(i)];
        if (!x) return;
        if (k === 'weight') x.weight = Math.max(0, Math.min(1000, Math.round(Number(t2.value) || 0)));
        else x.label = String(t2.value).replace(/\s+/g, ' ').trim().slice(0, 24) || x.label;
        if (!G.wheel.slices.some((y) => y.weight > 0)) { x.weight = 1; toast('At least one prize needs a chance above 0.'); }
      });
      draw();
    }
    if (t2.matches('[data-valid]')) setG((G) => { G.wheel.valid = Number(t2.value); });
  });
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-addsl]')) { setG((G) => { if (G.wheel.slices.length < WHEEL_MAX_SLICES) G.wheel.slices.push({ label: 'Free drink', weight: 5 }); }); draw(); return; }
    const del = e.target.closest('[data-delsl]');
    if (del) {
      setG((G) => {
        if (G.wheel.slices.length > 2) G.wheel.slices.splice(Number(del.dataset.delsl), 1);
        if (!G.wheel.slices.some((y) => y.weight > 0)) G.wheel.slices[0].weight = 1;
      });
      draw();
      return;
    }
    if (e.target.closest('[data-resetsl]')) { setG((G) => { G.wheel.slices = defaultWheel(S.shop().industry).slices; }); draw(); return; }
    const tryBtn = e.target.closest('[data-try]');
    if (tryBtn) {
      const W = S.shop().programs.games.wheel;
      const ws = W.slices.map((x) => x.weight);
      const r = crypto.getRandomValues(new Uint32Array(2));
      const idx = pickWeighted(r[0] / 2 ** 32, ws);
      if (idx < 0) return;
      angle = angle - (((angle % 360) + 360) % 360) + wheelTurn(ws, idx, r[1] / 2 ** 32);
      const rot = el.querySelector('[data-rot]');
      rot.style.transition = 'transform 4.2s cubic-bezier(.12,.66,.1,1)';
      requestAnimationFrame(() => { rot.style.transform = `rotate(${angle.toFixed(2)}deg)`; });
      tryBtn.disabled = true;
      setTimeout(() => { tryBtn.disabled = false; toast(`The wheel landed on: ${W.slices[idx].label}`); }, 4300);
    }
  });
  draw();
}
