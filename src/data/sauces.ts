import type { Sauce } from '../types/ingredient';

export const SAUCES: Sauce[] = [
  { id: 'tomate', name: 'Tomate tradicional', description: 'Tomate italiano, alho e orégano' },
  { id: 'pesto', name: 'Pesto', description: 'Manjericão, parmesão e castanhas' },
  { id: 'branco', name: 'Molho branco', description: 'Bechamel cremoso' },
  { id: 'picante', name: 'Picante', description: 'Tomate com pimenta calabresa' },
];

export const sauceById = (id: string | null) => SAUCES.find((s) => s.id === id);
