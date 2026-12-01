export type FulfillmentMode = 'entrega' | 'retirada';
export type PaymentMethod = 'pix' | 'cartao' | 'na-entrega';

export interface Address {
  cep: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  /** UF, ex.: SC */
  state: string;
}

export interface CustomerInfo {
  name: string;
  phone: string;
  mode: FulfillmentMode;
  address: Address;
  notes: string;
}

export interface OrderRecord {
  number: string;
  createdAt: string;
  customer: CustomerInfo;
  payment: PaymentMethod;
  /** Sempre true neste protótipo: nenhuma cobrança real acontece. */
  paymentSimulated: true;
  pizzaIds: string[];
  subtotal: number;
  delivery: number;
  total: number;
}
