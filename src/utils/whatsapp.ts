import { crustById, doughById, sizeById } from '../data/sizes';
import { sauceById } from '../data/sauces';
import { STORE } from '../data/store';
import type { PizzaConfig } from '../types/pizza';
import type { CustomerInfo, PaymentMethod } from '../types/order';
import { formatBRL } from './format';
import { orderSummary, pricePizza } from './pricing';

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  pix: 'Pix (pagamento simulado — protótipo)',
  cartao: 'Cartão (pagamento simulado — protótipo)',
  'na-entrega': 'Pagamento na entrega',
};

export interface OrderMessageInput {
  orderNumber: string;
  customer: CustomerInfo;
  pizzas: PizzaConfig[];
  payment: PaymentMethod;
}

export function buildOrderMessage({ orderNumber, customer, pizzas, payment }: OrderMessageInput): string {
  const lines: string[] = [];
  const isPickup = customer.mode === 'retirada';
  const a = customer.address;

  lines.push(`*Novo pedido — ${STORE.name}*`);
  lines.push(`Pedido: *${orderNumber}*`);
  lines.push('');
  lines.push(`*Cliente:* ${customer.name.trim()}`);
  lines.push(`*Telefone:* ${customer.phone.trim()}`);
  lines.push(`*Modalidade:* ${isPickup ? 'Retirada no balcão' : 'Entrega'}`);
  if (!isPickup) {
    const street = [a.street.trim(), a.number.trim()].filter(Boolean).join(', ');
    const extra = a.complement.trim() ? ` — ${a.complement.trim()}` : '';
    lines.push(`*Endereço:* ${street}${extra}`);
    const city = [a.city.trim(), a.state?.trim()].filter(Boolean).join('/');
    lines.push(`${[a.district.trim(), city].filter(Boolean).join(' — ')}${a.cep.trim() ? ` · CEP ${a.cep.trim()}` : ''}`);
  }
  lines.push('');

  pizzas.forEach((pizza, i) => {
    const price = pricePizza(pizza);
    const size = sizeById(pizza.sizeId);
    lines.push(`*Pizza ${i + 1}* — ${size?.name} (${size?.diameterCm} cm)`);
    lines.push(`• Massa: ${doughById(pizza.doughId)?.name}`);
    lines.push(`• Borda: ${crustById(pizza.crustId)?.name}`);
    lines.push(`• Molho: ${sauceById(pizza.sauceId)?.name ?? 'Sem molho'}`);
    if (price.toppings.length) {
      lines.push('• Ingredientes:');
      for (const t of price.toppings) lines.push(`   - ${t.name} ×${t.portions} (${formatBRL(t.total)})`);
    } else {
      lines.push('• Ingredientes: só queijo da casa');
    }
    lines.push(`• Valor: *${formatBRL(price.total)}*`);
    lines.push('');
  });

  const sum = orderSummary(pizzas, customer.mode);
  lines.push(`Subtotal: ${formatBRL(sum.subtotal)}`);
  lines.push(`${isPickup ? 'Retirada' : 'Entrega'}: ${sum.delivery ? formatBRL(sum.delivery) : 'grátis'}`);
  lines.push(`*Total do pedido: ${formatBRL(sum.total)}*`);
  lines.push(`*Pagamento:* ${PAYMENT_LABEL[payment]}`);
  if (customer.notes.trim()) lines.push(`*Observações:* ${customer.notes.trim()}`);
  lines.push('');
  lines.push('_Pedido montado no configurador online. Aguardo a confirmação da pizzaria._');
  return lines.join('\n');
}

export function buildWhatsAppUrl(message: string, phone: string = STORE.whatsapp): string {
  return `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
}

/** Número curto e fácil de ditar por telefone, ex.: FD-2048. */
export function generateOrderNumber(): string {
  return `FD-${Math.floor(1000 + Math.random() * 9000)}`;
}
