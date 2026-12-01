import type { Ingredient, IngredientCategory, IngredientId } from '../types/ingredient';

export const INGREDIENT_CATEGORIES: { id: IngredientCategory; name: string }[] = [
  { id: 'carnes', name: 'Carnes' },
  { id: 'queijos', name: 'Queijos' },
  { id: 'vegetais', name: 'Vegetais' },
  { id: 'ervas', name: 'Ervas' },
];

export const INGREDIENTS: Ingredient[] = [
  { id: 'pepperoni', name: 'Pepperoni', shortName: 'pepperoni', category: 'carnes', layer: 'meat', piecesPerPortion: 9, maxPortions: 3, pieceSize: 0.24, sizeJitter: 0.07, freeRotation: true, spacing: 1.05 },
  { id: 'calabresa', name: 'Calabresa', shortName: 'calabresa', category: 'carnes', layer: 'meat', piecesPerPortion: 8, maxPortions: 3, pieceSize: 0.26, sizeJitter: 0.08, freeRotation: true, spacing: 1.05 },
  { id: 'bacon', name: 'Bacon', shortName: 'bacon', category: 'carnes', layer: 'meat', piecesPerPortion: 7, maxPortions: 3, pieceSize: 0.34, sizeJitter: 0.12, freeRotation: true, spacing: 0.85 },
  { id: 'mussarela', name: 'Mussarela', shortName: 'mussarela', category: 'queijos', layer: 'cheese', piecesPerPortion: 10, maxPortions: 3, pieceSize: 0.26, sizeJitter: 0.2, freeRotation: true, spacing: 0.95 },
  { id: 'parmesao', name: 'Parmesão', shortName: 'parmesão', category: 'queijos', layer: 'herb', piecesPerPortion: 12, maxPortions: 3, pieceSize: 0.22, sizeJitter: 0.2, freeRotation: true, spacing: 0.9 },
  { id: 'cebola', name: 'Cebola roxa', shortName: 'cebola', category: 'vegetais', layer: 'veg', piecesPerPortion: 9, maxPortions: 3, pieceSize: 0.26, sizeJitter: 0.18, freeRotation: true, spacing: 0.9 },
  { id: 'tomate', name: 'Tomate', shortName: 'tomate', category: 'vegetais', layer: 'veg', piecesPerPortion: 7, maxPortions: 3, pieceSize: 0.28, sizeJitter: 0.1, freeRotation: true, spacing: 1.05 },
  { id: 'azeitona', name: 'Azeitona preta', shortName: 'azeitonas', category: 'vegetais', layer: 'veg', piecesPerPortion: 12, maxPortions: 3, pieceSize: 0.1, sizeJitter: 0.1, freeRotation: true, spacing: 1.6 },
  { id: 'cogumelos', name: 'Cogumelos', shortName: 'cogumelos', category: 'vegetais', layer: 'veg', piecesPerPortion: 9, maxPortions: 3, pieceSize: 0.2, sizeJitter: 0.12, freeRotation: true, spacing: 1.1 },
  { id: 'milho', name: 'Milho', shortName: 'milho', category: 'vegetais', layer: 'veg', piecesPerPortion: 28, maxPortions: 3, pieceSize: 0.06, sizeJitter: 0.15, freeRotation: true, spacing: 1.6 },
  { id: 'manjericao', name: 'Manjericão', shortName: 'manjericão', category: 'ervas', layer: 'herb', piecesPerPortion: 8, maxPortions: 3, pieceSize: 0.18, sizeJitter: 0.18, freeRotation: true, spacing: 1.3 },
  { id: 'rucula', name: 'Rúcula', shortName: 'rúcula', category: 'ervas', layer: 'herb', piecesPerPortion: 9, maxPortions: 3, pieceSize: 0.3, sizeJitter: 0.18, freeRotation: true, spacing: 0.8 },
];

const BY_ID = new Map(INGREDIENTS.map((i) => [i.id, i]));
export const ingredientById = (id: IngredientId | string) => BY_ID.get(id as IngredientId);

/** Limite global de peças por pizza (evita poluição visual). */
export const MAX_PIECES_PER_PIZZA = 190;

export const LAYER_ORDER = { cheese: 0, meat: 1, veg: 2, herb: 3 } as const;
