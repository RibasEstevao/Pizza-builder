import { STORE } from '../data/store';

const brl = new Intl.NumberFormat(STORE.locale, { style: 'currency', currency: STORE.currency });

export const formatBRL = (value: number) => brl.format(Math.round(value * 100) / 100).replace(/ /g, ' ');

export const formatSignedBRL = (value: number) => (value > 0 ? `+ ${formatBRL(value)}` : formatBRL(value));

export const pad2 = (n: number) => String(n).padStart(2, '0');

/** Máscara de telefone brasileiro: (47) 99659-5940 */
export function maskPhone(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export const isValidPhone = (raw: string) => {
  const d = raw.replace(/\D/g, '');
  return d.length === 10 || d.length === 11;
};

export function maskCep(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}
