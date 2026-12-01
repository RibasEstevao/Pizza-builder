import { PRICES } from '../data/pricing';
import { ingredientById, INGREDIENTS } from '../data/ingredients';
import type { IngredientId } from '../types/ingredient';
import type { PizzaConfig } from '../types/pizza';
import type { FulfillmentMode } from '../types/order';

export interface ToppingLine {
  ingredientId: IngredientId;
  name: string;
  portions: number;
  unitPrice: number;
  total: number;
}

export interface PriceBreakdown {
  /** Preço-base do tamanho. */
  base: number;
  dough: number;
  crust: number;
  sauce: number;
  toppings: ToppingLine[];
  toppingsTotal: number;
  total: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Preço unitário (uma porção) de um ingrediente para um tamanho. */
export function toppingUnitPrice(id: IngredientId, sizeId: PizzaConfig['sizeId']): number {
  return round2(PRICES.ingredients[id] * PRICES.toppingSizeMultiplier[sizeId]);
}

/**
 * Preço-base do tamanho + massa + borda + molho + ingredientes (preço × porções).
 */
export function pricePizza(pizza: Pick<PizzaConfig, 'sizeId' | 'doughId' | 'crustId' | 'sauceId' | 'portions'>): PriceBreakdown {
  const base = PRICES.sizes[pizza.sizeId];
  const dough = PRICES.doughs[pizza.doughId];
  const crust = PRICES.crusts[pizza.crustId];
  const sauce = pizza.sauceId ? PRICES.sauces[pizza.sauceId] : 0;

  const toppings: ToppingLine[] = [];
  // Mantém a ordem do catálogo para um resumo estável.
  for (const ing of INGREDIENTS) {
    const portions = pizza.portions[ing.id] ?? 0;
    if (portions <= 0) continue;
    const unitPrice = toppingUnitPrice(ing.id, pizza.sizeId);
    toppings.push({ ingredientId: ing.id, name: ingredientById(ing.id)!.name, portions, unitPrice, total: round2(unitPrice * portions) });
  }
  const toppingsTotal = round2(toppings.reduce((s, t) => s + t.total, 0));
  return { base, dough, crust, sauce, toppings, toppingsTotal, total: round2(base + dough + crust + sauce + toppingsTotal) };
}

export const orderTotal = (pizzas: PizzaConfig[]) => round2(pizzas.reduce((s, p) => s + pricePizza(p).total, 0));

/** "Base" do resumo: tudo da pizza menos os ingredientes (tamanho + massa + borda + molho). */
export const baseWithOptions = (p: PriceBreakdown) => round2(p.total - p.toppingsTotal);

export const deliveryFee = (mode: FulfillmentMode) => PRICES.delivery[mode];

export function orderSummary(pizzas: PizzaConfig[], mode: FulfillmentMode) {
  const subtotal = orderTotal(pizzas);
  const delivery = pizzas.length ? deliveryFee(mode) : 0;
  return { subtotal, delivery, total: round2(subtotal + delivery) };
}
