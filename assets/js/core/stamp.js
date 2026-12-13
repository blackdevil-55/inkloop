// Stamp artwork: symbols, shapes (round, square, seal), styles (inked, clean).

function starPoints(cx, cy, R, r, n = 5) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const rad = i % 2 ? r : R;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(2)},${(cy + rad * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(' ');
}

// 24 × 24 artwork, painted with currentColor.
export const SYMBOLS = {
  cup: '<path d="M4.5 9h12v4.6a5.4 5.4 0 0 1-5.4 5.4h-1.2a5.4 5.4 0 0 1-5.4-5.4z"/><path d="M16.5 10.2h1.4a2.6 2.6 0 0 1 0 5.2h-1.6" fill="none" stroke-width="1.9"/><path d="M8.3 2.8c-.8 1.2.9 1.9.1 3.4M12 2.8c-.8 1.2.9 1.9.1 3.4" fill="none" stroke-width="1.6" stroke-linecap="round"/><rect x="3" y="20" width="15" height="1.8" rx=".9"/>',
  scissors: '<circle cx="6.4" cy="17.6" r="2.9" fill="none" stroke-width="2"/><circle cx="17.6" cy="17.6" r="2.9" fill="none" stroke-width="2"/><path d="M8.5 15.5 18.5 3.5M15.5 15.5 5.5 3.5" fill="none" stroke-width="2" stroke-linecap="round"/>',
  star: `<polygon points="${starPoints(12, 12.6, 10, 4.3)}"/>`,
  heart: '<path d="M12 20.8s-7.6-4.6-9.1-9.4C1.8 7.8 4.2 4.6 7.6 4.6c1.9 0 3.4 1 4.4 2.6 1-1.6 2.5-2.6 4.4-2.6 3.4 0 5.8 3.2 4.7 6.8-1.5 4.8-9.1 9.4-9.1 9.4z"/>',
  sparkle: '<path d="M10.5 2.5l2 6.6 6.6 2-6.6 2-2 6.6-2-6.6-6.6-2 6.6-2z"/><path d="M18.5 14.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z"/>',
  bolt: '<path d="M13.6 2 4.8 13.6h6.3L10 22l9.2-12.2h-6.4z"/>',
  drop: '<path d="M12 2.6s6.7 7.4 6.7 12a6.7 6.7 0 0 1-13.4 0c0-4.6 6.7-12 6.7-12z"/>',
  paw: '<ellipse cx="12" cy="16.2" rx="5.2" ry="4.3"/><circle cx="5.4" cy="10.6" r="2.3"/><circle cx="9.3" cy="6.4" r="2.4"/><circle cx="14.7" cy="6.4" r="2.4"/><circle cx="18.6" cy="10.6" r="2.3"/>',
  leaf: '<path d="M20.5 3.5C9.5 3.5 3.8 9 3.8 15.8c0 1.4.3 2.7.9 3.9 1.3-5.3 5.3-8.8 10.4-10.4-4.6 2.6-7.6 6.3-8.8 11.2 1.1.4 2.3.7 3.6.7 6.6 0 10.6-6.2 10.6-17.7z"/>',
  crown: '<path d="M2.8 7.8l4.6 4.1L12 4.6l4.6 7.3 4.6-4.1-2.1 11.4H4.9z"/>',
  smile: '<circle cx="12" cy="12" r="9" fill="none" stroke-width="2"/><circle cx="8.7" cy="10" r="1.4"/><circle cx="15.3" cy="10" r="1.4"/><path d="M7.6 14.2c2.3 3 6.5 3 8.8 0" fill="none" stroke-width="2" stroke-linecap="round"/>',
  check: '<path d="M4.3 12.6l5 5L19.8 7" fill="none" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
  gift: '<path d="M3.6 8.6h7.4v4H3.6zM13 8.6h7.4v4H13zM4.8 13.8H11v7.4H4.8zM13 13.8h6.2v7.4H13z"/><path d="M12 8.2c-1.6-3.2-5.4-4.2-5.9-2.1-.5 2 2.6 2.4 5.9 2.1zm0 0c1.6-3.2 5.4-4.2 5.9-2.1.5 2-2.6 2.4-5.9 2.1z" fill="none" stroke-width="1.6"/>',
};

export const SYMBOL_NAMES = ['cup', 'scissors', 'star', 'heart', 'sparkle', 'bolt', 'drop', 'paw', 'leaf', 'crown', 'smile', 'check'];

function sealPath(cx, cy, R, bumps = 18, depth = 1.6) {
  let d = '';
  const steps = bumps * 8;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = R - depth + depth * Math.cos(a * bumps);
    d += `${i ? 'L' : 'M'}${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }
  return d + 'Z';
}

function outline(shape, inset = 0) {
  const s = 48;
  if (shape === 'square') return `<rect x="${3 + inset}" y="${3 + inset}" width="${s - 6 - inset * 2}" height="${s - 6 - inset * 2}" rx="${9 - inset / 2}"/>`;
  if (shape === 'seal') return `<path d="${sealPath(24, 24, 21.5 - inset)}"/>`;
  return `<circle cx="24" cy="24" r="${21 - inset}"/>`;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let uid = 0;
// state: 'filled' | 'empty'; kind: 'normal' | 'reward' | 'halfway'
export function stampSVG(cfg, { state = 'filled', kind = 'normal', seed = 0, onDark = true, index } = {}) {
  const id = `il${++uid}`;
  const ink = cfg.ink || '#B5401D';
  const shape = cfg.shape || 'round';
  const inked = cfg.style !== 'clean';
  const rot = inked ? ((seed * 37) % 17) - 8 : 0;
  const emptyStroke = onDark ? 'rgba(255,255,255,.45)' : 'rgba(27,37,64,.28)';
  const emptyFill = onDark ? 'rgba(255,255,255,.07)' : 'rgba(27,37,64,.04)';

  let content;
  const useSymbol = kind === 'reward' && cfg.lastSlot !== 'same' ? (cfg.lastSlot === 'star' ? 'star' : 'gift') : null;
  if (useSymbol) content = `<g transform="translate(12.5 12.5) scale(.96)">${SYMBOLS[useSymbol]}</g>`;
  else if (cfg.stampShows === 'initials') content = `<text x="24" y="25" text-anchor="middle" dominant-baseline="middle" font-family="Fraunces, Georgia, serif" font-weight="800" font-size="${(cfg.initials || '').length > 2 ? 13 : 16}">${esc(cfg.initials || '')}</text>`;
  else if (cfg.stampShows === 'logo' && cfg.logo) content = `<clipPath id="${id}c">${outline(shape, 7)}</clipPath><image href="${esc(cfg.logo)}" x="6" y="6" width="36" height="36" clip-path="url(#${id}c)" preserveAspectRatio="xMidYMid slice"/>`;
  else content = `<g transform="translate(12 12)">${SYMBOLS[cfg.symbol] || SYMBOLS.star}</g>`;

  if (state === 'empty') {
    const faint = useSymbol ? `<g fill="${emptyStroke}" stroke="${emptyStroke}" stroke-width="0" opacity=".9">${content}</g>`
      : (index != null ? `<text x="24" y="25.5" text-anchor="middle" dominant-baseline="middle" font-size="13" font-weight="700" fill="${emptyStroke}">${index}</text>` : '');
    return `<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="${emptyFill}" stroke="${emptyStroke}" stroke-width="1.6" stroke-dasharray="3 3">${outline(shape)}</g>${faint}</svg>`;
  }

  const filter = inked ? `<filter id="${id}f" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="${0.9 + (seed % 5) * 0.05}" numOctaves="2" seed="${seed}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.2"/><feComponentTransfer><feFuncA type="discrete" tableValues="0 .85 1 1"/></feComponentTransfer></filter>` : '';
  const fx = inked ? `filter="url(#${id}f)"` : '';
  const isImage = cfg.stampShows === 'logo' && cfg.logo && !useSymbol;
  return `<svg viewBox="0 0 48 48" aria-hidden="true"><defs>${filter}</defs><g transform="rotate(${rot} 24 24)" ${fx}>`
    + `<g fill="${onDark ? '#fff' : '#fffaf0'}" opacity="${onDark ? 0.96 : 1}">${outline(shape)}</g>`
    + `<g fill="none" stroke="${ink}" stroke-width="2.4">${outline(shape, 2.6)}</g>`
    + (isImage ? content : `<g fill="${ink}" stroke="${ink}" stroke-width="0" color="${ink}">${content}</g>`)
    + `</g></svg>`;
}

// Columns for a stamp grid by stamp count.
export const gridCols = (n) => ({ 6: 3, 8: 4, 10: 5, 11: 6, 12: 6 }[n] || Math.min(6, Math.ceil(n / 2)));
