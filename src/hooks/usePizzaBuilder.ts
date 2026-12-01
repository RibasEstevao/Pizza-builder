import { useMemo } from 'react';
import { selectActivePizza, selectCanUndo, useBuilder } from '../store/builderStore';
import { pricePizza } from '../utils/pricing';

/** Pizza ativa + preço calculado (memorizado por configuração). */
export function useActivePizza() {
  const pizza = useBuilder(selectActivePizza);
  const price = useMemo(() => pricePizza(pizza), [pizza.sizeId, pizza.doughId, pizza.crustId, pizza.sauceId, pizza.portions]);
  return { pizza, price };
}

export function useActiveIndex() {
  return useBuilder((s) => Math.max(0, s.pizzas.findIndex((p) => p.id === s.activeId)));
}

export const useCanUndo = () => useBuilder(selectCanUndo);
