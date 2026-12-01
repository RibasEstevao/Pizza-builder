import type { IngredientId, SauceId } from '../types/ingredient';
import type { FulfillmentMode } from '../types/order';
import type { CrustId, DoughId, SizeId } from '../types/pizza';

/**
 * CATÁLOGO CENTRAL DE PREÇOS (valores de demonstração, em reais).
 * Todos os preços do site saem daqui — não espalhe valores pelo código.
 */
export const PRICES = {
  /** Preço-base de cada tamanho. Referência: Média = R$ 25,00. */
  sizes: {
    broto: 18,
    pequena: 22,
    media: 25,
    grande: 32,
  } satisfies Record<SizeId, number>,

  /** Adicional por tipo de massa. */
  doughs: {
    tradicional: 0,
    fina: 0,
    integral: 4,
  } satisfies Record<DoughId, number>,

  /** Adicional por borda. */
  crusts: {
    tradicional: 0,
    catupiry: 5,
    cheddar: 6,
  } satisfies Record<CrustId, number>,

  /** Adicional por molho (0 = incluso). */
  sauces: {
    tomate: 0,
    pesto: 3,
    branco: 2,
    picante: 2,
  } satisfies Record<SauceId, number>,

  /** Preço de UMA porção de cada ingrediente. A quantidade multiplica. */
  ingredients: {
    pepperoni: 5,
    calabresa: 4,
    mussarela: 4,
    parmesao: 4,
    bacon: 5,
    cebola: 2,
    tomate: 3,
    azeitona: 3,
    cogumelos: 5,
    milho: 2.5,
    manjericao: 2,
    rucula: 3,
  } satisfies Record<IngredientId, number>,

  /**
   * Multiplicador do preço dos ingredientes por tamanho.
   * 1 = mesmo preço em qualquer tamanho. Ex.: grande: 1.25 cobra 25% a mais.
   */
  /** Taxa por pedido conforme a modalidade. */
  delivery: {
    entrega: 6,
    retirada: 0,
  } satisfies Record<FulfillmentMode, number>,

  toppingSizeMultiplier: {
    broto: 1,
    pequena: 1,
    media: 1,
    grande: 1,
  } satisfies Record<SizeId, number>,
} as const;
