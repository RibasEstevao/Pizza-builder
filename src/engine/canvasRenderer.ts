import { ingredientById } from '../data/ingredients';
import type { Placement } from '../types/pizza';
import { get2d } from './canvas';
import { getBaseLayer, getToppingSprite, hasBaseLayer, type BaseSpec, type PizzaScene } from './pizzaComposer';
import { OUTER_FRAC } from './procedural/baseLayer';
import { SPRITE_PAD } from './procedural/toppingSprites';

/**
 * RENDERER CANVAS 2D
 * Desenha a cena em camadas sobre um único canvas, apenas quando algo muda
 * (ou enquanto há animação). Não depende de React.
 */

const BIRTH_MS = 380;
const DEATH_MS = 200;
const RADIUS_MS = 420;
const BASE_FADE_MS = 280;

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeOutBack = (t: number) => {
  const c1 = 1.5;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

const baseKey = (b: BaseSpec) => `${b.doughId}|${b.crustId}|${b.sauceId}|${b.baked}`;

export interface UnitPoint {
  x: number;
  y: number;
  /** Distância ao centro em unidades do raio comestível. */
  dist: number;
}

export class PizzaRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private scene: PizzaScene | null = null;
  private cssW = 0;
  private cssH = 0;
  private dpr = 1;
  private raf = 0;
  private births = new Map<string, number>();
  private deaths: { p: Placement; t: number }[] = [];
  private radius = 0;
  private radiusFrom = 0;
  private radiusTo = 0;
  private radiusStart = 0;
  private base: HTMLCanvasElement | null = null;
  private prevBase: HTMLCanvasElement | null = null;
  private baseFadeStart = 0;
  private pendingBase: BaseSpec | null = null;
  private baseTimer = 0;
  private drag: { id: string; x: number; y: number } | null = null;
  private reducedMotion = false;
  private destroyed = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = get2d(canvas);
    this.reducedMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  resize(cssW: number, cssH: number) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cssW === this.cssW && cssH === this.cssH && dpr === this.dpr) return;
    this.cssW = cssW;
    this.cssH = cssH;
    this.dpr = dpr;
    this.canvas.width = Math.max(1, Math.round(cssW * dpr));
    this.canvas.height = Math.max(1, Math.round(cssH * dpr));
    this.invalidate();
  }

  setScene(next: PizzaScene, opts: { animate?: boolean } = {}) {
    const animate = (opts.animate ?? true) && !this.reducedMotion && this.scene !== null;
    const now = performance.now();
    const prev = this.scene;

    if (prev && animate) {
      const prevIds = new Set(prev.placements.map((p) => p.id));
      const nextIds = new Set(next.placements.map((p) => p.id));
      let stagger = 0;
      for (const p of next.placements) {
        if (!prevIds.has(p.id)) {
          this.births.set(p.id, now + stagger);
          stagger += 22;
        }
      }
      for (const p of prev.placements) if (!nextIds.has(p.id)) this.deaths.push({ p, t: now });
    }

    if (!prev || prev.radius !== next.radius) {
      if (prev && animate) {
        this.radiusFrom = this.radius;
        this.radiusTo = next.radius;
        this.radiusStart = now;
      } else {
        this.radius = this.radiusFrom = this.radiusTo = next.radius;
      }
    }

    if (!prev || baseKey(prev.base) !== baseKey(next.base)) this.requestBase(next.base, animate && !!prev);

    this.scene = next;
    this.invalidate();
  }

  /** Gera a camada base fora do quadro atual para não travar a interação. */
  private requestBase(spec: BaseSpec, fade: boolean) {
    const apply = () => {
      const layer = getBaseLayer(spec);
      if (this.destroyed) return;
      if (fade && this.base) {
        this.prevBase = this.base;
        this.baseFadeStart = performance.now();
      }
      this.base = layer;
      this.pendingBase = null;
      this.invalidate();
    };
    window.clearTimeout(this.baseTimer);
    if (hasBaseLayer(spec) || !this.base) {
      apply();
    } else {
      this.pendingBase = spec;
      this.baseTimer = window.setTimeout(apply, 16);
    }
  }

  /** Força nova geração da base (ex.: fotos reais carregadas). */
  refreshBase() {
    if (this.scene) this.requestBase(this.scene.base, false);
  }

  setDragPosition(id: string | null, x = 0, y = 0) {
    this.drag = id ? { id, x, y } : null;
    this.invalidate();
  }

  private geometry() {
    const half = Math.min(this.cssW, this.cssH) / 2;
    const R = half * this.radius;
    const edibleR = R * (this.scene?.edible ?? 0.83);
    return { cx: this.cssW / 2, cy: this.cssH / 2, R, edibleR };
  }

  /** Converte coordenadas da tela para o espaço unitário da pizza. */
  toUnit(clientX: number, clientY: number): UnitPoint {
    const rect = this.canvas.getBoundingClientRect();
    const { cx, cy, edibleR } = this.geometry();
    const x = (clientX - rect.left - cx) / edibleR;
    const y = (clientY - rect.top - cy) / edibleR;
    return { x, y, dist: Math.hypot(x, y) };
  }

  /** Peça mais acima sob o ponteiro. */
  hitTest(clientX: number, clientY: number): Placement | null {
    if (!this.scene) return null;
    const u = this.toUnit(clientX, clientY);
    for (let i = this.scene.placements.length - 1; i >= 0; i--) {
      const p = this.scene.placements[i];
      const ing = ingredientById(p.ingredientId)!;
      const r = (ing.pieceSize * p.scale) / 2;
      if (Math.hypot(p.x - u.x, p.y - u.y) < Math.max(r * 0.85, 0.045)) return p;
    }
    return null;
  }

  invalidate() {
    if (this.raf || this.destroyed) return;
    this.raf = requestAnimationFrame((t) => {
      this.raf = 0;
      this.draw(t);
    });
  }

  private draw(now: number) {
    const ctx = this.ctx;
    const scene = this.scene;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.cssW, this.cssH);
    if (!scene || !this.base) return;
    let animating = this.pendingBase !== null;

    // Interpolação do tamanho.
    if (this.radius !== this.radiusTo) {
      const t = Math.min(1, (now - this.radiusStart) / RADIUS_MS);
      this.radius = this.radiusFrom + (this.radiusTo - this.radiusFrom) * easeOutCubic(t);
      if (t < 1) animating = true;
      else this.radius = this.radiusTo;
    }

    const { cx, cy, R, edibleR } = this.geometry();

    // 6a. Sombra da pizza sobre o papelão.
    const sh = ctx.createRadialGradient(cx + R * 0.04, cy + R * 0.07, R * 0.8, cx + R * 0.04, cy + R * 0.07, R * 1.1);
    sh.addColorStop(0, 'rgba(60,30,8,0.42)');
    sh.addColorStop(1, 'rgba(60,30,8,0)');
    ctx.fillStyle = sh;
    ctx.fillRect(cx - R * 1.3, cy - R * 1.3, R * 2.6, R * 2.6);

    // 1–4. Base (massa, borda, molho, queijo), com transição suave ao trocar.
    const texD = (R * 2) / OUTER_FRAC;
    if (this.prevBase) {
      const t = Math.min(1, (now - this.baseFadeStart) / BASE_FADE_MS);
      ctx.drawImage(this.prevBase, cx - texD / 2, cy - texD / 2, texD, texD);
      ctx.globalAlpha = easeOutCubic(t);
      ctx.drawImage(this.base, cx - texD / 2, cy - texD / 2, texD, texD);
      ctx.globalAlpha = 1;
      if (t >= 1) this.prevBase = null;
      else animating = true;
    } else {
      ctx.drawImage(this.base, cx - texD / 2, cy - texD / 2, texD, texD);
    }

    // 5. Ingredientes, recortados pela máscara da área comestível.
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, edibleR * 1.035, 0, Math.PI * 2);
    ctx.clip();
    const baked = scene.base.baked;
    for (const p of scene.placements) {
      let alpha = 1;
      let scale = 1;
      let lift = 0;
      const born = this.births.get(p.id);
      if (born !== undefined) {
        const t = (now - born) / BIRTH_MS;
        if (t < 0) {
          animating = true;
          continue;
        }
        if (t < 1) {
          alpha = Math.min(1, t * 2.5);
          scale = 0.55 + 0.45 * easeOutBack(t);
          lift = (1 - easeOutCubic(t)) * 0.12;
          animating = true;
        } else {
          this.births.delete(p.id);
        }
      }
      const pos = this.drag?.id === p.id ? this.drag : p;
      if (this.drag?.id === p.id) {
        scale = 1.12;
        lift = 0.05;
      }
      this.drawPiece(p, pos.x, pos.y - lift, cx, cy, edibleR, baked, alpha, scale);
    }
    // Peças removidas encolhem e somem.
    this.deaths = this.deaths.filter(({ p, t }) => {
      const k = (now - t) / DEATH_MS;
      if (k >= 1) return false;
      this.drawPiece(p, p.x, p.y, cx, cy, edibleR, baked, 1 - k, 1 - 0.35 * k);
      animating = true;
      return true;
    });
    ctx.restore();

    // 6b. Acabamento: luz ambiente e brilho de forno.
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();
    const light = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    light.addColorStop(0, 'rgba(255,246,230,0.10)');
    light.addColorStop(0.5, 'rgba(255,246,230,0)');
    light.addColorStop(1, 'rgba(40,14,0,0.16)');
    ctx.fillStyle = light;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    if (baked) {
      const gloss = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, 0, cx - R * 0.3, cy - R * 0.35, R * 0.9);
      gloss.addColorStop(0, 'rgba(255,220,160,0.12)');
      gloss.addColorStop(1, 'rgba(255,220,160,0)');
      ctx.fillStyle = gloss;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    }
    ctx.restore();

    if (animating) this.invalidate();
  }

  private drawPiece(
    p: Placement,
    x: number,
    y: number,
    cx: number,
    cy: number,
    edibleR: number,
    baked: boolean,
    alpha: number,
    scale: number,
  ) {
    const ing = ingredientById(p.ingredientId);
    if (!ing) return;
    const sprite = getToppingSprite(p.ingredientId, p.variant, baked);
    const d = ing.pieceSize * edibleR * p.scale * SPRITE_PAD * scale;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx + x * edibleR, cy + y * edibleR);
    ctx.rotate(p.rotation);
    ctx.drawImage(sprite, -d / 2, -d / 2, d, d);
    ctx.restore();
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    window.clearTimeout(this.baseTimer);
  }
}
