import { describe, expect, it } from 'vitest';
import { buildOrderMessage, buildWhatsAppUrl } from './whatsapp';
import type { PizzaConfig } from '../types/pizza';
import type { CustomerInfo } from '../types/order';

const pizza: PizzaConfig = {
  id: 'p1', sizeId: 'media', doughId: 'fina', crustId: 'catupiry', sauceId: 'tomate',
  portions: { pepperoni: 2, mussarela: 1 }, placements: [], status: 'baked', seed: 1, rngCounter: 0,
};
const customer: CustomerInfo = {
  name: 'Ana Souza', phone: '(47) 99999-0000', mode: 'entrega', notes: 'Sem cebola & bem assada',
  address: { cep: '89000-000', street: 'Rua das Flores', number: '120', complement: 'Ap 3', district: 'Centro', city: 'Blumenau', state: 'SC' },
};

describe('mensagem do WhatsApp', () => {
  it('contém todos os dados do pedido', () => {
    const msg = buildOrderMessage({ orderNumber: 'FC-0112-1234', customer, pizzas: [pizza], payment: 'pix' });
    for (const part of ['Ana Souza', '(47) 99999-0000', 'FC-0112-1234', 'Entrega', 'Rua das Flores, 120', 'Centro — Blumenau/SC', 'Média', 'Fina', 'catupiry', 'Tomate tradicional', 'Pepperoni ×2', 'Mussarela ×1', 'R$ 44,00', 'Entrega: R$ 6,00', 'Total do pedido: R$ 50,00', 'Pix', 'simulado', 'Sem cebola']) {
      expect(msg).toContain(part);
    }
  });

  it('omite endereço na retirada', () => {
    const msg = buildOrderMessage({ orderNumber: 'X', customer: { ...customer, mode: 'retirada' }, pizzas: [pizza], payment: 'na-entrega' });
    expect(msg).toContain('Retirada');
    expect(msg).toContain('Total do pedido: R$ 44,00');
    expect(msg).not.toContain('Rua das Flores');
  });

  it('gera link wa.me com texto codificado', () => {
    const url = buildWhatsAppUrl('Olá & tchau\nlinha 2 #1');
    expect(url).toBe('https://wa.me/5547996595940?text=Ol%C3%A1%20%26%20tchau%0Alinha%202%20%231');
  });
});
