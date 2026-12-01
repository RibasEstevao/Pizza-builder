import type { CrustOption, DoughOption, PizzaSize, SizeId } from '../types/pizza';

export const SIZES: PizzaSize[] = [
  { id: 'broto', name: 'Broto', diameterCm: 25, slices: 4, visualRadius: 0.66 },
  { id: 'pequena', name: 'Pequena', diameterCm: 30, slices: 6, visualRadius: 0.76 },
  { id: 'media', name: 'Média', diameterCm: 35, slices: 8, visualRadius: 0.86 },
  { id: 'grande', name: 'Grande', diameterCm: 40, slices: 10, visualRadius: 0.95 },
];

export const DOUGHS: DoughOption[] = [
  { id: 'tradicional', name: 'Tradicional', description: 'Fermentação natural, 48h' },
  { id: 'fina', name: 'Fina', description: 'Fina e crocante' },
  { id: 'integral', name: 'Integral', description: 'Farinha integral' },
];

export const CRUSTS: CrustOption[] = [
  { id: 'tradicional', name: 'Tradicional', description: 'Borda alta de fermentação natural' },
  { id: 'catupiry', name: 'Recheada com catupiry', description: 'Borda recheada com catupiry' },
  { id: 'cheddar', name: 'Recheada com cheddar', description: 'Borda recheada com cheddar' },
];

export const DEFAULT_SIZE: SizeId = 'media';

export const sizeById = (id: string) => SIZES.find((s) => s.id === id);
export const doughById = (id: string) => DOUGHS.find((d) => d.id === id);
export const crustById = (id: string) => CRUSTS.find((c) => c.id === id);
