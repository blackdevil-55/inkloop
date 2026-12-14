// Counter poster as SVG in millimetres: A4, A5, A6 or a folded table tent,
// with optional 3 mm bleed and crop marks for print.
import { qrMatrix, qrPath } from './qr.js';
import { scanDistanceCm } from './logic.js';
import { esc, readableOn } from './card.js';

export const FORMATS = { A4: { w: 210, h: 297, name: 'A4' }, A5: { w: 148, h: 210, name: 'A5' }, A6: { w: 105, h: 148, name: 'A6' }, tent: { w: 148, h: 210, name: 'Table tent', tent: true } };
export const TEMPLATES = { clean: 'Clean', stamp: 'Stamp', hero: 'Hero', glow: 'Glow' };
export const FONTS = { modern: "Figtree, 'Helvetica Neue', Arial, sans-serif", elegant: 'Fraunces, Georgia, serif', plain: 'Arial, Helvetica, sans-serif' };

export const POSTER_TEXT = {
  en: { head: 'Collect stamps here', sub: 'Scan with your phone camera. No app, no sign-up hassle.', reward: '{n} stamps: {reward}', scan: 'Scan me' },
  hi: { head: 'यहाँ स्टैम्प जमा करें', sub: 'फ़ोन कैमरे से स्कैन करें। कोई ऐप नहीं चाहिए।', reward: '{n} स्टैम्प: {reward}', scan: 'स्कैन करें' },
  te: { head: 'ఇక్కడ స్టాంపులు సేకరించండి', sub: 'ఫోన్ కెమెరాతో స్కాన్ చేయండి. యాప్ అవసరం లేదు.', reward: '{n} స్టాంపులు: {reward}', scan: 'స్కాన్ చేయండి' },
  es: { head: 'Junta sellos aquí', sub: 'Escanea con la cámara. Sin apps.', reward: '{n} sellos: {reward}', scan: 'Escanéame' },
  fr: { head: 'Collectionnez vos tampons ici', sub: 'Scannez avec l’appareil photo. Sans appli.', reward: '{n} tampons : {reward}', scan: 'Scannez-moi' },
  de: { head: 'Hier Stempel sammeln', sub: 'Mit der Handykamera scannen. Keine App nötig.', reward: '{n} Stempel: {reward}', scan: 'Scan mich' },
  pt: { head: 'Junte carimbos aqui', sub: 'Escaneie com a câmera. Sem aplicativo.', reward: '{n} carimbos: {reward}', scan: 'Escaneie' },
  it: { head: 'Raccogli timbri qui', sub: 'Scansiona con la fotocamera. Nessuna app.', reward: '{n} timbri: {reward}', scan: 'Scansionami' },
};

function wrap(text, maxChars) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > maxChars && line) { lines.push(line); line = w; } else line = (line + ' ' + w).trim();
  }
  if (line) lines.push(line);
  return lines;
}

function textBlock(x, y, text, { size, maxW, font, weight = 700, color, anchor = 'middle', lh = 1.15, italic = false }) {
  const lines = wrap(text, Math.max(6, Math.floor(maxW / (size * 0.52))));
  const tspans = lines.map((l, i) => `<tspan x="${x}" dy="${i ? size * lh : 0}">${esc(l)}</tspan>`).join('');
  return { svg: `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" font-weight="${weight}" ${italic ? 'font-style="italic"' : ''} fill="${color}" text-anchor="${anchor}">${tspans}</text>`, height: lines.length * size * lh };
}

// One panel of w × h mm. Returns svg content and the QR size in mm.
async function panel(shop, o, w, h) {
  const font = FONTS[o.font] || FONTS.modern;
  const T = POSTER_TEXT[o.lang] || POSTER_TEXT.en;
  const T2 = o.lang2 && o.lang2 !== o.lang ? POSTER_TEXT[o.lang2] : null;
  const bg = o.bg || '#F7F2E8';
  const accent = o.accent || shop.color || '#1B2540';
  const fg = o.template === 'glow' ? '#FFFFFF' : readableOn(bg);
  const landscape = w > h;
  let s = '';

  // Backgrounds
  if (o.template === 'glow') {
    s += `<defs><radialGradient id="pg" cx="50%" cy="38%" r="70%"><stop offset="0" stop-color="${accent}" stop-opacity=".95"/><stop offset="1" stop-color="#0E1222"/></radialGradient></defs><rect x="-10" y="-10" width="${w + 20}" height="${h + 20}" fill="url(#pg)"/>`;
  } else {
    s += `<rect x="-10" y="-10" width="${w + 20}" height="${h + 20}" fill="${bg}"/>`;
  }
  const heroH = o.template === 'hero' ? (landscape ? h : h * 0.36) : 0;
  if (o.template === 'hero') {
    const hw = landscape ? w * 0.4 : w;
    s += o.hero
      ? `<clipPath id="ph"><rect x="-10" y="-10" width="${hw + 10}" height="${heroH + 10}"/></clipPath><image href="${esc(o.hero)}" x="-10" y="-10" width="${hw + 10}" height="${heroH + 10}" preserveAspectRatio="xMidYMid slice" clip-path="url(#ph)"/>`
      : `<rect x="-10" y="-10" width="${hw + 10}" height="${heroH + 10}" fill="${accent}"/>`;
  }
  if (o.template === 'clean') s += `<rect x="-10" y="-10" width="${w + 20}" height="${h * 0.075 + 10}" fill="${accent}"/>`;

  // QR: anchored to the bottom (portrait) or the right (landscape)
  const m = await qrMatrix(o.link, 'M');
  const unit = Math.min(w, h) / 105; // scale type with the sheet
  const lu = Math.max(1, unit * 0.85);
  const labelH = 9 * lu;
  const bottomPad = 9 * unit + 4;
  let qrMm = landscape ? Math.min(h * 0.62, w * 0.34) : Math.min(w * 0.5, h * 0.33);
  const place = () => {
    const pad = qrMm * 0.09;
    return { pad, qx: landscape ? w * 0.72 - qrMm / 2 : w / 2 - qrMm / 2, qy: landscape ? h / 2 - qrMm / 2 - 3 : h - bottomPad - labelH - pad - qrMm };
  };

  // Text column, measured first so it never runs into the QR
  const cx = landscape ? w * 0.06 : w / 2;
  const anchor = landscape ? 'start' : 'middle';
  const maxW = landscape ? w * 0.42 : w * 0.84;
  const tc = o.template === 'hero' && landscape ? '#fff' : fg;
  const reward = (T.reward || '').replace('{n}', shop.stamps).replace('{reward}', shop.reward);
  const layoutText = (k) => {
    let t = '';
    let y = landscape ? h * 0.18 : (o.template === 'hero' ? heroH + h * 0.05 : h * (o.template === 'clean' ? 0.13 : 0.08));
    const logoR = 7 * unit * k;
    if (!(o.template === 'hero' && !landscape)) {
      const lx = landscape ? cx + logoR : cx;
      y += logoR;
      t += o.logo
        ? `<clipPath id="pl"><circle cx="${lx}" cy="${y}" r="${logoR}"/></clipPath><image href="${esc(o.logo)}" x="${lx - logoR}" y="${y - logoR}" width="${logoR * 2}" height="${logoR * 2}" clip-path="url(#pl)" preserveAspectRatio="xMidYMid slice"/>`
        : `<circle cx="${lx}" cy="${y}" r="${logoR}" fill="${accent}"/><text x="${lx}" y="${y + logoR * 0.36}" font-family="${font}" font-size="${logoR * 0.9}" font-weight="800" fill="${readableOn(accent)}" text-anchor="middle">${esc(shop.initials || '')}</text>`;
      y += logoR + 6 * unit * k;
    }
    const name = textBlock(cx, y, shop.name, { size: 5 * unit * k, maxW, font, color: tc, anchor, weight: 700 });
    t += name.svg.replace('<text', '<text opacity=".8"');
    y += name.height + 2 * unit * k;
    const hs = 10 * unit * k;
    const head = textBlock(cx, y + hs * 0.8, o.headline || T.head, { size: hs, maxW, font, color: tc, anchor, weight: 800, lh: 1.05 });
    t += head.svg;
    y += head.height + 3 * unit * k;
    if (T2) {
      const s2 = 5.5 * unit * k;
      const h2 = textBlock(cx, y + s2 * 0.8, T2.head, { size: s2, maxW, font, color: tc, anchor, weight: 700, italic: true });
      t += h2.svg; y += h2.height + 1.5 * unit * k;
    }
    const ss = 4 * unit * k;
    const sub = textBlock(cx, y + ss * 0.9, o.sub || T.sub, { size: ss, maxW, font, color: tc, anchor, weight: 500 });
    t += sub.svg.replace('<text', '<text opacity=".85"');
    y += sub.height + 2.5 * unit * k;
    const rs = 4.6 * unit * k;
    const rw = textBlock(cx, y + rs * 0.9, reward, { size: rs, maxW, font, color: o.template === 'glow' ? '#FFE07A' : accent, anchor, weight: 800 });
    t += rw.svg;
    y += rw.height;
    return { svg: t, bottom: y };
  };
  let text = null;
  let pos = place();
  for (const k of [1, 0.9, 0.8, 0.72, 0.64]) {
    text = layoutText(k);
    if (landscape || text.bottom <= pos.qy - pos.pad - 3 * unit) break;
    if (k === 0.8) { qrMm = Math.min(w * 0.44, h * 0.29); pos = place(); }
  }
  const { pad, qx, qy } = pos;
  const scale = qrMm / (m.n + 2);
  if (o.template === 'stamp') s += `<circle cx="${qx + qrMm / 2}" cy="${qy + qrMm / 2}" r="${qrMm * 0.98}" fill="none" stroke="${accent}" stroke-opacity=".12" stroke-width="${qrMm * 0.12}"/>`;
  s += `<rect x="${qx - pad}" y="${qy - pad}" width="${qrMm + pad * 2}" height="${qrMm + pad * 2}" rx="${pad * 1.4}" fill="#fff"/>`;
  s += `<g transform="translate(${qx} ${qy}) scale(${scale})"><path d="${qrPath(m, 1)}" fill="#000"/></g>`;
  const scanLabel = T.scan + (T2 ? ` · ${T2.scan}` : '');
  const lw = Math.max(36, scanLabel.length * 3.4) * lu;
  s += `<rect x="${qx + qrMm / 2 - lw / 2}" y="${qy + qrMm + pad - lu}" width="${lw}" height="${8 * lu}" rx="${4 * lu}" fill="${accent}"/>`;
  s += `<text x="${qx + qrMm / 2}" y="${qy + qrMm + pad + 4.6 * lu}" font-family="${font}" font-size="${4 * lu}" font-weight="800" fill="${readableOn(accent)}" text-anchor="middle">${esc(scanLabel)}</text>`;
  s += text.svg;
  if (shop.branding !== false) s += `<text x="${w / 2}" y="${h - 4}" font-family="${font}" font-size="2.6" fill="${tc}" opacity=".55" text-anchor="middle">powered by digtialcards.online</text>`;
  return { svg: s, qrMm };
}

// opts: format, template, bg, accent, font, lang, lang2, headline, sub, hero, logo, link, print
export async function posterSVG(shop, o) {
  const F = FORMATS[o.format] || FORMATS.A5;
  const bleed = o.print ? 3 : 0;
  const slug = o.print ? 9 : 0;
  const W = F.w + 2 * (bleed + slug);
  const H = F.h + 2 * (bleed + slug);
  let body = '';
  let qrMm;
  if (F.tent) {
    const half = F.h / 2;
    const top = await panel(shop, o, F.w, half);
    const bottom = await panel(shop, o, F.w, half);
    qrMm = bottom.qrMm;
    body += `<g transform="translate(${F.w} ${half}) rotate(180)"><svg width="${F.w}" height="${half}" viewBox="0 0 ${F.w} ${half}" overflow="hidden">${top.svg}</svg></g>`;
    body += `<g transform="translate(0 ${half})"><svg width="${F.w}" height="${half}" viewBox="0 0 ${F.w} ${half}" overflow="hidden">${bottom.svg}</svg></g>`;
    body += `<line x1="0" y1="${half}" x2="${F.w}" y2="${half}" stroke="#999" stroke-width=".2" stroke-dasharray="1.5 1.5"/>`;
  } else {
    const p = await panel(shop, o, F.w, F.h);
    qrMm = p.qrMm;
    body = p.svg;
  }
  const off = bleed + slug;
  const bleedClip = `<clipPath id="pb"><rect x="${-bleed}" y="${-bleed}" width="${F.w + 2 * bleed}" height="${F.h + 2 * bleed}"/></clipPath>`;
  let marks = '';
  if (o.print) {
    const L = 6;
    const corners = [[0, 0], [F.w, 0], [0, F.h], [F.w, F.h]];
    for (const [x, y] of corners) {
      const dx = x === 0 ? -1 : 1;
      const dy = y === 0 ? -1 : 1;
      marks += `<line x1="${x + dx * (bleed + 1)}" y1="${y}" x2="${x + dx * (bleed + 1 + L)}" y2="${y}" stroke="#000" stroke-width=".25"/>`;
      marks += `<line x1="${x}" y1="${y + dy * (bleed + 1)}" x2="${x}" y2="${y + dy * (bleed + 1 + L)}" stroke="#000" stroke-width=".25"/>`;
    }
    marks += `<text x="0" y="${F.h + bleed + 7}" font-family="Arial" font-size="2.4" fill="#000">${esc(shop.name)} · ${F.name} · 3 mm bleed · QR ${(qrMm / 10).toFixed(1)} cm</text>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}"><defs>${bleedClip}</defs><rect width="${W}" height="${H}" fill="#fff"/><g transform="translate(${off} ${off})"><g clip-path="url(#pb)">${body}</g>${marks}</g></svg>`;
  return { svg, qrMm, distanceCm: scanDistanceCm(qrMm), width: W, height: H };
}
