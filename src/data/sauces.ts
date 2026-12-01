import type { Sauce } from '../types/ingredient';

export const SAUCES: Sauce[] = [
  { id: 'tomate', shortName: 'Tomate', name: 'Tomate tradicional', description: 'Tomate italiano, alho e orégano' },
  { id: 'pesto', shortName: 'Pesto', name: 'Pesto', description: 'Manjericão, parmesão e castanhas' },
  { id: 'branco', shortName: 'Branco', name: 'Molho branco', description: 'Bechamel cremoso' },
  { id: 'picante', shortName: 'Picante', name: 'Picante', description: 'Tomate com pimenta calabresa' },
];

export const sauceById = (id: string | null) => SAUCES.find((s) => s.id === id);
