// Wallet-style card and signup page, rendered from a shop config.
import { stampSVG, gridCols } from './stamp.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function luminance(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

export const readableOn = (hex) => (luminance(hex) > 0.42 ? '#1B2540' : '#FFFFFF');

function logoHTML(cfg) {
  if (cfg.logo) return `<div class="wcard-logo"><img src="${esc(cfg.logo)}" alt=""></div>`;
  return `<div class="wcard-logo">${esc(cfg.initials || (cfg.name || '?').slice(0, 2).toUpperCase())}</div>`;
}

export function stampGridHTML(cfg, stamps, { pop = -1, onDark = true } = {}) {
  const n = cfg.stamps;
  const cols = gridCols(n);
  let html = `<div class="wcard-grid" style="grid-template-columns:repeat(${cols},1fr)">`;
  for (let i = 1; i <= n; i++) {
    const filled = i <= stamps;
    const kind = i === n ? 'reward' : 'normal';
    const badge = cfg.halfway && cfg.halfway.on && i === cfg.halfway.at ? '<span class="slot-badge" title="Halfway gift">★</span>' : '';
    html += `<div class="wcard-slot stamp ${i === pop ? 'pop' : ''}">${stampSVG(cfg, { state: filled ? 'filled' : 'empty', kind, seed: i * 7 + 3, onDark, index: i })}${badge}</div>`;
  }
  return html + '</div>';
}

// opts: stamps, member, finish ('gold'|'holo'|'metal'|'brand'|'own'|null), ownColor, qr (svg), pop, edition, visits
export function walletCardHTML(cfg, opts = {}) {
  const stamps = Math.min(cfg.stamps, opts.stamps ?? 0);
  const bg = opts.finish === 'own' && opts.ownColor ? opts.ownColor : cfg.color || '#1B2540';
  const fg = readableOn(bg);
  const finishCls = opts.finish && ['gold', 'holo', 'metal'].includes(opts.finish) ? `finish-${opts.finish}` : '';
  const style = finishCls ? '' : `--bg:${bg};--fg:${fg};--fg-dim:${fg === '#FFFFFF' ? 'rgba(255,255,255,.72)' : 'rgba(27,37,64,.66)'};--logo-fg:${bg}`;
  const onDark = finishCls ? false : fg === '#FFFFFF';
  const banner = cfg.banner ? ` has-banner" style="background-image:url('${esc(cfg.banner)}')` : '';
  const toGo = cfg.stamps - stamps;
  const half = cfg.halfway && cfg.halfway.on;
  return `<div class="wcard ${finishCls}" style="${style}">
    <div class="wcard-head">${logoHTML(cfg)}<div class="wcard-name">${esc(cfg.name)}</div>
      <div class="wcard-count"><small>Stamps</small><b>${stamps}/${cfg.stamps}</b></div></div>
    <div class="wcard-strip${banner}">${stampGridHTML(cfg, stamps, { pop: opts.pop ?? -1, onDark: cfg.banner ? true : onDark })}</div>
    <div class="wcard-fields">
      <div><small>Reward</small>${esc(cfg.reward)}</div>
      <div style="text-align:right"><small>${toGo > 0 ? 'To go' : 'Ready'}</small>${toGo > 0 ? toGo : '✓'}</div>
      ${half ? `<div style="grid-column:1/-1"><small>Halfway gift · stamp ${cfg.halfway.at}</small>${esc(cfg.halfway.gift)}</div>` : ''}
    </div>
    ${opts.edition ? `<div class="wcard-edition">✦ ${esc(opts.edition)} ✦</div>` : ''}
    ${opts.qr ? `<div class="wcard-foot"><div class="wcard-qr">${opts.qr}</div></div>` : '<div style="height:.6rem"></div>'}
    ${opts.member ? `<div class="wcard-member">${esc(opts.member)}${opts.visits ? ` · ${opts.visits} visits` : ''}</div>` : ''}
  </div>`;
}

// t: translation function from i18n.js
export function signupHTML(cfg, t, { preview = false } = {}) {
  const cover = cfg.page.cover || cfg.banner;
  const fields = [];
  if (cfg.ask.name) fields.push(`<label class="field"><span>${t('firstName')}</span><input class="input" name="name" autocomplete="given-name" required ${preview ? 'tabindex="-1"' : ''}></label>`);
  if (cfg.ask.birthday) fields.push(`<label class="field"><span>${t('birthday')}</span><input class="input" name="birthday" placeholder="DD/MM" inputmode="numeric" pattern="\\d{1,2}/\\d{1,2}" ${preview ? 'tabindex="-1"' : ''}></label>`);
  if (cfg.ask.contact === 'phone') fields.push(`<label class="field"><span>${t('phone')}</span><input class="input" name="contact" type="tel" autocomplete="tel" ${preview ? 'tabindex="-1"' : ''}></label>`);
  if (cfg.ask.contact === 'email') fields.push(`<label class="field"><span>${t('email')}</span><input class="input" name="contact" type="email" autocomplete="email" ${preview ? 'tabindex="-1"' : ''}></label>`);
  const info = [
    cfg.page.hours && [t('hours'), cfg.page.hours],
    cfg.page.address && [t('address'), cfg.page.address],
    cfg.page.instagram && ['Instagram', cfg.page.instagram],
  ].filter(Boolean);
  const bg = cfg.color || '#1B2540';
  return `<div class="signup">
    <div class="signup-cover" style="${cover ? `background-image:url('${esc(cover)}')` : `background:linear-gradient(135deg, ${bg}, ${cfg.ink || bg})`}"></div>
    <div class="signup-body">
      <div class="signup-logo" style="background:${bg};color:${readableOn(bg)}">${cfg.logo ? `<img src="${esc(cfg.logo)}" alt="">` : esc(cfg.initials || cfg.name.slice(0, 2))}</div>
      <div class="signup-shop">${esc(cfg.name)}</div>
      <h2 class="signup-title">${esc(cfg.page.headline || t('getCard'))}</h2>
      <p class="muted">${esc(cfg.page.text || '')}</p>
      ${cfg.welcome ? `<div class="signup-gift">🎁 ${t('welcomeStamps', { n: cfg.welcome })}</div>` : ''}
      <form class="signup-form" ${preview ? 'onsubmit="return false"' : ''}>
        ${fields.join('')}
        <label class="signup-consent"><input type="checkbox" name="consent" required ${preview ? 'tabindex="-1"' : ''}> <span>${t('consent')}</span></label>
        <button class="btn btn-primary btn-block" type="submit" ${preview ? 'tabindex="-1"' : ''}>${t('joinCta')}</button>
      </form>
      ${info.length ? `<dl class="signup-info">${info.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
      ${cfg.branding !== false ? `<div class="signup-powered">${t('poweredBy', { brand: '<b>Inkloop</b>' })}</div>` : ''}
    </div>
  </div>`;
}
