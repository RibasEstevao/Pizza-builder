import { useEffect, useState } from 'react';
import { renderPizzaSnapshot } from '../engine/pizzaComposer';
import type { PizzaConfig } from '../types/pizza';

/** Miniatura da pizza, gerada fora do quadro atual (não atrapalha animações de abertura). */
export function usePizzaSnapshot(pizza: PizzaConfig, px = 144) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    const t = window.setTimeout(() => setSrc(renderPizzaSnapshot(pizza, px)), 30);
    return () => window.clearTimeout(t);
  }, [pizza, px]);
  return src;
}
