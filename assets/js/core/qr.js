// QR codes as crisp SVG, using the vendored qrcode-generator (MIT, Kazuhiko Arase).
let loading;

function load() {
  if (globalThis.qrcode) return Promise.resolve(globalThis.qrcode);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = new URL('../../vendor/qrcode-generator.js', import.meta.url).href;
      s.onload = () => resolve(globalThis.qrcode);
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  return loading;
}

export async function qrMatrix(text, ecc = 'M') {
  const make = await load();
  const qr = make(0, ecc);
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  return { n, isDark: (r, c) => qr.isDark(r, c) };
}

// Path of dark modules, merged into horizontal runs.
export function qrPath({ n, isDark }, offset = 0) {
  let d = '';
  for (let r = 0; r < n; r++) {
    let c = 0;
    while (c < n) {
      if (!isDark(r, c)) { c++; continue; }
      let run = 1;
      while (c + run < n && isDark(r, c + run)) run++;
      d += `M${c + offset} ${r + offset}h${run}v1h-${run}z`;
      c += run;
    }
  }
  return d;
}

export async function qrSVG(text, { ecc = 'M', margin = 2, dark = '#111827', light = '#ffffff', label = 'QR code' } = {}) {
  const m = await qrMatrix(text, ecc);
  const size = m.n + margin * 2;
  return `<svg viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="${label}"><rect width="${size}" height="${size}" fill="${light}"/><path d="${qrPath(m, margin)}" fill="${dark}"/></svg>`;
}
