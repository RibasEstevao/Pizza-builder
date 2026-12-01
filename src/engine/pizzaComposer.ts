import { ingredientById, LAYER_ORDER } from '../data/ingredients';
import { sizeById } from '../data/sizes';
import type { IngredientId, SauceId } from '../types/ingredient';
import type { CrustId, DoughId, PizzaConfig, Placement } from '../types/pizza';
import { getAsset, hasExactAsset } from './assets/assetRegistry';
import { spec as assetSpec, type AssetKey, type AssetSpec } from './assets/manifest';
import { createCanvas, get2d } from './canvas';
import { SPRITE_VARIANTS } from './ingredientPlacement';
import { ValueNoise } from './noise';
import {
  drawBaseCheese,
  edibleFraction,
  OUTER_FRAC,
  renderDoughLayer,
  renderSauceLayer,
  sauceSample,
} from './procedural/baseLayer';
import { renderToppingSprite, SPRITE_PAD } from './procedural/toppingSprites';

/**
 * COMPOSITOR
 * Converte a configuração da pizza numa cena de camadas e mantém caches:
 *   1. massa  2. borda  3. molho  4. queijo  →  "camada base" (cacheada por combinação)
 *   5. ingredientes (sprites cacheados por ingrediente/variação/estado)
 *   6. sombras e acabamento (feitos pelo renderer)
 * Cada camada consulta primeiro o catálogo de fotos; sem foto, usa o placeholder procedural.
 */

export const BASE_TEXTURE_SIZE = 1024;
/** Raio comestível de referência (px) usado para gerar sprites com nitidez em telas retina. */
const SPRITE_REF_RADIUS = 620;

export interface BaseSpec {
  doughId: DoughId;
  crustId: CrustId;
  sauceId: SauceId | null;
  baked: boolean;
}

export interface PizzaScene {
  base: BaseSpec;
  /** Raio externo da pizza em relação à metade do fundo da caixa. */
  radius: number;
  /** Raio comestível em relação ao raio externo da pizza. */
  edible: number;
  placements: Placement[];
}

const baseCache = new Map<string, HTMLCanvasElement>();
const spriteCache = new Map<string, HTMLCanvasElement>();

const baseKey = (s: BaseSpec) => `${s.doughId}|${s.crustId}|${s.sauceId ?? '-'}|${s.baked ? 1 : 0}`;

function warmTint(ctx: CanvasRenderingContext2D, size: number, alpha: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = `rgba(150,80,20,${alpha})`;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();
}

/** Raio comestível: o medido na foto da massa (quando há foto) ou o do placeholder. */
export function edibleFor(doughId: DoughId, crustId: CrustId): number {
  const sp = assetSpec(`dough:${doughId}` as AssetKey);
  if (sp?.provided && sp.edible) return sp.edible - (crustId !== 'tradicional' ? 0.015 : 0);
  return edibleFraction(doughId, crustId);
}

function tintDough(ctx: CanvasRenderingContext2D, size: number, tint: AssetSpec['tint'], img: HTMLImageElement, diameter: number) {
  if (!tint || tint === 'none') return;
  ctx.save();
  if (tint === 'integral') {
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = 'rgb(200,156,116)';
  } else {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255,248,234,0.14)';
  }
  ctx.fillRect(0, 0, size, size);
  // Recorta pelo contorno da própria foto (multiply pinta também a área transparente).
  ctx.globalCompositeOperation = 'destination-in';
  drawPhotoCircle(ctx, img, size, diameter);
  ctx.restore();
}

function drawPhotoCircle(ctx: CanvasRenderingContext2D, img: HTMLImageElement, size: number, diameter: number) {
  const o = (size - diameter) / 2;
  ctx.drawImage(img, o, o, diameter, diameter);
}

export function getBaseLayer(spec: BaseSpec): HTMLCanvasElement {
  const key = baseKey(spec);
  const hit = baseCache.get(key);
  if (hit) return hit;

  const size = BASE_TEXTURE_SIZE;
  const canvas = createCanvas(size, size);
  const ctx = get2d(canvas);
  const outerD = size * OUTER_FRAC;
  const innerR = (outerD / 2) * edibleFor(spec.doughId, spec.crustId);
  let complete = true;

  // 1–2. Massa + borda
  const doughKey = `dough:${spec.doughId}` as AssetKey;
  const doughPhoto = getAsset(doughKey);
  if (assetSpec(doughKey)?.provided && !hasExactAsset(doughKey)) complete = false;
  if (doughPhoto) {
    drawPhotoCircle(ctx, doughPhoto, size, outerD);
    tintDough(ctx, size, assetSpec(doughKey)?.tint, doughPhoto, outerD);
    const crustPhoto = getAsset(`crust:${spec.crustId}` as AssetKey);
    // Borda recheada vista de cima é igual à comum; só muda com foto própria (crust:<id>).
    if (crustPhoto) drawPhotoCircle(ctx, crustPhoto, size, outerD);
    // A foto já é de massa assada: no forno só aquece um pouco o tom.
    if (spec.baked) warmTint(ctx, size, 0.05);
  } else {
    ctx.drawImage(renderDoughLayer(spec, size), 0, 0);
  }

  // 3. Molho
  if (spec.sauceId) {
    const saucePhoto = getAsset(`sauce:${spec.sauceId}` as AssetKey);
    if (saucePhoto) {
      const layer = createCanvas(size, size);
      const lctx = get2d(layer);
      drawPhotoCircle(lctx, saucePhoto, size, innerR * 2 * 0.98);
      if (spec.baked) warmTint(lctx, size, 0.1);
      ctx.drawImage(layer, 0, 0);
    } else {
      ctx.drawImage(renderSauceLayer(spec.sauceId, innerR, size, spec.baked), 0, 0);
    }
  }

  // 4. Queijo da casa
  const cheesePhoto = getAsset('cheese:base');
  if (cheesePhoto) drawPhotoCircle(ctx, cheesePhoto, size, innerR * 2 * 0.95);
  else drawBaseCheese(ctx, size, innerR, spec.baked);

  // Enquanto a foto não carregou, não guarda o substituto em cache.
  if (complete) baseCache.set(key, canvas);
  return canvas;
}

export function hasBaseLayer(spec: BaseSpec) {
  return baseCache.has(baseKey(spec));
}

/** Como cada tipo de ingrediente muda no forno (aplicado sobre a fotografia). */
const BAKE_STYLE: Record<IngredientId, 'melt' | 'meat' | 'leaf' | 'veg' | 'none'> = {
  mussarela: 'melt',
  parmesao: 'melt',
  pepperoni: 'meat',
  calabresa: 'meat',
  bacon: 'meat',
  manjericao: 'leaf',
  rucula: 'none', // rúcula vai depois do forno
  cebola: 'veg',
  tomate: 'veg',
  cogumelos: 'veg',
  azeitona: 'none',
  milho: 'veg',
};

function bakePhoto(ctx: CanvasRenderingContext2D, size: number, id: IngredientId, variant: number) {
  const style = BAKE_STYLE[id];
  if (style === 'none') return;
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  if (style === 'melt') {
    // Pontos gratinados dourados.
    let seed = variant * 9301 + 49297;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 7; i++) {
      const x = size * (0.3 + rnd() * 0.4);
      const y = size * (0.3 + rnd() * 0.4);
      const r = size * (0.06 + rnd() * 0.1);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(190,118,40,0.55)');
      g.addColorStop(1, 'rgba(200,130,50,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.fillStyle = 'rgba(240,200,120,0.12)';
    ctx.fillRect(0, 0, size, size);
  } else if (style === 'meat') {
    // Bordas tostadas + leve brilho de gordura.
    const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.18, size / 2, size / 2, size * 0.42);
    g.addColorStop(0, 'rgba(60,10,0,0.05)');
    g.addColorStop(1, 'rgba(50,8,0,0.45)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  } else if (style === 'leaf') {
    ctx.fillStyle = 'rgba(20,40,5,0.35)';
    ctx.fillRect(0, 0, size, size);
  } else {
    ctx.fillStyle = 'rgba(150,80,20,0.14)';
    ctx.fillRect(0, 0, size, size);
  }
  ctx.restore();
}

/** Sprite de uma peça (com sombra), no tamanho de referência. Usa a fotografia quando disponível. */
export function getToppingSprite(id: IngredientId, variant: number, baked: boolean): HTMLCanvasElement {
  const key = `${id}|${variant}|${baked ? 1 : 0}`;
  const hit = spriteCache.get(key);
  if (hit) return hit;
  const ing = ingredientById(id)!;
  const diameter = ing.pieceSize * SPRITE_REF_RADIUS;
  const assetKey = `ingredient:${id}` as AssetKey;
  const photo = getAsset(assetKey, variant);
  let sprite: HTMLCanvasElement;
  if (photo) {
    const size = Math.ceil(diameter * SPRITE_PAD);
    // A peça é composta à parte para o tratamento de forno não atingir a sombra.
    const piece = createCanvas(size, size);
    const pctx = get2d(piece);
    const melt = baked && BAKE_STYLE[id] === 'melt' ? 1.15 : 1;
    const k = (diameter * melt) / Math.max(photo.width, photo.height);
    const w = photo.width * k;
    const h = photo.height * k;
    pctx.drawImage(photo, (size - w) / 2, (size - h) / 2, w, h);
    if (baked) bakePhoto(pctx, size, id, variant);
    sprite = createCanvas(size, size);
    const ctx = get2d(sprite);
    // Sombra de contato curta (peça apoiada no molho) + sombra difusa.
    ctx.shadowColor = 'rgba(40,10,2,0.5)';
    ctx.shadowBlur = diameter * 0.035;
    ctx.shadowOffsetX = diameter * 0.015;
    ctx.shadowOffsetY = diameter * 0.025;
    ctx.drawImage(piece, 0, 0);
    // Só guarda em cache quando a variação exata carregou (senão é um substituto temporário).
    if (!hasExactAsset(assetKey, variant)) return sprite;
  } else {
    sprite = renderToppingSprite(id, variant, baked, diameter);
  }
  spriteCache.set(key, sprite);
  return sprite;
}

/** Pré-gera sprites dos ingredientes presentes (evita engasgos no primeiro quadro). */
export function warmSprites(ids: IngredientId[], baked: boolean) {
  for (const id of ids) for (let v = 0; v < SPRITE_VARIANTS; v++) getToppingSprite(id, v, baked);
}

/** Descarta caches (ex.: quando uma foto real termina de carregar). */
export function invalidateCaches() {
  baseCache.clear();
  spriteCache.clear();
  thumbCache.clear();
}

export function buildScene(pizza: PizzaConfig, opts?: { baked?: boolean }): PizzaScene {
  const size = sizeById(pizza.sizeId) ?? sizeById('media')!;
  const order = new Map(pizza.placements.map((p, i) => [p.id, i]));
  const placements = [...pizza.placements].sort((a, b) => {
    const la = LAYER_ORDER[ingredientById(a.ingredientId)!.layer];
    const lb = LAYER_ORDER[ingredientById(b.ingredientId)!.layer];
    return la - lb || order.get(a.id)! - order.get(b.id)!;
  });
  return {
    base: {
      doughId: pizza.doughId,
      crustId: pizza.crustId,
      sauceId: pizza.sauceId,
      baked: opts?.baked ?? pizza.status === 'baked',
    },
    radius: size.visualRadius,
    edible: edibleFor(pizza.doughId, pizza.crustId),
    placements,
  };
}

// ---------------------------------------------------------------------------
// Miniaturas para os painéis
// ---------------------------------------------------------------------------

const thumbCache = new Map<string, string>();

export function getIngredientThumb(id: IngredientId, px = 96): string {
  const key = `ing|${id}|${px}`;
  const hit = thumbCache.get(key);
  if (hit) return hit;
  const ing = ingredientById(id)!;
  const c = createCanvas(px, px);
  const ctx = get2d(c);
  // Ingredientes pequenos aparecem em grupinho, os grandes como peça única.
  const small = ing.pieceSize < 0.12;
  const layout = small
    ? [
        [0.36, 0.38, 0],
        [0.64, 0.42, 1],
        [0.48, 0.66, 2],
      ]
    : [[0.5, 0.5, 0]];
  for (const [x, y, v] of layout) {
    const sprite = getToppingSprite(id, v, false);
    const d = small ? px * 0.46 : px * 0.92;
    ctx.save();
    ctx.translate(x * px, y * px);
    ctx.rotate(v * 1.3 + (id === 'bacon' || id === 'rucula' ? -0.6 : 0));
    ctx.drawImage(sprite, -d / 2, -d / 2, d, d);
    ctx.restore();
  }
  const url = c.toDataURL('image/png');
  const exact = layout.every(([, , v]) => hasExactAsset(`ingredient:${id}` as AssetKey, v));
  if (exact) thumbCache.set(key, url);
  return url;
}

export function getSauceThumb(id: SauceId, px = 96): string {
  const key = `sauce|${id}|${px}`;
  const hit = thumbCache.get(key);
  if (hit) return hit;
  const c = createCanvas(px, px);
  const ctx = get2d(c);
  const photo = getAsset(`sauce:${id}` as AssetKey);
  if (photo) {
    ctx.beginPath();
    ctx.arc(px / 2, px / 2, px * 0.46, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(photo, px * 0.04, px * 0.04, px * 0.92, px * 0.92);
  } else {
    const img = ctx.createImageData(px, px);
    const noise = new ValueNoise(id.length * 131 + 7);
    const R = px * 0.46;
    for (let y = 0; y < px; y++) {
      for (let x = 0; x < px; x++) {
        const dx = x - px / 2;
        const dy = y - px / 2;
        const r = Math.hypot(dx, dy);
        const wob = 1 + 0.05 * Math.sin(Math.atan2(dy, dx) * 5);
        if (r > R * wob) continue;
        const col = sauceSample(id, noise, (x / px) * 0.35, (y / px) * 0.35, r / R, Math.atan2(dy, dx), false);
        const i = (y * px + x) * 4;
        const edge = Math.min(1, (R * wob - r) / 1.5);
        img.data[i] = col[0];
        img.data[i + 1] = col[1];
        img.data[i + 2] = col[2];
        img.data[i + 3] = 255 * edge;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const url = c.toDataURL('image/png');
  thumbCache.set(key, url);
  return url;
}

/** Renderização estática (miniatura do carrinho). */
export function renderPizzaSnapshot(pizza: PizzaConfig, px: number): string {
  const scene = buildScene(pizza);
  const c = createCanvas(px, px);
  const ctx = get2d(c);
  const R = px / 2;
  const base = getBaseLayer(scene.base);
  ctx.drawImage(base, 0, 0, px, px);
  const edibleR = R * OUTER_FRAC * scene.edible;
  ctx.save();
  ctx.beginPath();
  ctx.arc(R, R, edibleR * 1.03, 0, Math.PI * 2);
  ctx.clip();
  for (const p of scene.placements) {
    const ing = ingredientById(p.ingredientId)!;
    const sprite = getToppingSprite(p.ingredientId, p.variant, scene.base.baked);
    const d = ing.pieceSize * edibleR * p.scale * SPRITE_PAD;
    ctx.save();
    ctx.translate(R + p.x * edibleR, R + p.y * edibleR);
    ctx.rotate(p.rotation);
    ctx.drawImage(sprite, -d / 2, -d / 2, d, d);
    ctx.restore();
  }
  ctx.restore();
  return c.toDataURL('image/webp', 0.85);
}
