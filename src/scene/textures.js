import * as THREE from 'three';
import { t } from '../i18n/index.js';

// Текстури, намальовані на canvas: шкали, поділки, дерево, циферблати.
// Шкали малюються з високою роздільністю, щоб поділки не розмивалися зблизька.

let maxAnisotropy = 8;
export function setMaxAnisotropy(v) {
  maxAnisotropy = v;
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function toTexture(c, { srgb = true, repeat } = {}) {
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  return tex;
}

/** Жовта шкала стійки: 1 м, сантиметрові поділки, підписи кожні 10 см. */
export function standScaleTexture(lengthM = 1) {
  const pxPerMm = 4;
  const H = Math.round(lengthM * 1000 * pxPerMm);
  const W = 128;
  const c = canvas(W, H);
  const g = c.getContext('2d');
  g.fillStyle = '#e9c22c';
  g.fillRect(0, 0, W, H);
  // легка потертість
  for (let i = 0; i < 400; i++) {
    g.fillStyle = `rgba(120,90,20,${Math.random() * 0.06})`;
    g.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 6, 2 + Math.random() * 14);
  }
  g.fillStyle = '#141414';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.font = 'bold 30px Arial, sans-serif';
  for (let cm = 0; cm <= lengthM * 100; cm++) {
    const y = H - cm * 10 * pxPerMm;
    let len = 34;
    let th = 5;
    if (cm % 5 === 0) len = 54;
    if (cm % 10 === 0) {
      len = 72;
      th = 7;
    }
    g.fillRect(0, y - th / 2, len, th);
    if (cm % 10 === 0 && cm > 0 && cm < lengthM * 100) {
      g.fillText(String(cm), 78, y);
    }
  }
  return toTexture(c);
}

/**
 * Металева лінійка: довжина lengthM, міліметрові поділки, підписи кожен 1 см.
 * Робочий край — правий (там штрихи), 0 — внизу.
 */
export function rulerTexture(lengthM = 0.5, widthM = 0.03) {
  const pxPerMm = 16;
  const H = Math.round(lengthM * 1000 * pxPerMm);
  const W = Math.round(widthM * 1000 * pxPerMm);
  const c = canvas(W, H);
  const g = c.getContext('2d');
  // шліфована сталь
  const grad = g.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, '#c9cdd1');
  grad.addColorStop(0.5, '#e3e6e9');
  grad.addColorStop(1, '#cfd3d7');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 1500; i++) {
    g.fillStyle = `rgba(255,255,255,${Math.random() * 0.12})`;
    g.fillRect(0, Math.random() * H, W, 1);
  }
  g.fillStyle = '#111';
  g.textAlign = 'right';
  g.textBaseline = 'middle';
  g.font = 'bold 64px Arial, sans-serif';
  const mmTotal = lengthM * 1000;
  for (let mm = 0; mm <= mmTotal; mm++) {
    const y = H - mm * pxPerMm;
    let len = W * 0.2;
    let th = 2.5;
    if (mm % 5 === 0) len = W * 0.32;
    if (mm % 10 === 0) {
      len = W * 0.46;
      th = 3.5;
    }
    g.fillRect(W - len, y - th / 2, len, th);
    if (mm % 10 === 0 && mm > 0 && mm < mmTotal) {
      g.fillText(String(mm / 10), W - W * 0.5, y);
    }
  }
  g.font = 'bold 34px Arial, sans-serif';
  g.save();
  g.translate(W * 0.16, H - 40 * pxPerMm);
  g.rotate(-Math.PI / 2);
  g.textAlign = 'left';
  g.fillText(t('devices.cm'), 0, 0);
  g.restore();
  return toTexture(c);
}

/** Шкала термометра 0–100 °C, ціна поділки 0,5 °C. 20 px на мм, 2 мм на градус. */
export function thermometerScaleTexture() {
  const pxPerK = 40; // 0,5 °C = 20 px = 1 мм
  const H = 100 * pxPerK + 160;
  const W = 150; // 7,5 мм
  const c = canvas(W, H);
  const g = c.getContext('2d');
  g.fillStyle = '#f6f4ec';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#121212';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  const y0 = H - 80; // 0 °C
  for (let i = 0; i <= 200; i++) {
    const T = i / 2;
    const y = y0 - T * pxPerK;
    let len = 22;
    let th = 3;
    if (i % 2 === 0) len = 34;
    if (i % 10 === 0) len = 46;
    if (i % 20 === 0) {
      len = 54;
      th = 4;
    }
    g.fillRect(0, y - th / 2, len, th);
    if (i % 10 === 0) {
      g.font = `bold ${T >= 100 ? 30 : 36}px Arial, sans-serif`;
      g.fillText(String(T), 60, y);
    }
  }
  g.font = 'bold 30px Arial, sans-serif';
  g.fillText('°C', 70, 40);
  const tex = toTexture(c);
  tex.userData = { pxPerK, H, W };
  return tex;
}

/** Циферблат барометра-анероїда: 700–800 мм рт. ст., ціна поділки 1 мм на дузі 270°. */
export const BAROMETER_DIAL = { min: 700, max: 800, startDeg: 225, sweepDeg: 270 };
export function barometerDialTexture() {
  const S = 2048;
  const c = canvas(S, S);
  const g = c.getContext('2d');
  const cx = S / 2;
  const cy = S / 2;
  g.fillStyle = '#fbfaf5';
  g.beginPath();
  g.arc(cx, cy, S / 2, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#222';
  g.lineWidth = 8;
  g.beginPath();
  g.arc(cx, cy, S / 2 - 40, 0, Math.PI * 2);
  g.stroke();
  const { min, max, startDeg, sweepDeg } = BAROMETER_DIAL;
  const R = S / 2 - 80;
  g.fillStyle = '#111';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let mm = min; mm <= max; mm++) {
    // кут за годинниковою стрілкою від верхнього напрямку
    const deg = startDeg + ((mm - min) / (max - min)) * sweepDeg;
    const a = (deg * Math.PI) / 180;
    const sx = Math.sin(a);
    const sy = -Math.cos(a);
    let len = 50;
    let w = 5;
    if (mm % 5 === 0) len = 80;
    if (mm % 10 === 0) {
      len = 120;
      w = 9;
    }
    g.lineWidth = w;
    g.strokeStyle = '#111';
    g.beginPath();
    g.moveTo(cx + sx * R, cy + sy * R);
    g.lineTo(cx + sx * (R - len), cy + sy * (R - len));
    g.stroke();
    if (mm % 10 === 0) {
      g.font = 'bold 92px Arial, sans-serif';
      g.fillText(String(mm), cx + sx * (R - 200), cy + sy * (R - 200));
    }
  }
  g.font = 'bold 84px Arial, sans-serif';
  g.fillText(t('units.mmHg'), cx, cy + 330);
  g.font = '64px Arial, sans-serif';
  g.fillStyle = '#555';
  g.fillText(t('devices.barometer'), cx, cy - 300);
  g.fillStyle = '#7a1f1f';
  g.font = 'bold 60px Arial, sans-serif';
  g.fillText(t('devices.rain'), cx - 420, cy + 720);
  g.fillText(t('devices.clear'), cx + 420, cy + 720);
  return toTexture(c);
}

/** Паркет/ламінат для підлоги. */
export function floorTexture() {
  const W = 1024;
  const H = 1024;
  const c = canvas(W, H);
  const g = c.getContext('2d');
  const planks = 8;
  const pw = W / planks;
  for (let i = 0; i < planks; i++) {
    let y = -Math.random() * 400;
    while (y < H) {
      const len = 300 + Math.random() * 400;
      const base = 150 + Math.random() * 40;
      g.fillStyle = `rgb(${base + 40},${base},${base - 50})`;
      g.fillRect(i * pw, y, pw, len);
      for (let k = 0; k < 40; k++) {
        g.strokeStyle = `rgba(90,60,30,${0.05 + Math.random() * 0.08})`;
        g.lineWidth = 1 + Math.random() * 2;
        const x = i * pw + Math.random() * pw;
        g.beginPath();
        g.moveTo(x, y);
        g.bezierCurveTo(x + 6, y + len * 0.3, x - 6, y + len * 0.6, x + 3, y + len);
        g.stroke();
      }
      g.fillStyle = 'rgba(60,40,20,0.5)';
      g.fillRect(i * pw, y, pw, 3);
      y += len;
    }
    g.fillStyle = 'rgba(60,40,20,0.45)';
    g.fillRect(i * pw, 0, 3, H);
  }
  return toTexture(c, { repeat: [3, 3] });
}

/** Легка нерівномірність фарби для стін. */
export function wallTexture() {
  const c = canvas(512, 512);
  const g = c.getContext('2d');
  g.fillStyle = '#dfe9df';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3000; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '160,175,160'},${Math.random() * 0.05})`;
    g.fillRect(Math.random() * 512, Math.random() * 512, 4, 4);
  }
  return toTexture(c, { repeat: [4, 2] });
}

/** Карта нормалей для брижів на воді (анімується зміщенням). */
export function rippleNormalTexture() {
  const N = 256;
  const c = canvas(N, N);
  const g = c.getContext('2d');
  const img = g.createImageData(N, N);
  const waves = Array.from({ length: 6 }, () => ({
    kx: (Math.floor(Math.random() * 5) + 1) * (Math.random() < 0.5 ? -1 : 1),
    ky: (Math.floor(Math.random() * 5) + 1) * (Math.random() < 0.5 ? -1 : 1),
    p: Math.random() * 6.28,
  }));
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let dx = 0;
      let dy = 0;
      for (const w of waves) {
        const ph = ((w.kx * x + w.ky * y) / N) * Math.PI * 2 + w.p;
        dx += w.kx * Math.cos(ph);
        dy += w.ky * Math.cos(ph);
      }
      const i = (y * N + x) * 4;
      img.data[i] = 128 + dx * 4;
      img.data[i + 1] = 128 + dy * 4;
      img.data[i + 2] = 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return toTexture(c, { srgb: false, repeat: [2, 2] });
}

/** Простий підпис на прозорому тлі (для міток на лінійці). */
export function labelTexture(text, color = '#1a56c4') {
  const c = canvas(128, 64);
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillRect(0, 8, 96, 48);
  g.fillStyle = color;
  g.font = 'bold 40px Arial, sans-serif';
  g.textBaseline = 'middle';
  g.fillText(text, 8, 33);
  return toTexture(c);
}
