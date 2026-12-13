// Counter poster editor with print export (3 mm bleed, crop marks).
import * as S from '../store.js';
import { posterSVG, FORMATS, TEMPLATES, POSTER_TEXT } from '../../core/poster.js';
import { joinLink, siteBase } from '../../core/codes.js';
import { LANGS } from '../../core/i18n.js';
import { esc, toast, chips, field, bindControls, imageToDataURL, download } from '../ui.js';
import { demoNote } from './grow.js';

const opts = { format: 'A5', template: 'stamp', bg: '#F7F2E8', accent: '', font: 'modern', lang: 'en', lang2: '', headline: '', sub: '', hero: '' };

export function poster(el) {
  const draw = () => {
    const s = S.shop();
    opts.accent = opts.accent || s.color;
    el.innerHTML = `${demoNote(s)}<div class="view-head"><div><h1>Counter poster</h1><p>The way in: scanning opens your signup page. It never gives stamps, so it can hang anywhere.</p></div>
      <div class="row"><button class="btn btn-ghost btn-sm" data-svg>Download SVG</button><button class="btn btn-primary btn-sm" data-print>Export print-ready PDF</button></div></div>
    <div class="split"><div class="controls">
      <h3>Template</h3>${chips('template', TEMPLATES, opts.template)}
      <h3>Format</h3>${chips('format', Object.fromEntries(Object.entries(FORMATS).map(([k, v]) => [k, v.name])), opts.format)}
      <h3>Colours</h3><div class="row"><label class="row small">Background <input type="color" class="swatch" data-o="bg" value="${esc(opts.bg)}"></label><label class="row small">Accent <input type="color" class="swatch" data-o="accent" value="${esc(opts.accent)}"></label></div>
      <h3>Typeface</h3>${chips('font', { modern: 'Modern', elegant: 'Elegant', plain: 'Plain' }, opts.font)}
      <h3>Language</h3><div class="grid-2"><select class="select" data-o="lang">${Object.keys(POSTER_TEXT).map((k) => `<option value="${k}" ${opts.lang === k ? 'selected' : ''}>${LANGS[k]}</option>`).join('')}</select>
        <select class="select" data-o="lang2"><option value="">No second language</option>${Object.keys(POSTER_TEXT).map((k) => `<option value="${k}" ${opts.lang2 === k ? 'selected' : ''}>+ ${LANGS[k]}</option>`).join('')}</select></div>
      <h3>Text</h3>${field('Headline', `<input class="input" data-o="headline" value="${esc(opts.headline)}" placeholder="${esc((POSTER_TEXT[opts.lang] || POSTER_TEXT.en).head)}">`)}
      ${field('Line under it', `<input class="input" data-o="sub" value="${esc(opts.sub)}" placeholder="${esc((POSTER_TEXT[opts.lang] || POSTER_TEXT.en).sub)}">`)}
      <div class="field"><span>Hero image (Hero template)</span><div class="row"><label class="btn btn-ghost btn-sm">Upload<input type="file" accept="image/*" data-hero hidden></label>${opts.hero ? '<button class="btn btn-ghost btn-sm" data-nohero>Remove</button>' : ''}</div></div>
      <p class="small" data-check></p>
    </div>
    <div class="preview-stage"><div class="poster-preview" data-pv style="width:min(100%, 520px)"></div></div></div>`;
    render();
  };
  async function build(print) {
    const s = S.shop();
    return posterSVG(s, { ...opts, link: joinLink(siteBase(), s), logo: s.logo, print });
  }
  async function render() {
    const p = await build(false);
    const box = el.querySelector('[data-pv]');
    if (!box) return;
    box.innerHTML = p.svg;
    const ok = p.qrMm >= 30;
    el.querySelector('[data-check]').innerHTML = `${ok ? '✓' : '⚠'} QR ${(p.qrMm / 10).toFixed(1)} cm · scans from about ${p.distanceCm} cm${ok ? '' : '. Choose a bigger format for counters people stand back from.'} · black on white`;
  }
  bindControls(el, (name, v) => { opts[name] = v; render(); });
  el.addEventListener('input', (e) => { const k = e.target.dataset.o; if (k && e.target.tagName === 'INPUT') { opts[k] = e.target.value; render(); } });
  el.addEventListener('change', async (e) => {
    const k = e.target.dataset.o;
    if (k && e.target.tagName === 'SELECT') { opts[k] = e.target.value; draw(); }
    if (e.target.matches('[data-hero]') && e.target.files[0]) { opts.hero = await imageToDataURL(e.target.files[0], 1400); opts.template = 'hero'; draw(); }
  });
  el.addEventListener('click', async (e) => {
    if (e.target.closest('[data-nohero]')) { opts.hero = ''; draw(); }
    if (e.target.closest('[data-svg]')) { const p = await build(true); download(`${S.shop().name.replace(/\W+/g, '-').toLowerCase()}-poster-${opts.format}.svg`, p.svg, 'image/svg+xml'); }
    if (e.target.closest('[data-print]')) {
      const p = await build(true);
      const w = window.open('', '_blank');
      if (!w) { toast('Allow pop-ups to export the poster'); return; }
      w.document.write(`<!doctype html><html><head><title>${esc(S.shop().name)} poster</title><style>@page{size:${p.width}mm ${p.height}mm;margin:0}html,body{margin:0}svg{display:block;width:${p.width}mm;height:${p.height}mm}</style><link rel="stylesheet" href="${siteBase()}assets/css/base.css"></head><body>${p.svg}<script>setTimeout(()=>print(),600)<\/script></body></html>`);
      w.document.close();
      toast('Choose “Save as PDF” in the print window');
    }
  });
  draw();
}
