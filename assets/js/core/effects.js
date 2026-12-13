// Full-screen reward effects on a canvas, and a short chime.

const PALETTE = ['#E2552F', '#E9B949', '#2E8B62', '#3C7DD9', '#7A4C9E', '#FFFFFF', '#F28DB2'];
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

export const EFFECTS = { stampRain: 'Stamp rain', confetti: 'Confetti', fireworks: 'Fireworks', sparkle: 'Sparkle', burst: 'Burst' };

export function playEffect(kind = 'confetti', { intensity = 'normal', colors = PALETTE, ink = '#E2552F', duration = 3400, target = document.body } = {}) {
  if (reduced()) return Promise.resolve();
  const mult = { subtle: 0.5, normal: 1, maximum: 1.9 }[intensity] || 1;
  const canvas = document.createElement('canvas');
  canvas.className = 'fx-canvas';
  target.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  const W = canvas.clientWidth || innerWidth;
  const H = canvas.clientHeight || innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.scale(dpr, dpr);

  const parts = [];
  const add = (p) => parts.push({ life: 0, rot: rand(0, 6.28), vr: rand(-0.2, 0.2), ...p });
  const burstAt = (x, y, n, speed) => {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const v = rand(speed * 0.3, speed);
      add({ type: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0.06, size: rand(2, 4), color: pick(colors), max: rand(50, 90) });
    }
  };

  if (kind === 'confetti') {
    for (let i = 0; i < 170 * mult; i++) add({ type: 'rect', x: rand(0, W), y: rand(-H * 0.6, -10), vx: rand(-1.5, 1.5), vy: rand(2, 5), g: 0.03, w: rand(6, 11), h: rand(3, 6), color: pick(colors), max: 400, sway: rand(0, 6.28) });
  } else if (kind === 'stampRain') {
    for (let i = 0; i < 46 * mult; i++) add({ type: 'stamp', x: rand(0, W), y: rand(-H * 0.8, -30), vx: rand(-0.6, 0.6), vy: rand(2.2, 4.5), g: 0.02, size: rand(14, 30), color: Math.random() < 0.7 ? ink : pick(colors), max: 400 });
  } else if (kind === 'sparkle') {
    for (let i = 0; i < 90 * mult; i++) add({ type: 'star', x: rand(0, W), y: rand(0, H), vx: 0, vy: rand(-0.3, 0.1), g: 0, size: rand(4, 12), color: pick(['#FFE58A', '#FFFFFF', '#FFD1EC', '#BFE9FF']), max: rand(60, 160), delay: rand(0, 90) });
  } else if (kind === 'burst') {
    for (let i = 0; i < 150 * mult; i++) {
      const a = rand(0, Math.PI * 2);
      const v = rand(4, 13);
      add({ type: Math.random() < 0.5 ? 'rect' : 'spark', x: W / 2, y: H / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0.12, w: rand(5, 10), h: rand(3, 5), size: rand(2, 4), color: pick(colors), max: rand(70, 120), drag: 0.97 });
    }
  }

  let frame = 0;
  let nextFirework = 0;
  const start = performance.now();
  return new Promise((resolve) => {
    const step = (t) => {
      const elapsed = t - start;
      ctx.clearRect(0, 0, W, H);
      if (kind === 'fireworks' && elapsed < duration - 900 && elapsed >= nextFirework) {
        burstAt(rand(W * 0.15, W * 0.85), rand(H * 0.12, H * 0.5), 70 * mult, rand(4, 7));
        nextFirework = elapsed + rand(240, 480) / mult;
      }
      for (const p of parts) {
        if (p.delay && p.delay-- > 0) continue;
        p.life++;
        p.vy += p.g || 0;
        if (p.drag) { p.vx *= p.drag; p.vy *= p.drag; }
        p.x += p.vx + (p.sway !== undefined ? Math.sin(frame / 18 + p.sway) * 0.8 : 0);
        p.y += p.vy;
        p.rot += p.vr;
        const fade = p.type === 'spark' || p.type === 'star' ? Math.max(0, 1 - p.life / p.max) : Math.min(1, (duration - elapsed) / 600);
        if (fade <= 0) continue;
        ctx.globalAlpha = fade;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.color;
        if (p.type === 'rect') {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
        } else if (p.type === 'spark') {
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.283); ctx.fill();
        } else if (p.type === 'stamp') {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.lineWidth = p.size * 0.14; ctx.beginPath(); ctx.arc(0, 0, p.size, 0, 6.283); ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 0, p.size * 0.42, 0, 6.283); ctx.fill(); ctx.restore();
        } else if (p.type === 'star') {
          const s = p.size * (0.6 + 0.4 * Math.sin(p.life / 6));
          ctx.save(); ctx.translate(p.x, p.y); ctx.beginPath();
          for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.25 : s; const a = (i * Math.PI) / 4; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
          ctx.closePath(); ctx.fill(); ctx.restore();
          if (p.life >= p.max) { p.life = 0; p.x = rand(0, W); p.y = rand(0, H); }
        }
      }
      ctx.globalAlpha = 1;
      frame++;
      if (elapsed < duration) requestAnimationFrame(step);
      else { canvas.remove(); resolve(); }
    };
    requestAnimationFrame(step);
  });
}

let audio;
export function chime() {
  try {
    audio = audio || new (globalThis.AudioContext || globalThis.webkitAudioContext)();
    const now = audio.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, now + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.18, now + i * 0.09 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.6);
      o.connect(g).connect(audio.destination);
      o.start(now + i * 0.09);
      o.stop(now + i * 0.09 + 0.65);
    });
  } catch { /* sound is optional */ }
}

export function vibrate(pattern = [30, 40, 60]) {
  try { navigator.vibrate && navigator.vibrate(pattern); } catch { /* optional */ }
}
