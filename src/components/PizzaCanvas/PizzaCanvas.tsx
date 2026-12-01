import { useEffect, useRef } from 'react';
import { ingredientById } from '../../data/ingredients';
import { sauceById } from '../../data/sauces';
import { sizeById } from '../../data/sizes';
import { onAssetsChanged } from '../../engine/assets/assetRegistry';
import { PizzaRenderer } from '../../engine/canvasRenderer';
import { buildScene, invalidateCaches } from '../../engine/pizzaComposer';
import { useBuilder } from '../../store/builderStore';
import { useUi } from '../../store/uiStore';
import type { PizzaConfig } from '../../types/pizza';
import { pizzaBridge } from './bridge';
import s from './PizzaCanvas.module.css';

const LONG_PRESS_MS = 200;
const preventScroll = (e: TouchEvent) => e.preventDefault();

function describe(p: PizzaConfig) {
  const size = sizeById(p.sizeId)?.name ?? '';
  const sauce = sauceById(p.sauceId)?.name ?? 'sem molho';
  const toppings = Object.entries(p.portions)
    .map(([id, n]) => `${ingredientById(id)?.name} ×${n}`)
    .join(', ');
  return `Pizza ${size}, ${sauce}${toppings ? `, com ${toppings}` : ', sem ingredientes extras'}${p.status === 'baked' ? ', assada' : ''}.`;
}

export function PizzaCanvas({ pizza }: { pizza: PizzaConfig }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<PizzaRenderer | null>(null);
  const pizzaRef = useRef(pizza);
  const lastIdRef = useRef<string | null>(null);
  pizzaRef.current = pizza;

  // Montagem do renderer (uma vez).
  useEffect(() => {
    const canvas = canvasRef.current!;
    let r: PizzaRenderer;
    try {
      r = new PizzaRenderer(canvas);
    } catch (err) {
      console.error(err);
      useUi.getState().showToast('Seu navegador não suporta o Canvas 2D.', 'warn');
      return;
    }
    rendererRef.current = r;
    pizzaBridge.attach(r);
    const parent = canvas.parentElement!;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      r.resize(width, height);
    });
    ro.observe(parent);
    r.setScene(buildScene(pizzaRef.current), { animate: false });
    const off = onAssetsChanged(() => {
      invalidateCaches();
      r.refreshBase();
      r.setScene(buildScene(pizzaRef.current), { animate: false });
    });
    return () => {
      off();
      ro.disconnect();
      pizzaBridge.attach(null);
      r.destroy();
      rendererRef.current = null;
    };
  }, []);

  // Atualização incremental da cena.
  useEffect(() => {
    const r = rendererRef.current;
    if (!r) return;
    const switched = lastIdRef.current !== null && lastIdRef.current !== pizza.id;
    lastIdRef.current = pizza.id;
    r.setScene(buildScene(pizza), { animate: !switched });
  }, [pizza]);

  // Reposicionar peças: arraste uma peça na pizza (toque: segure antes de arrastar).
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = rendererRef.current;
    if (!r || e.button !== 0 || useUi.getState().baking || pizzaRef.current.status === 'baked') return;
    const hit = r.hitTest(e.clientX, e.clientY);
    if (!hit) return;
    const isTouch = e.pointerType === 'touch';
    const pointerId = e.pointerId;
    const sx = e.clientX;
    const sy = e.clientY;
    let active = !isTouch;
    let moved = false;
    let last = { x: hit.x, y: hit.y };
    const grab = r.toUnit(sx, sy);
    const offset = { x: hit.x - grab.x, y: hit.y - grab.y };
    let timer = 0;

    const begin = () => {
      active = true;
      document.addEventListener('touchmove', preventScroll, { passive: false });
      r.setDragPosition(hit.id, hit.x, hit.y);
      useUi.getState().setHint('Solte para reposicionar a peça.');
    };
    const end = () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      document.removeEventListener('touchmove', preventScroll);
      r.setDragPosition(null);
      useUi.getState().setHint(null);
    };
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const dist = Math.hypot(ev.clientX - sx, ev.clientY - sy);
      if (!active) {
        if (dist > 10) end();
        return;
      }
      if (dist > 3) moved = true;
      if (!moved) return;
      const u = r.toUnit(ev.clientX, ev.clientY);
      last = { x: u.x + offset.x, y: u.y + offset.y };
      const d = Math.hypot(last.x, last.y);
      if (d > 0.95) last = { x: (last.x / d) * 0.95, y: (last.y / d) * 0.95 };
      r.setDragPosition(hit.id, last.x, last.y);
    };
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      if (active && moved) useBuilder.getState().movePlacement(hit.id, last.x, last.y);
      end();
    };
    const onCancel = () => end();

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    if (isTouch) timer = window.setTimeout(begin, LONG_PRESS_MS);
    else begin();
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType !== 'mouse' || e.buttons) return;
    const r = rendererRef.current;
    const canMove = r && pizzaRef.current.status !== 'baked' && r.hitTest(e.clientX, e.clientY);
    e.currentTarget.style.cursor = canMove ? 'grab' : '';
  };

  return (
    <canvas
      ref={canvasRef}
      className={s.canvas}
      role="img"
      aria-label={describe(pizza)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
    />
  );
}
