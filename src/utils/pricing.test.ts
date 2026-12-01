import { describe, expect, it } from 'vitest';
import { pricePizza, orderTotal, orderSummary, baseWithOptions } from './pricing';
import type { PizzaConfig } from '../types/pizza';

const pizza = (over: Partial<PizzaConfig> = {}): PizzaConfig => ({
  id: 'p1', sizeId: 'media', doughId: 'tradicional', crustId: 'tradicional', sauceId: 'tomate',
  portions: {}, placements: [], status: 'prep', seed: 1, rngCounter: 0, ...over,
});

describe('pricePizza', () => {
  it('reproduz o exemplo do briefing: 25 + 5 + 4 + 5 = 39', () => {
    const p = pricePizza(pizza({ crustId: 'catupiry', portions: { mussarela: 1, pepperoni: 1 } }));
    expect(p.base).toBe(25);
    expect(p.crust).toBe(5);
    expect(p.toppingsTotal).toBe(9);
    expect(p.total).toBe(39);
  });

  it('cada tamanho tem seu preço-base', () => {
    expect(pricePizza(pizza({ sizeId: 'broto' })).total).toBe(18);
    expect(pricePizza(pizza({ sizeId: 'pequena' })).total).toBe(22);
    expect(pricePizza(pizza({ sizeId: 'media' })).total).toBe(25);
    expect(pricePizza(pizza({ sizeId: 'grande' })).total).toBe(32);
  });

  it('quantidade multiplica o preço do ingrediente', () => {
    const p = pricePizza(pizza({ portions: { pepperoni: 3, milho: 2 } }));
    expect(p.toppings.find((t) => t.ingredientId === 'pepperoni')?.total).toBe(15);
    expect(p.toppings.find((t) => t.ingredientId === 'milho')?.total).toBe(5);
    expect(p.total).toBe(45);
  });

  it('soma massa e molho', () => {
    expect(pricePizza(pizza({ doughId: 'integral', sauceId: 'pesto' })).total).toBe(32);
    expect(pricePizza(pizza({ sauceId: null })).total).toBe(25);
  });

  it('entrega cobra taxa, retirada não', () => {
    expect(orderSummary([pizza()], 'entrega')).toEqual({ subtotal: 25, delivery: 6, total: 31 });
    expect(orderSummary([pizza()], 'retirada')).toEqual({ subtotal: 25, delivery: 0, total: 25 });
  });

  it('base do resumo = tudo menos ingredientes', () => {
    expect(baseWithOptions(pricePizza(pizza({ crustId: 'catupiry', portions: { pepperoni: 1 } })))).toBe(30);
  });

  it('total do pedido soma as pizzas', () => {
    expect(orderTotal([pizza(), pizza({ sizeId: 'grande' })])).toBe(57);
  });
});
