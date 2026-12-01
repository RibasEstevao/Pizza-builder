import type { IngredientId, SauceId } from './ingredient';

export type SizeId = 'broto' | 'pequena' | 'media' | 'grande';
export type DoughId = 'tradicional' | 'fina' | 'integral';
export type CrustId = 'tradicional' | 'catupiry' | 'cheddar';

export interface PizzaSize {
  id: SizeId;
  name: string;
  diameterCm: number;
  slices: number;
  /** Raio da pizza em relação à metade do fundo da caixa (visual). */
  visualRadius: number;
}

export interface DoughOption {
  id: DoughId;
  name: string;
  description: string;
}

export interface CrustOption {
  id: CrustId;
  name: string;
  description: string;
}

/**
 * Uma peça de ingrediente posicionada na pizza.
 * Coordenadas em espaço unitário: (0,0) é o centro, raio 1 é a borda da área comestível.
 */
export interface Placement {
  id: string;
  ingredientId: IngredientId;
  /** Índice da porção à qual a peça pertence (0, 1, 2…). */
  portion: number;
  x: number;
  y: number;
  rotation: number;
  scale: number;
  variant: number;
}

export type PizzaStatus = 'prep' | 'baked';

export interface PizzaConfig {
  id: string;
  sizeId: SizeId;
  doughId: DoughId;
  crustId: CrustId;
  sauceId: SauceId | null;
  /** Porções por ingrediente. */
  portions: Partial<Record<IngredientId, number>>;
  placements: Placement[];
  status: PizzaStatus;
  /** Semente para posicionamento determinístico. */
  seed: number;
  /** Contador usado para derivar novas sementes. */
  rngCounter: number;
}
