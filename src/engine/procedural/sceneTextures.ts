import { createCanvas, get2d } from '../canvas';
import { clamp01, smoothstep, ValueNoise } from '../noise';

/**
 * PLACEHOLDER PROCEDURAL — bancada de aço inox com farinha e papelão kraft.
 * Retornam blob URLs para uso como background CSS (leve e cacheado pelo navegador).
 */

function toBlobUrl(canvas: HTMLCanvasElement, type = 'image/webp', quality = 0.86): Promise<string> {
  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => resolve(blob ? URL.createObjectURL(blob) : canvas.toDataURL('image/png')),
      type,
      quality,
    );
  });
}

export function renderSteelTable(size = 1024): HTMLCanvasElement {
  const canvas = createCanvas(size, size);
  const ctx = get2d(canvas);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const noise = new ValueNoise(2024);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const ny = y / size;
      // Aço escovado: ruído esticado na horizontal.
      const brushed = noise.fbm(nx * 3, ny * 220, 3);
      const mottle = noise.fbm(nx * 3 + 9, ny * 3 - 4, 4);
      let v = 70 + brushed * 26 + (mottle - 0.5) * 34;
      // Iluminação suave vinda do canto superior esquerdo.
      v += (1 - (nx * 0.6 + ny * 0.8)) * 14;
      // Farinha: manchas difusas + grãos.
      const dust = smoothstep(0.52, 0.78, noise.fbm(nx * 5 + 30, ny * 5 + 30, 5));
      const streak = smoothstep(0.6, 0.85, noise.fbm(nx * 2 + ny * 6 + 3, ny * 1.5 - nx * 4, 4));
      const grains = noise.noise(nx * 420, ny * 420);
      const grainAmt = grains > 0.82 ? (grains - 0.82) * 5.5 : 0;
      const flour = clamp01(dust * 0.55 + streak * 0.35 + grainAmt * (0.35 + dust));
      v = v * (1 - flour) + 236 * flour;
      const i = (y * size + x) * 4;
      d[i] = v * 0.97;
      d[i + 1] = v * 0.99;
      d[i + 2] = v * 1.03;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function renderKraft(size = 256): HTMLCanvasElement {
  const canvas = createCanvas(size, size);
  const ctx = get2d(canvas);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const noise = new ValueNoise(808);
  // Ruído periódico simples: amostra em toro para o tile repetir sem emenda.
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const ax = (x / size) * Math.PI * 2;
      const ay = (y / size) * Math.PI * 2;
      const fx = Math.cos(ax) * 3 + Math.cos(ay) * 0.0;
      const fy = Math.sin(ax) * 3;
      const fz = Math.cos(ay) * 3;
      const fw = Math.sin(ay) * 3;
      const n1 = noise.fbm(fx + fz * 0.5, fy + fw * 0.5, 4);
      const fiber = noise.noise((fx + fz) * 14, (fy + fw) * 14);
      const v = 0.93 + (n1 - 0.5) * 0.08 + (fiber > 0.8 ? (fiber - 0.8) * 0.25 : 0) - (fiber < 0.12 ? 0.025 : 0);
      const i = (y * size + x) * 4;
      d[i] = 205 * v;
      d[i + 1] = 160 * v;
      d[i + 2] = 112 * v;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

let tableUrl: Promise<string> | null = null;
let kraftUrl: Promise<string> | null = null;

export const getSteelTableUrl = () => (tableUrl ??= toBlobUrl(renderSteelTable(1024)));
export const getKraftUrl = () => (kraftUrl ??= toBlobUrl(renderKraft(256)));
