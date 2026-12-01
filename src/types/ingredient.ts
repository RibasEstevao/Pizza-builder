export type IngredientId =
  | 'pepperoni'
  | 'calabresa'
  | 'mussarela'
  | 'parmesao'
  | 'bacon'
  | 'cebola'
  | 'tomate'
  | 'azeitona'
  | 'cogumelos'
  | 'milho'
  | 'manjericao'
  | 'rucula';

export type IngredientCategory = 'carnes' | 'queijos' | 'vegetais' | 'ervas';

/** Ordem de empilhamento na pizza (menor = mais embaixo). */
export type ToppingLayer = 'cheese' | 'meat' | 'veg' | 'herb';

export interface Ingredient {
  id: IngredientId;
  name: string;
  /** Nome curto para mensagens ("Solte para espalhar ___"). */
  shortName: string;
  category: IngredientCategory;
  layer: ToppingLayer;
  /** Quantas peças cada porção espalha sobre a pizza. */
  piecesPerPortion: number;
  /** Limite de porções para a pizza não ficar poluída. */
  maxPortions: number;
  /** Diâmetro de uma peça em relação ao raio comestível (1 = raio inteiro). */
  pieceSize: number;
  /** Variação de escala (+/-). */
  sizeJitter: number;
  /** Rotação livre (true) ou só uma leve inclinação (false). */
  freeRotation: boolean;
  /** Distância mínima desejada entre peças do mesmo ingrediente, em múltiplos de pieceSize. */
  spacing: number;
}

export type SauceId = 'tomate' | 'pesto' | 'branco' | 'picante';

export interface Sauce {
  id: SauceId;
  name: string;
  /** Nome curto (pílulas do celular). */
  shortName: string;
  description: string;
}
