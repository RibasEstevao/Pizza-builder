import { createRng } from './random';

/**
 * Ruído de valor 2D com interpolação suave e FBM.
 * Rápido o bastante para gerar texturas de 1024² na inicialização.
 */
export class ValueNoise {
  private readonly size = 256;
  private readonly mask = 255;
  private readonly values: Float32Array;
  private readonly perm: Uint16Array;

  constructor(seed: number) {
    const rng = createRng(seed);
    this.values = new Float32Array(this.size);
    for (let i = 0; i < this.size; i++) this.values[i] = rng();
    const p = new Uint16Array(this.size);
    for (let i = 0; i < this.size; i++) p[i] = i;
    for (let i = this.size - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = p[i];
      p[i] = p[j];
      p[j] = t;
    }
    this.perm = new Uint16Array(this.size * 2);
    for (let i = 0; i < this.size * 2; i++) this.perm[i] = p[i & this.mask];
  }

  private lattice(ix: number, iy: number) {
    return this.values[this.perm[(this.perm[ix & this.mask] + iy) & this.mask]];
  }

  /** Valor em [0,1]. */
  noise(x: number, y: number): number {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const tx = x - xi;
    const ty = y - yi;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const a = this.lattice(xi, yi);
    const b = this.lattice(xi + 1, yi);
    const c = this.lattice(xi, yi + 1);
    const d = this.lattice(xi + 1, yi + 1);
    const top = a + (b - a) * sx;
    const bottom = c + (d - c) * sx;
    return top + (bottom - top) * sy;
  }

  /** Fractal Brownian motion, normalizado em [0,1]. */
  fbm(x: number, y: number, octaves = 4, lacunarity = 2, gain = 0.5): number {
    let amp = 0.5;
    let freq = 1;
    let sum = 0;
    let norm = 0;
    for (let o = 0; o < octaves; o++) {
      sum += amp * this.noise(x * freq + o * 17.3, y * freq - o * 9.1);
      norm += amp;
      amp *= gain;
      freq *= lacunarity;
    }
    return sum / norm;
  }
}

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

export type RGB = [number, number, number];

export const hexToRgb = (hex: string): RGB => {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
};

export const mixRgb = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
