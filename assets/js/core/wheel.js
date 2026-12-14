// Drawing for the games: the prize wheel and the bottle. Pure SVG strings, no state.
import { esc, readableOn } from './card.js';
import { wheelArcs, percents } from './logic.js';

export const WHEEL_COLORS = ['#E2552F', '#1B2540', '#E9B949', '#2E8B62', '#3C7DD9', '#7A4C9E', '#D9467A', '#B5401D'];

const pt = (r, deg) => {
  const a = (deg * Math.PI) / 180;
  return [+(r * Math.sin(a)).toFixed(2), +(-r * Math.cos(a)).toFixed(2)];
};

// slices: [{ label, weight }]. Slice sizes follow the chances, clockwise from the top.
export function wheelSVG(slices, { colors = WHEEL_COLORS, title = '' } = {}) {
  const R = 100;
  const arcs = wheelArcs(slices.map((s) => s.weight));
  let paths = '';
  let labels = '';
  arcs.forEach(([a0, a1], i) => {
    const sweep = a1 - a0;
    if (sweep <= 0) return;
    const fill = colors[i % colors.length];
    const fg = readableOn(fill);
    if (sweep >= 359.99) {
      paths += `<circle r="${R}" fill="${fill}"/>`;
    } else {
      const [x0, y0] = pt(R, a0);
      const [x1, y1] = pt(R, a1);
      paths += `<path d="M0 0L${x0} ${y0}A${R} ${R} 0 ${sweep > 180 ? 1 : 0} 1 ${x1} ${y1}Z" fill="${fill}"/>`;
    }
    const label = String(slices[i].label || '');
    const across = (2 * Math.PI * 62 * sweep) / 360; // room across the slice at the label
    const fs = Math.max(6.5, Math.min(13, across * 0.62, 70 / (0.58 * Math.max(4, label.length))));
    const mid = a0 + sweep / 2;
    labels += `<g transform="rotate(${mid.toFixed(2)})"><text transform="rotate(-90)" x="92" y="0" text-anchor="end" dominant-baseline="central" font-size="${fs.toFixed(1)}" font-weight="800" fill="${fg}">${esc(label)}</text></g>`;
  });
  const ring = Array.from({ length: 24 }, (_, i) => { const [x, y] = pt(R + 5, i * 15); return `<circle cx="${x}" cy="${y}" r="2.1" fill="#FFF4D6"/>`; }).join('');
  return `<svg class="wheel-svg" viewBox="-112 -112 224 224" role="img" aria-label="${esc(title || 'Prize wheel')}">
    <circle r="110" fill="#1B2540"/>${ring}
    <g font-family="Figtree, system-ui, sans-serif">${paths}${labels}</g>
    <circle r="100" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="1.5"/>
    <circle r="17" fill="#F7F2E8" stroke="#1B2540" stroke-width="3"/><circle r="6" fill="#E2552F"/>
  </svg>`;
}

// The pointer sits above the wheel and does not turn.
export const wheelPointerSVG = '<svg class="wheel-pointer" viewBox="0 0 40 46" aria-hidden="true"><path d="M20 44 L4 8 A18 18 0 0 1 36 8 Z" fill="#E2552F" stroke="#1B2540" stroke-width="3" stroke-linejoin="round"/><circle cx="20" cy="13" r="5" fill="#F7F2E8"/></svg>';

// Odds shown next to the wheel.
export function oddsHTML(slices, colors = WHEEL_COLORS) {
  const pcts = percents(slices.map((s) => s.weight));
  return `<ul class="wheel-odds">${slices.map((s, i) => `<li><i style="background:${colors[i % colors.length]}"></i><span>${esc(s.label)}</span><b>${pcts[i]}%</b></li>`).join('')}</ul>`;
}

// A glass bottle, mouth up, centred on (0, 0) so it turns around its middle.
export const bottleSVG = `<svg class="bottle-svg" viewBox="-30 -100 60 200" aria-hidden="true">
  <defs><linearGradient id="glass" x1="0" x2="1"><stop offset="0" stop-color="#1F6B45"/><stop offset=".45" stop-color="#3FA56F"/><stop offset=".6" stop-color="#2E8B62"/><stop offset="1" stop-color="#15523A"/></linearGradient></defs>
  <path d="M-9 -92 H9 V-88 H7 V-55 C7 -44 24 -36 24 -18 V78 C24 90 18 96 0 96 C-18 96 -24 90 -24 78 V-18 C-24 -36 -7 -44 -7 -55 V-88 H-9 Z" fill="url(#glass)" stroke="#0E3B29" stroke-width="2.4" stroke-linejoin="round"/>
  <rect x="-10" y="-99" width="20" height="10" rx="3" fill="#E2552F" stroke="#7A2A12" stroke-width="2"/>
  <rect x="-17" y="0" width="34" height="42" rx="5" fill="#F7F2E8" opacity=".95"/>
  <path d="M-11 14 H11 M-11 22 H6 M-11 30 H9" stroke="#1B2540" stroke-width="3" stroke-linecap="round"/>
  <path d="M-15 -14 C-15 -28 -6 -34 -3 -40" stroke="rgba(255,255,255,.55)" stroke-width="3.5" fill="none" stroke-linecap="round"/>
</svg>`;
