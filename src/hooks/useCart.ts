import { useMemo } from 'react';
import { useBuilder } from '../store/builderStore';
import { pricePizza } from '../utils/pricing';

export function useCart() {
  const pizzas = useBuilder((s) => s.pizzas);
  return useMemo(() => {
    const items = pizzas.map((pizza, index) => ({ pizza, index, price: pricePizza(pizza), ready: pizza.status === 'baked' }));
    const ready = items.filter((i) => i.ready);
    return {
      items,
      ready,
      readyCount: ready.length,
      pendingCount: items.length - ready.length,
      total: Math.round(ready.reduce((s, i) => s + i.price.total, 0) * 100) / 100,
    };
  }, [pizzas]);
}
