// Small UI helpers for the owner app.
export { esc } from '../core/card.js';
import { esc } from '../core/card.js';

export function toast(msg) {
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.h);
  toast.h = setTimeout(() => el.classList.remove('show'), 3000);
}

export function modal(title, body, { wide = false } = {}) {
  closeModal();
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<div class="modal-sheet" style="${wide ? 'max-width:760px' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="modal-head"><h3>${esc(title)}</h3><button class="icon-btn" data-close aria-label="Close">✕</button></div>${body}</div>`;
  m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) closeModal(); });
  document.body.appendChild(m);
  return m;
}
export const closeModal = () => document.querySelectorAll('.modal').forEach((m) => m.remove());

export function drawer(html) {
  closeDrawer();
  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  const d = document.createElement('aside');
  d.className = 'drawer';
  d.innerHTML = html;
  scrim.onclick = closeDrawer;
  d.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeDrawer(); });
  document.body.append(scrim, d);
  return d;
}
export const closeDrawer = () => document.querySelectorAll('.drawer, .scrim').forEach((x) => x.remove());

export function download(name, content, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// Read an image file, shrink it so it fits in browser storage.
export function imageToDataURL(file, max = 480) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.86));
    };
    img.onerror = reject;
    img.src = url;
  });
}

export const chips = (name, options, value) => `<div class="chips" role="group" data-chips="${name}">${Object.entries(options).map(([k, v]) => `<button type="button" class="chip" data-v="${esc(k)}" aria-pressed="${String(k) === String(value)}">${v}</button>`).join('')}</div>`;
export const toggle = (name, on, label = '') => `<label class="toggle" title="${esc(label)}"><input type="checkbox" data-toggle="${name}" ${on ? 'checked' : ''} aria-label="${esc(label || name)}"><span></span></label>`;
export const field = (label, input) => `<label class="field"><span>${label}</span>${input}</label>`;
export const delta = (cur, prev, pct = true) => {
  if (!prev) return '';
  const d = pct ? ((cur - prev) / Math.abs(prev)) * 100 : cur - prev;
  if (!isFinite(d) || Math.abs(d) < 0.5) return '<span class="delta">±0</span>';
  return `<span class="delta ${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${Math.abs(Math.round(d))}${pct ? '%' : ''}</span>`;
};

// Wire chip groups and toggles inside root to a handler(name, value).
export function bindControls(root, onChange) {
  root.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-chips] .chip');
    if (chip) {
      const g = chip.closest('[data-chips]');
      g.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
      onChange(g.dataset.chips, chip.dataset.v);
    }
  });
  root.addEventListener('change', (e) => {
    if (e.target.matches('[data-toggle]')) onChange(e.target.dataset.toggle, e.target.checked);
  });
}

export function svgBars(rows, { h = 220, keys = ['all', 'back'], colors = ['#D9CDB4', '#E2552F'] } = {}) {
  const W = 640;
  const pad = { l: 28, r: 6, t: 10, b: 24 };
  const max = Math.max(1, ...rows.map((r) => r[keys[0]]));
  const step = (W - pad.l - pad.r) / rows.length;
  const bw = step * 0.62;
  const y = (v) => pad.t + (h - pad.t - pad.b) * (1 - v / max);
  let g = '';
  for (let i = 0; i <= 4; i++) {
    const v = Math.round((max / 4) * i);
    g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="#E8DFCC" stroke-width="1"/><text x="${pad.l - 6}" y="${y(v) + 3}" text-anchor="end">${v}</text>`;
  }
  rows.forEach((r, i) => {
    const x = pad.l + i * step + (step - bw) / 2;
    g += `<rect x="${x}" y="${y(r[keys[0]])}" width="${bw}" height="${h - pad.b - y(r[keys[0]])}" rx="4" fill="${colors[0]}"><title>${esc(r.label)}: ${r[keys[0]]} visits</title></rect>`;
    g += `<rect x="${x}" y="${y(r[keys[1]])}" width="${bw}" height="${h - pad.b - y(r[keys[1]])}" rx="4" fill="${colors[1]}"><title>${esc(r.label)}: ${r[keys[1]]} brought back</title></rect>`;
    if (i % 2 === rows.length % 2) g += `<text x="${x + bw / 2}" y="${h - 6}" text-anchor="middle">${esc(r.label)}</text>`;
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${h}" preserveAspectRatio="none" role="img" aria-label="Visits per week">${g}</svg>`;
}
