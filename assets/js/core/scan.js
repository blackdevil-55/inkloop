// Camera QR scanning: native BarcodeDetector where available, jsQR (Apache-2.0) otherwise.
let loadingJsQR;

function loadJsQR() {
  if (globalThis.jsQR) return Promise.resolve();
  if (!loadingJsQR) {
    loadingJsQR = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = new URL('../../vendor/jsQR.js', import.meta.url).href;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  return loadingJsQR;
}

// onCode(text) may return false to stop scanning. Returns a stop() function.
export async function startScanner(video, onCode, { onError } = {}) {
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
  } catch (e) {
    onError && onError(e);
    return () => {};
  }
  video.setAttribute('playsinline', '');
  video.muted = true;
  video.srcObject = stream;
  await video.play().catch(() => {});

  let detector = null;
  if ('BarcodeDetector' in globalThis) {
    try {
      const formats = await globalThis.BarcodeDetector.getSupportedFormats();
      if (formats.includes('qr_code')) detector = new globalThis.BarcodeDetector({ formats: ['qr_code'] });
    } catch { detector = null; }
  }
  if (!detector) await loadJsQR();

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let stopped = false;
  const stop = () => {
    stopped = true;
    stream.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  };
  const tick = async () => {
    if (stopped) return;
    if (video.readyState >= 2) {
      try {
        let value = null;
        if (detector) {
          const found = await detector.detect(video);
          value = found[0] && found[0].rawValue;
        } else {
          const w = video.videoWidth;
          const h = video.videoHeight;
          const k = Math.min(1, 720 / Math.max(w, h));
          canvas.width = Math.round(w * k);
          canvas.height = Math.round(h * k);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const r = globalThis.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
          value = r && r.data;
        }
        if (value && onCode(value) === false) { stop(); return; }
      } catch { /* keep scanning */ }
    }
    setTimeout(tick, 160);
  };
  tick();
  return stop;
}
