import type { PizzaRenderer, UnitPoint } from '../../engine/canvasRenderer';

/**
 * Ponte entre os painéis (arrastar ingredientes) e o canvas da pizza,
 * sem acoplar componentes nem forçar re-renderizações.
 */
let current: PizzaRenderer | null = null;

export const pizzaBridge = {
  attach(r: PizzaRenderer | null) {
    current = r;
  },
  toUnit(clientX: number, clientY: number): UnitPoint | null {
    return current ? current.toUnit(clientX, clientY) : null;
  },
};
