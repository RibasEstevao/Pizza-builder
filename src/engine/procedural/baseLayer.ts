import type { SauceId } from '../../types/ingredient';
import type { CrustId, DoughId } from '../../types/pizza';
import { createCanvas, get2d } from '../canvas';
import { clamp01, hexToRgb, mixRgb, smoothstep, ValueNoise, type RGB } from '../noise';

/**
 * PLACEHOLDER PROCEDURAL — massa, borda, molho e queijo.
 * Gera texturas "fotográficas" por ruído, iluminação e manchas de forno.
 * Quando houver fotografias reais (ver src/engine/assets/manifest.ts), o
 * compositor usa as fotos no lugar destas funções.
 */

export interface DoughSpec {
  doughId: DoughId;
  crustId: CrustId;
  baked: boolean;
}

/** Raio comestível (dentro da borda) em relação ao raio externo. */
export function edibleFraction(doughId: DoughId, crustId: CrustId): number {
  let f = doughId === 'fina' ? 0.885 : 0.835;
  if (crustId !== 'tradicional') f -= 0.03;
  return f;
}

/** Raio externo da pizza dentro da textura (deixa folga para irregularidades). */
export const OUTER_FRAC = 0.965;

const DOUGH_PALETTES: Record<DoughId, { raw: string; toast: string; deep: string; char: string }> = {
  tradicional: { raw: '#f1e2c8', toast: '#e2bb86', deep: '#a8703c', char: '#231309' },
  fina: { raw: '#f2e4cc', toast: '#e4bf8a', deep: '#ad7440', char: '#25140a' },
  integral: { raw: '#caa070', toast: '#a97440', deep: '#744420', char: '#24150b' },
};

const FILLING: Record<CrustId, RGB | null> = {
  tradicional: null,
  catupiry: hexToRgb('#f6eedb'),
  cheddar: hexToRgb('#f2a33c'),
};

const LIGHT = { x: -0.6, y: -0.8 };

/** Tabela angular de raios irregulares (contorno orgânico da massa). */
function angularTable(noise: ValueNoise, base: number, amp: number, seedOffset: number, n = 2048) {
  const t = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const v = noise.fbm(Math.cos(a) * 1.7 + seedOffset, Math.sin(a) * 1.7 + seedOffset, 4) - 0.5;
    const hf = noise.noise(Math.cos(a) * 9 + seedOffset, Math.sin(a) * 9 - seedOffset) - 0.5;
    t[i] = base * (1 + v * amp + hf * amp * 0.25);
  }
  return t;
}

export function renderDoughLayer(spec: DoughSpec, size: number): HTMLCanvasElement {
  const canvas = createCanvas(size, size);
  const ctx = get2d(canvas);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const noise = new ValueNoise(spec.doughId === 'integral' ? 77 : 41);
  const c = size / 2;
  const Ro = c * OUTER_FRAC;
  const innerF = edibleFraction(spec.doughId, spec.crustId);
  const outerT = angularTable(noise, Ro, 0.05, 3.3);
  const innerT = angularTable(noise, Ro * innerF, 0.04, 11.7);
  const n = outerT.length;
  const pal = DOUGH_PALETTES[spec.doughId];
  const raw = hexToRgb(pal.raw);
  const toast = hexToRgb(pal.toast);
  const deep = hexToRgb(pal.deep);
  const char = hexToRgb(pal.char);
  const filling = FILLING[spec.crustId];
  const baked = spec.baked;
  const thin = spec.doughId === 'fina';
  const bran = spec.doughId === 'integral';

  for (let y = 0; y < size; y++) {
    const dy = y - c;
    for (let x = 0; x < size; x++) {
      const dx = x - c;
      const r = Math.sqrt(dx * dx + dy * dy);
      if (r > Ro * 1.08) continue;
      const a = Math.atan2(dy, dx);
      const ai = Math.floor(((a + Math.PI) / (Math.PI * 2)) * n) % n;
      const ro = outerT[ai];
      if (r > ro + 1) continue;
      const ri = innerT[ai];
      const alpha = clamp01(ro - r + 0.5);
      const nx = x / size;
      const ny = y / size;
      const grain = noise.fbm(nx * 40, ny * 40, 2);
      let col: RGB;
      let shade = 1;

      if (r > ri - 6) {
        // ---- Borda (cornicione) ----
        const t = clamp01((r - ri) / (ro - ri));
        // Perfil em cúpula (parábola): sobe a partir do molho, arredonda e desce na beira.
        const peak = thin ? 0.5 : 0.42;
        const prof = (u: number) => Math.max(0, 1 - ((u - peak) / (1 - peak)) ** 2);
        const lumps = noise.fbm(nx * 13, ny * 13, 4);
        const bumps = noise.fbm(nx * 34 + 7, ny * 34 - 3, 2);
        const h = prof(t) * (0.72 + 0.5 * lumps) + (bumps - 0.5) * 0.12 * prof(t);
        const slope = Math.max(-3, Math.min(3, (prof(t + 0.02) - prof(t - 0.02)) / 0.04));
        const dirx = dx / (r || 1);
        const diry = dy / (r || 1);
        const facing = dirx * LIGHT.x + diry * LIGHT.y;
        shade = 1 + 0.075 * -slope * facing * (thin ? 0.6 : 1);
        shade *= 0.88 + 0.2 * Math.min(1, h);

        const toastAmt = clamp01((baked ? 0.38 : 0.2) + h * (baked ? 0.45 : 0.36) + (lumps - 0.5) * 0.7);
        col = mixRgb(raw, toast, toastAmt);
        col = mixRgb(col, deep, clamp01((toastAmt - 0.6) * (baked ? 1.7 : 1.2)));

        // Bolhas carbonizadas (estilo napolitano): poucas, grandes e irregulares, com halo dourado.
        const blotch = noise.fbm(nx * 24 + 3, ny * 24 - 7, 4);
        const th = (baked ? 0.63 : 0.665) - h * 0.03;
        const halo = smoothstep(th - 0.08, th, blotch) * clamp01(h * 1.4);
        col = mixRgb(col, deep, halo * 0.6);
        const charAmt = smoothstep(th, th + 0.035, blotch) * clamp01(h * 1.6);
        col = mixRgb(col, char, charAmt * (baked ? 0.92 : 0.85));
        // Pintinhas finas e esparsas.
        const speck = noise.fbm(nx * 110 - 5, ny * 110 + 9, 2);
        col = mixRgb(col, char, smoothstep(0.78, 0.83, speck) * 0.45 * clamp01(h * 2));

        // Alvéolos: pequenos pontos de luz e sombra.
        const bubble = noise.fbm(nx * 60 + 50, ny * 60, 2);
        col = mixRgb(col, [255, 246, 228], smoothstep(0.6, 0.7, bubble) * 0.35 * h);

        // Recheio aparecendo na emenda da borda recheada.
        if (filling) {
          const seamT = Math.abs(t - 0.34);
          const peek = noise.fbm(nx * 16 + 1, ny * 16 + 1, 3);
          const fAmt = smoothstep(0.22, 0.08, seamT) * smoothstep(0.52, 0.6, peek);
          if (fAmt > 0) {
            let fc = mixRgb(filling, [255, 255, 255], 0.1 * (1 - grain));
            // Volume do recheio: mais claro no centro do bolsão.
            fc = mixRgb(fc, [120, 70, 20], 0.18 * (1 - smoothstep(0.6, 0.72, peek)));
            col = mixRgb(col, baked ? mixRgb(fc, deep, 0.12) : fc, fAmt * 0.95);
          }
        }

        // Transição suave da borda para o fundo da massa.
        if (r < ri + 4) {
          const inner = mixRgb(raw, toast, 0.25);
          col = mixRgb(inner, col, smoothstep(ri - 6, ri + 4, r));
        }
      } else {
        // ---- Fundo da massa ----
        col = mixRgb(raw, toast, 0.22 + (grain - 0.5) * 0.3 + (baked ? 0.2 : 0));
        shade = 0.95;
      }

      if (bran) {
        const b = noise.noise(nx * 260 + 11, ny * 260 - 4);
        if (b > 0.83) col = mixRgb(col, [92, 58, 30], (b - 0.83) * 3.2);
      }
      // Pó de farinha na massa crua.
      if (!baked) {
        const flour = noise.noise(nx * 210 - 9, ny * 210 + 31);
        if (flour > 0.86) col = mixRgb(col, [250, 246, 236], (flour - 0.86) * 3);
      }

      const g = 0.94 + grain * 0.12;
      const i = (y * size + x) * 4;
      data[i] = Math.min(255, col[0] * shade * g);
      data[i + 1] = Math.min(255, col[1] * shade * g);
      data[i + 2] = Math.min(255, col[2] * shade * g);
      data[i + 3] = alpha * 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// ---------------------------------------------------------------------------
// Molhos
// ---------------------------------------------------------------------------

const SAUCE_PALETTES: Record<SauceId, { base: string; dark: string; light: string }> = {
  tomate: { base: '#c9361b', dark: '#8f1c0c', light: '#e45b32' },
  picante: { base: '#be3315', dark: '#801807', light: '#dc5a26' },
  pesto: { base: '#4b6522', dark: '#283a10', light: '#7a9436' },
  branco: { base: '#f2ead8', dark: '#d8c9a8', light: '#fffaf0' },
};

/**
 * Cor do molho num ponto. `rr` = distância ao centro / raio do molho.
 * Reutilizado nas miniaturas do painel.
 */
export function sauceSample(
  id: SauceId,
  noise: ValueNoise,
  nx: number,
  ny: number,
  rr: number,
  angle: number,
  baked: boolean,
): RGB {
  const pal = SAUCE_PALETTES[id];
  const base = hexToRgb(pal.base);
  const dark = hexToRgb(pal.dark);
  const light = hexToRgb(pal.light);
  // Pinceladas circulares (molho espalhado com concha): ruído esticado ao longo do arco.
  // A emenda em ±π é fundida para não aparecer uma linha.
  const warp = noise.fbm(nx * 4, ny * 4, 3) * 0.9;
  const polar = (a: number) => noise.fbm(rr * 34 + warp * 3, a * 4.2 + warp, 4);
  const d = 0.7;
  const stroke = angle < -Math.PI + d ? polar(angle) * smoothstep(-Math.PI, -Math.PI + d, angle) + polar(angle + Math.PI * 2) * (1 - smoothstep(-Math.PI, -Math.PI + d, angle)) : polar(angle);
  // Espessura: onde o molho é fino, a massa transparece e a cor clareia.
  const thick = noise.fbm(nx * 9 + 2, ny * 9 - 4, 4) * 0.6 + stroke * 0.4;
  let col = mixRgb(dark, base, smoothstep(0.25, 0.55, stroke));
  col = mixRgb(col, light, smoothstep(0.55, 0.8, stroke) * 0.8);
  const thinAmt = 1 - smoothstep(0.32, 0.5, thick);
  const doughUnder: RGB = id === 'branco' ? [236, 222, 196] : id === 'pesto' ? [190, 170, 110] : [236, 120, 70];
  col = mixRgb(col, doughUnder, thinAmt * 0.45);
  // Pedacinhos de tomate / ervas.
  const chunk = noise.fbm(nx * 70 + 21, ny * 70 - 13, 2);
  if (id === 'tomate' || id === 'picante') col = mixRgb(col, dark, smoothstep(0.66, 0.74, chunk) * 0.45);
  const fleck = noise.fbm(nx * 160 + 21, ny * 160 - 13, 2);
  const fleck2 = noise.fbm(nx * 120 - 40, ny * 120 + 8, 2);
  if (id === 'tomate') col = mixRgb(col, [62, 66, 26], smoothstep(0.72, 0.78, fleck) * 0.85); // orégano
  if (id === 'picante') {
    col = mixRgb(col, [150, 22, 8], smoothstep(0.7, 0.76, fleck) * 0.9); // pimenta
    col = mixRgb(col, [246, 214, 150], smoothstep(0.75, 0.8, fleck2) * 0.8); // sementes
  }
  if (id === 'pesto') {
    col = mixRgb(col, [26, 46, 12], smoothstep(0.62, 0.72, fleck) * 0.8);
    col = mixRgb(col, [205, 190, 95], smoothstep(0.7, 0.78, fleck2) * 0.6); // azeite
  }
  if (id === 'branco') col = mixRgb(col, [120, 110, 96], smoothstep(0.76, 0.8, fleck) * 0.7);
  // Brilho molhado nas cristas das pinceladas.
  if (!baked) col = mixRgb(col, [255, 236, 220], smoothstep(0.78, 0.86, stroke) * (id === 'branco' ? 0.25 : 0.35));
  if (baked) {
    col = id === 'branco' ? mixRgb(col, [214, 168, 98], 0.2 + thick * 0.15) : mixRgb(col, dark, 0.14);
    if (rr > 0.9) col = mixRgb(col, id === 'branco' ? [180, 120, 60] : [110, 26, 12], (rr - 0.9) * 3);
  }
  return col;
}

export function renderSauceLayer(sauceId: SauceId, innerRadius: number, size: number, baked: boolean): HTMLCanvasElement {
  const canvas = createCanvas(size, size);
  const ctx = get2d(canvas);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const noise = new ValueNoise(sauceId.length * 131 + 7);
  const c = size / 2;
  const edge = angularTable(noise, innerRadius * 0.975, 0.05, 23.1);
  const n = edge.length;
  const feather = size * 0.006;

  for (let y = 0; y < size; y++) {
    const dy = y - c;
    for (let x = 0; x < size; x++) {
      const dx = x - c;
      const r = Math.sqrt(dx * dx + dy * dy);
      if (r > innerRadius * 1.04) continue;
      const a = Math.atan2(dy, dx);
      const ai = Math.floor(((a + Math.PI) / (Math.PI * 2)) * n) % n;
      const sr = edge[ai];
      if (r > sr + feather) continue;
      const nx = x / size;
      const ny = y / size;
      const rr = r / sr;
      // Camada mais fina perto da borda: deixa a massa transparecer.
      const thin = noise.fbm(nx * 22, ny * 22, 2);
      let cover = smoothstep(sr + feather, sr - feather * 2, r);
      cover *= 1 - smoothstep(0.82, 1, rr) * smoothstep(0.55, 0.75, thin) * 0.75;
      const col = sauceSample(sauceId, noise, nx, ny, rr, a, baked);
      const i = (y * size + x) * 4;
      data[i] = col[0];
      data[i + 1] = col[1];
      data[i + 2] = col[2];
      data[i + 3] = clamp01(cover) * 255 * (sauceId === 'branco' ? 0.96 : 0.98);
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// ---------------------------------------------------------------------------
// Queijo da casa (camada base)
// ---------------------------------------------------------------------------

/**
 * Queijo da casa. Como na referência, a pizza crua mostra só o molho;
 * a camada de mussarela aparece derretida depois de assar.
 */
export function drawBaseCheese(ctx: CanvasRenderingContext2D, size: number, innerRadius: number, baked: boolean, seed = 9) {
  if (baked) ctx.drawImage(renderMeltedCheese(size, innerRadius, seed), 0, 0);
}

/** Queijo derretido por máscara de ruído: óleo alaranjado nas bordas e pontos gratinados. */
function renderMeltedCheese(size: number, innerRadius: number, seed: number): HTMLCanvasElement {
  const canvas = createCanvas(size, size);
  const ctx = get2d(canvas);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const noise = new ValueNoise(seed * 31 + 5);
  const c = size / 2;
  const cream: RGB = [251, 240, 208];
  const deepCream: RGB = [238, 214, 160];
  const brown: RGB = [196, 126, 52];
  const blister: RGB = [150, 86, 32];
  for (let y = 0; y < size; y++) {
    const dy = y - c;
    for (let x = 0; x < size; x++) {
      const dx = x - c;
      const r = Math.sqrt(dx * dx + dy * dy);
      const rr = r / innerRadius;
      if (rr > 0.99) continue;
      const nx = x / size;
      const ny = y / size;
      const m = noise.fbm(nx * 5.5, ny * 5.5, 4) + (noise.fbm(nx * 18, ny * 18, 2) - 0.5) * 0.1;
      const edge = 1 - smoothstep(0.84, 0.98, rr);
      let col: RGB;
      let alpha: number;
      const cov = smoothstep(0.44, 0.5, m) * edge;
      const halo = smoothstep(0.38, 0.44, m) * (1 - cov) * edge;
      if (cov <= 0 && halo <= 0) continue;
      if (cov > 0.02) {
        const thick = smoothstep(0.5, 0.68, m);
        col = mixRgb(deepCream, cream, thick);
        const b = noise.fbm(nx * 22 + 5, ny * 22 - 9, 3);
        col = mixRgb(col, brown, smoothstep(0.6, 0.74, b) * 0.75);
        const bl = noise.fbm(nx * 46 + 3, ny * 46 - 1, 2);
        col = mixRgb(col, blister, smoothstep(0.68, 0.76, bl) * 0.6);
        col = mixRgb(col, [255, 252, 242], smoothstep(0.62, 0.72, m) * 0.3);
        alpha = Math.max(cov, halo * 0.4);
      } else {
        col = [214, 118, 36];
        alpha = halo * 0.4;
      }
      const i = (y * size + x) * 4;
      d[i] = col[0];
      d[i + 1] = col[1];
      d[i + 2] = col[2];
      d[i + 3] = alpha * 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}
