import { useCallback, useRef } from 'react';
import { ingredientById } from '../data/ingredients';
import { pizzaBridge } from '../components/PizzaCanvas/bridge';
import { addIngredient } from '../store/actions';
import { useUi } from '../store/uiStore';
import type { IngredientId } from '../types/ingredient';

const LONG_PRESS_MS = 220;
const MOUSE_SLOP = 5;
const TOUCH_SLOP = 10;

const preventScroll = (e: TouchEvent) => e.preventDefault();

/**
 * Arrastar ingrediente do painel até a pizza.
 * Mouse/caneta: arrasta assim que o ponteiro se move.
 * Toque: segure ~0,2s para "pegar" o ingrediente (assim a rolagem continua funcionando).
 * Um clique/toque simples adiciona uma porção espalhada pela pizza.
 */
export function useIngredientDrag(id: IngredientId, thumb: string) {
  const suppressClick = useRef(false);

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0 || useUi.getState().baking) return;
      const isTouch = e.pointerType === 'touch';
      const startX = e.clientX;
      const startY = e.clientY;
      const pointerId = e.pointerId;
      let dragging = false;
      let cancelled = false;
      let ghost: HTMLImageElement | null = null;
      let lastOver = false;
      let timer = 0;
      const ing = ingredientById(id)!;
      const ui = useUi.getState();

      const moveGhost = (x: number, y: number) => {
        if (ghost) ghost.style.transform = `translate3d(${x - 40}px, ${y - 40}px, 0) scale(${lastOver ? 1.15 : 1})`;
      };

      const start = (x: number, y: number) => {
        dragging = true;
        suppressClick.current = true;
        ghost = document.createElement('img');
        ghost.src = thumb;
        ghost.alt = '';
        ghost.className = 'drag-ghost';
        Object.assign(ghost.style, {
          position: 'fixed',
          left: '0',
          top: '0',
          width: '80px',
          height: '80px',
          pointerEvents: 'none',
          zIndex: '1000',
          filter: 'drop-shadow(0 10px 12px rgba(0,0,0,0.35))',
          transition: 'transform 60ms linear',
        });
        document.body.appendChild(ghost);
        moveGhost(x, y);
        document.addEventListener('touchmove', preventScroll, { passive: false });
        document.body.style.userSelect = 'none';
        ui.setDragging(id);
        ui.setHint(`Solte sobre a pizza para espalhar ${ing.shortName}.`);
        if (isTouch && 'vibrate' in navigator) navigator.vibrate?.(8);
      };

      const cleanup = () => {
        window.clearTimeout(timer);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        document.removeEventListener('touchmove', preventScroll);
        document.body.style.userSelect = '';
        ghost?.remove();
        if (dragging) {
          useUi.getState().setDragging(null);
          useUi.getState().setHint(null);
        }
      };

      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
        if (!dragging) {
          if (isTouch) {
            if (dist > TOUCH_SLOP) {
              cancelled = true; // o usuário está rolando a lista
              cleanup();
            }
          } else if (dist > MOUSE_SLOP) {
            start(ev.clientX, ev.clientY);
          }
          return;
        }
        const u = pizzaBridge.toUnit(ev.clientX, ev.clientY);
        const over = !!u && u.dist <= 1.1;
        if (over !== lastOver) {
          lastOver = over;
          useUi.getState().setOverPizza(over);
        }
        moveGhost(ev.clientX, ev.clientY);
      };

      const onUp = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        if (dragging) {
          const u = pizzaBridge.toUnit(ev.clientX, ev.clientY);
          if (u && u.dist <= 1.1) {
            const k = u.dist > 0.78 ? 0.78 / u.dist : 1;
            addIngredient(id, { x: u.x * k, y: u.y * k });
          } else {
            useUi.getState().showToast(`Solte sobre a pizza para adicionar ${ing.shortName}.`, 'warn');
          }
        }
        cleanup();
        // Libera o clique no próximo ciclo (o evento click vem logo após o pointerup).
        window.setTimeout(() => (suppressClick.current = false), 0);
      };

      const onCancel = () => {
        cancelled = true;
        cleanup();
        suppressClick.current = false;
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      if (isTouch) {
        timer = window.setTimeout(() => {
          if (!cancelled && !dragging) start(startX, startY);
        }, LONG_PRESS_MS);
      }
    },
    [id, thumb],
  );

  const onClick = useCallback(() => {
    if (suppressClick.current) return;
    addIngredient(id);
  }, [id]);

  return { onPointerDown, onClick };
}
