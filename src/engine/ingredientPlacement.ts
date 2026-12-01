import type { Ingredient } from '../types/ingredient';
import type { Placement } from '../types/pizza';
import { createRng, gaussian, hashSeed, range, type Rng } from './random';

/**
 * Distribuição natural de peças sobre a área comestível (disco unitário).
 *
 * Usa "best candidate sampling" (Mitchell): para cada peça, sorteia vários
 * candidatos e escolhe o que fica mais longe das peças já existentes —
 * principalmente das do mesmo ingrediente. O resultado lembra uma pizza
 * montada à mão: espalhado, sem grade e sem amontoados.
 */

/** Variações por ingrediente (fotos são reaproveitadas por módulo quando há menos). */
export const SPRITE_VARIANTS = 6;

/** Margem dentro do disco comestível para que nenhuma peça avance sobre a borda. */
export function maxCenterRadius(ing: Ingredient, scale = 1): number {
  const half = (ing.pieceSize * scale) / 2;
  // As peças podem encostar no limite do molho, mas o centro fica longe da borda.
  return Math.max(0.05, 0.97 - half * 0.85);
}

export interface PlacePortionOptions {
  /** Ponto de soltura (arrastar e soltar), em espaço unitário. Sem ele, distribui pela pizza inteira. */
  focus?: { x: number; y: number };
  portion: number;
  seed: number;
  idPrefix: string;
  /** Quantidade de peças (padrão: ingredient.piecesPerPortion). */
  count?: number;
}

function sampleDisk(rng: Rng, radius: number) {
  const a = rng() * Math.PI * 2;
  const r = Math.sqrt(rng()) * radius;
  return { x: Math.cos(a) * r, y: Math.sin(a) * r };
}

function clampToDisk(p: { x: number; y: number }, radius: number, rng: Rng) {
  const d = Math.hypot(p.x, p.y);
  if (d <= radius) return p;
  // Projeta para dentro com um pouco de recuo aleatório, evitando um anel de peças na borda.
  const k = (radius * range(rng, 0.78, 0.98)) / d;
  return { x: p.x * k, y: p.y * k };
}

export function placePortion(ing: Ingredient, existing: Placement[], opts: PlacePortionOptions): Placement[] {
  const rng = createRng(opts.seed);
  const count = opts.count ?? ing.piecesPerPortion;
  const result: Placement[] = [];
  const same = existing.filter((p) => p.ingredientId === ing.id).map((p) => ({ x: p.x, y: p.y }));
  const others = existing.filter((p) => p.ingredientId !== ing.id).map((p) => ({ x: p.x, y: p.y }));
  const desired = ing.pieceSize * ing.spacing;
  const candidates = 24;

  for (let i = 0; i < count; i++) {
    const scale = 1 + range(rng, -ing.sizeJitter, ing.sizeJitter);
    const maxR = maxCenterRadius(ing, scale);
    let best = { x: 0, y: 0 };
    let bestScore = -Infinity;

    for (let c = 0; c < candidates; c++) {
      let cand: { x: number; y: number };
      if (opts.focus) {
        const spread = 0.34;
        cand = clampToDisk(
          { x: opts.focus.x + gaussian(rng) * spread, y: opts.focus.y + gaussian(rng) * spread },
          maxR,
          rng,
        );
      } else {
        cand = sampleDisk(rng, maxR);
      }

      let dSame = Infinity;
      for (const p of same) dSame = Math.min(dSame, Math.hypot(p.x - cand.x, p.y - cand.y));
      for (const p of result) dSame = Math.min(dSame, Math.hypot(p.x - cand.x, p.y - cand.y));
      let dOther = Infinity;
      for (const p of others) dOther = Math.min(dOther, Math.hypot(p.x - cand.x, p.y - cand.y));

      // Satura acima do espaçamento desejado: depois disso não há ganho em afastar mais.
      const sameScore = Math.min(dSame, desired * 1.6) / desired;
      const otherScore = Math.min(dOther, ing.pieceSize) / ing.pieceSize;
      let score = sameScore + otherScore * 0.35;
      if (opts.focus) score -= Math.hypot(cand.x - opts.focus.x, cand.y - opts.focus.y) * 0.9;
      // Leve ruído para não formar padrões repetitivos.
      score += rng() * 0.08;

      if (score > bestScore) {
        bestScore = score;
        best = cand;
      }
    }

    result.push({
      id: `${opts.idPrefix}-${i}`,
      ingredientId: ing.id,
      portion: opts.portion,
      x: round4(best.x),
      y: round4(best.y),
      rotation: round4(ing.freeRotation ? rng() * Math.PI * 2 : range(rng, -0.35, 0.35)),
      scale: round4(scale),
      variant: Math.floor(rng() * SPRITE_VARIANTS),
    });
  }
  return result;
}

const round4 = (n: number) => Math.round(n * 10000) / 10000;

/** Garante que um ponto movido manualmente continue dentro da área comestível. */
export function constrainPlacement(ing: Ingredient, p: Placement, x: number, y: number): Placement {
  const maxR = maxCenterRadius(ing, p.scale);
  const d = Math.hypot(x, y);
  const k = d > maxR ? maxR / d : 1;
  return { ...p, x: round4(x * k), y: round4(y * k) };
}

export const placementSeed = (pizzaSeed: number, counter: number, ingredientId: string) =>
  hashSeed(pizzaSeed, counter, ingredientId);
