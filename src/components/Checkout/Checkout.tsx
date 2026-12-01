import { useEffect, useMemo, useRef, useState } from 'react';
import { sizeById } from '../../data/sizes';
import { STORE } from '../../data/store';
import { useCart } from '../../hooks/useCart';
import { useBuilder } from '../../store/builderStore';
import { useUi } from '../../store/uiStore';
import type { CustomerInfo, OrderRecord, PaymentMethod } from '../../types/order';
import { cepDigits, CepNotFoundError, lookupCep } from '../../utils/cep';
import { formatBRL, isValidPhone, maskCep, maskPhone } from '../../utils/format';
import { buildOrderMessage, buildWhatsAppUrl, generateOrderNumber } from '../../utils/whatsapp';
import { CloseButton, Dialog } from '../common/Dialog';
import { PaymentSimulation } from '../PaymentSimulation/PaymentSimulation';
import s from './Checkout.module.css';

type Step = 'dados' | 'pagamento' | 'simulacao' | 'confirmado';

const STEPS: { id: Step; label: string }[] = [
  { id: 'dados', label: 'Seus dados' },
  { id: 'pagamento', label: 'Pagamento' },
  { id: 'confirmado', label: 'Confirmação' },
];

const emptyCustomer = (): CustomerInfo => ({
  name: '',
  phone: '',
  mode: 'entrega',
  notes: '',
  address: { cep: '', street: '', number: '', complement: '', district: '', city: '', state: '' },
});

type Errors = Partial<Record<'name' | 'phone' | 'cep' | 'street' | 'number' | 'district' | 'city', string>>;

/** Situação da busca do CEP. "manual" = cliente preenche tudo à mão. */
type CepStatus = 'idle' | 'loading' | 'found' | 'notfound' | 'error' | 'manual';

function validate(c: CustomerInfo, cepStatus: CepStatus): Errors {
  const e: Errors = {};
  if (c.name.trim().length < 2) e.name = 'Informe seu nome.';
  if (!isValidPhone(c.phone)) e.phone = 'Informe um telefone com DDD.';
  if (c.mode === 'entrega') {
    if (cepStatus === 'idle' || cepStatus === 'loading') {
      e.cep = cepDigits(c.address.cep).length === 8 ? 'Aguarde a busca do CEP.' : 'Informe o CEP de entrega.';
      return e;
    }
    if (!c.address.street.trim()) e.street = 'Informe a rua.';
    if (!c.address.number.trim()) e.number = 'Nº obrigatório.';
    if (!c.address.district.trim()) e.district = 'Informe o bairro.';
    if (!c.address.city.trim()) e.city = 'Informe a cidade.';
  }
  return e;
}

const PAYMENTS: { id: PaymentMethod; title: string; text: string }[] = [
  { id: 'pix', title: 'Pix', text: 'Simulação de QR Code — nenhum valor é cobrado.' },
  { id: 'cartao', title: 'Cartão', text: 'Simulação de aprovação — nenhum dado de cartão é pedido.' },
  { id: 'na-entrega', title: 'Pagamento na entrega', text: 'Você paga ao receber ou retirar a pizza.' },
];

export default function Checkout() {
  const openPanel = useUi((u) => u.openPanel);
  const { ready, total } = useCart();
  const lastOrder = useBuilder((st) => st.lastOrder);
  const [step, setStep] = useState<Step>('dados');
  const [customer, setCustomer] = useState<CustomerInfo>(() =>
    lastOrder ? { ...lastOrder.customer, address: { ...emptyCustomer().address, ...lastOrder.customer.address }, notes: '' } : emptyCustomer(),
  );
  // Endereço de um pedido anterior já vem "encontrado"; senão começa pedindo o CEP.
  const [cepStatus, setCepStatus] = useState<CepStatus>(() => (lastOrder?.customer.address.street && lastOrder.customer.address.city ? 'found' : 'idle'));
  /** Campos que vieram da busca (ficam resumidos num cartão em vez de inputs). */
  const [autoFields, setAutoFields] = useState<{ street: boolean; district: boolean }>(() => ({
    street: !!lastOrder?.customer.address.street,
    district: !!lastOrder?.customer.address.district,
  }));
  const lastLookup = useRef('');
  const [touched, setTouched] = useState(false);
  const [payment, setPayment] = useState<PaymentMethod>('pix');
  const [order, setOrder] = useState<{ record: OrderRecord; message: string; url: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const errors = useMemo(() => validate(customer, cepStatus), [customer, cepStatus]);

  // Busca automática assim que o CEP tem 8 dígitos.
  const cep = cepDigits(customer.address.cep);
  const manual = cepStatus === 'manual';
  useEffect(() => {
    if (manual || cep.length !== 8 || cep === lastLookup.current) return;
    lastLookup.current = cep;
    const ctrl = new AbortController();
    setCepStatus('loading');
    lookupCep(cep, ctrl.signal)
      .then((a) => {
        setCustomer((c) => ({
          ...c,
          address: { ...c.address, street: a.street, district: a.district, city: a.city, state: a.state },
        }));
        setAutoFields({ street: !!a.street, district: !!a.district });
        setCepStatus('found');
        // Leva o cliente direto ao que falta: rua (CEP geral) ou número.
        window.setTimeout(() => document.getElementById(a.street ? 'c-number' : 'c-street')?.focus(), 30);
      })
      .catch((err) => {
        if (ctrl.signal.aborted) return;
        setAutoFields({ street: false, district: false });
        setCepStatus(err instanceof CepNotFoundError ? 'notfound' : 'error');
      });
    return () => ctrl.abort();
  }, [cep, manual]);

  const onCepChange = (value: string) => {
    const masked = maskCep(value);
    setAddr('cep', masked);
    if (cepDigits(masked).length < 8 && cepStatus !== 'manual') {
      lastLookup.current = '';
      setCepStatus('idle');
    }
  };

  const fillManually = () => {
    setAutoFields({ street: false, district: false });
    setCepStatus('manual');
    window.setTimeout(() => document.getElementById('c-street')?.focus(), 30);
  };
  const close = () => openPanel('none');

  const set = <K extends keyof CustomerInfo>(k: K, v: CustomerInfo[K]) => setCustomer((c) => ({ ...c, [k]: v }));
  const setAddr = (k: keyof CustomerInfo['address'], v: string) => setCustomer((c) => ({ ...c, address: { ...c.address, [k]: v } }));

  const submitData = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (Object.keys(errors).length) {
      const first = document.querySelector<HTMLElement>('[aria-invalid="true"]');
      first?.focus();
      return;
    }
    setStep('pagamento');
  };

  /** Confirma o pedido demonstrativo e abre o WhatsApp (sempre a partir de um clique, para não ser bloqueado). */
  const confirmOrder = () => {
    const number = generateOrderNumber();
    const pizzas = ready.map((i) => i.pizza);
    const message = buildOrderMessage({ orderNumber: number, customer, pizzas, payment });
    const url = buildWhatsAppUrl(message);
    const record: OrderRecord = {
      number,
      createdAt: new Date().toISOString(),
      customer,
      payment,
      paymentSimulated: true,
      pizzaIds: pizzas.map((p) => p.id),
      total,
    };
    useBuilder.getState().completeOrder(record);
    setOrder({ record, message, url });
    setStep('confirmado');
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const stepIndex = step === 'simulacao' ? 1 : STEPS.findIndex((x) => x.id === step);
  const fieldErr = (k: keyof Errors) => (touched ? errors[k] : undefined);

  return (
    <Dialog open onClose={close} labelledBy="checkout-title">
      <div className={s.head}>
        <div>
          <span className={`mono ${s.kicker}`}>Finalizar pedido</span>
          <h2 id="checkout-title" className={`display ${s.title}`}>
            Checkout
          </h2>
        </div>
        <ol className={s.steps} aria-label="Etapas">
          {STEPS.map((st, i) => (
            <li key={st.id} className={i === stepIndex ? s.stepOn : i < stepIndex ? s.stepDone : ''} aria-current={i === stepIndex ? 'step' : undefined}>
              <span>{i + 1}</span>
              {st.label}
            </li>
          ))}
        </ol>
        <CloseButton onClick={close} />
      </div>

      <div className={s.demo} role="note">
        <strong>Protótipo:</strong> nenhum pagamento real é processado. O pedido é enviado à pizzaria apenas quando você confirmar o envio da mensagem no WhatsApp.
      </div>

      <div className={s.body}>
        <div className={s.main}>
          {step === 'dados' && (
            <form id="checkout-form" onSubmit={submitData} noValidate className={s.form}>
              <div className={s.grid2}>
                <Field label="Nome" error={fieldErr('name')} id="c-name">
                  <input id="c-name" data-autofocus autoComplete="name" value={customer.name} onChange={(e) => set('name', e.target.value)} aria-invalid={!!fieldErr('name')} aria-describedby="c-name-err" />
                </Field>
                <Field label="Telefone (WhatsApp)" error={fieldErr('phone')} id="c-phone">
                  <input id="c-phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(47) 99999-9999" value={customer.phone} onChange={(e) => set('phone', maskPhone(e.target.value))} aria-invalid={!!fieldErr('phone')} aria-describedby="c-phone-err" />
                </Field>
              </div>

              <fieldset className={s.choices}>
                <legend>Como prefere receber?</legend>
                {(['entrega', 'retirada'] as const).map((m) => (
                  <label key={m} className={`${s.choice} ${customer.mode === m ? s.choiceOn : ''}`}>
                    <input type="radio" name="mode" value={m} checked={customer.mode === m} onChange={() => set('mode', m)} />
                    <span className={s.choiceTitle}>{m === 'entrega' ? 'Entrega' : 'Retirada no balcão'}</span>
                    <span className={s.choiceText}>{m === 'entrega' ? 'Levamos até você' : 'Você busca na pizzaria'}</span>
                  </label>
                ))}
              </fieldset>

              {customer.mode === 'entrega' && (
                <div className={s.address}>
                  <div className={s.cepRow}>
                    <Field label={cepStatus === 'manual' ? 'CEP (opcional)' : 'CEP'} error={fieldErr('cep')} id="c-cep">
                      <input
                        id="c-cep"
                        inputMode="numeric"
                        autoComplete="postal-code"
                        placeholder="00000-000"
                        value={customer.address.cep}
                        onChange={(e) => onCepChange(e.target.value)}
                        aria-invalid={!!fieldErr('cep')}
                        aria-describedby="c-cep-err c-cep-status"
                      />
                    </Field>
                    <p id="c-cep-status" className={s.cepStatus} aria-live="polite">
                      {cepStatus === 'idle' && (
                        <>
                          Digite o CEP e preenchemos rua, bairro e cidade.{' '}
                          <button type="button" className={s.linkBtn} onClick={fillManually}>
                            Não sei meu CEP
                          </button>
                        </>
                      )}
                      {cepStatus === 'loading' && (
                        <span className={s.loading}>
                          <span className={s.spinner} aria-hidden="true" /> Buscando endereço…
                        </span>
                      )}
                      {cepStatus === 'notfound' && <span className={s.warnText}>CEP não encontrado. Confira o número ou preencha o endereço abaixo.</span>}
                      {cepStatus === 'error' && <span className={s.warnText}>Não conseguimos buscar o CEP agora. Preencha o endereço abaixo.</span>}
                    </p>
                  </div>

                  {cepStatus === 'found' && (
                    <div className={s.addrCard}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" />
                        <circle cx="12" cy="9.5" r="2.5" />
                      </svg>
                      <span>
                        <strong>{[autoFields.street && customer.address.street, autoFields.district && customer.address.district].filter(Boolean).join(' · ') || 'Endereço encontrado'}</strong>
                        <small>{[customer.address.city, customer.address.state].filter(Boolean).join('/')}</small>
                      </span>
                      <button type="button" className={s.linkBtn} onClick={fillManually}>
                        Alterar
                      </button>
                    </div>
                  )}

                  {cepStatus !== 'idle' && cepStatus !== 'loading' && (
                    <>
                      {!autoFields.street && (
                        <Field label="Rua" error={fieldErr('street')} id="c-street">
                          <input id="c-street" autoComplete="address-line1" value={customer.address.street} onChange={(e) => setAddr('street', e.target.value)} aria-invalid={!!fieldErr('street')} aria-describedby="c-street-err" />
                        </Field>
                      )}
                      <div className={s.grid3}>
                        <Field label="Número" error={fieldErr('number')} id="c-number">
                          <input id="c-number" inputMode="numeric" value={customer.address.number} onChange={(e) => setAddr('number', e.target.value)} aria-invalid={!!fieldErr('number')} aria-describedby="c-number-err" />
                        </Field>
                        <Field label="Complemento (opcional)" id="c-comp" wide>
                          <input id="c-comp" autoComplete="address-line2" placeholder="Apto, bloco, referência" value={customer.address.complement} onChange={(e) => setAddr('complement', e.target.value)} />
                        </Field>
                      </div>
                      {(!autoFields.district || cepStatus !== 'found') && (
                        <div>
                          {!autoFields.district && (
                            <Field label="Bairro" error={fieldErr('district')} id="c-district">
                              <input id="c-district" value={customer.address.district} onChange={(e) => setAddr('district', e.target.value)} aria-invalid={!!fieldErr('district')} aria-describedby="c-district-err" />
                            </Field>
                          )}
                        </div>
                      )}
                      {cepStatus !== 'found' && (
                        <div className={s.grid3r}>
                          <Field label="Cidade" error={fieldErr('city')} id="c-city">
                            <input id="c-city" autoComplete="address-level2" value={customer.address.city} onChange={(e) => setAddr('city', e.target.value)} aria-invalid={!!fieldErr('city')} aria-describedby="c-city-err" />
                          </Field>
                          <Field label="UF" id="c-uf">
                            <input id="c-uf" autoComplete="address-level1" maxLength={2} value={customer.address.state} onChange={(e) => setAddr('state', e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} />
                          </Field>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              <Field label="Observações (opcional)" id="c-notes">
                <textarea id="c-notes" rows={2} placeholder="Ex.: sem orégano, interfone quebrado…" value={customer.notes} onChange={(e) => set('notes', e.target.value)} maxLength={300} />
              </Field>
            </form>
          )}

          {step === 'pagamento' && (
            <fieldset className={`${s.choices} ${s.payments}`}>
              <legend>Forma de pagamento</legend>
              {PAYMENTS.map((p) => (
                <label key={p.id} className={`${s.choice} ${payment === p.id ? s.choiceOn : ''}`}>
                  <input type="radio" name="payment" value={p.id} checked={payment === p.id} onChange={() => setPayment(p.id)} data-autofocus={payment === p.id ? '' : undefined} />
                  <span className={s.choiceTitle}>
                    {p.title}
                    {p.id !== 'na-entrega' && <span className={s.demoTag}>Demonstração</span>}
                  </span>
                  <span className={s.choiceText}>{p.text}</span>
                </label>
              ))}
            </fieldset>
          )}

          {step === 'simulacao' && (payment === 'pix' || payment === 'cartao') && (
            <PaymentSimulation method={payment} amount={total} onConfirm={confirmOrder} />
          )}

          {step === 'confirmado' && order && (
            <div className={s.done}>
              <div className={s.check} aria-hidden="true">
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </div>
              <h3 className={s.doneTitle}>Pedido {order.record.number} pronto para envio</h3>
              <p>
                Abrimos o WhatsApp da {STORE.name} ({STORE.whatsappDisplay}) com a mensagem do seu pedido.{' '}
                <strong>A pizzaria só recebe o pedido depois que você tocar em “Enviar” na conversa.</strong>
              </p>
              {order.record.payment !== 'na-entrega' ? (
                <p className={s.small}>O pagamento foi apenas simulado (protótipo) — nenhum valor foi cobrado.</p>
              ) : (
                <p className={s.small}>Pagamento registrado: na entrega.</p>
              )}
              <div className={s.doneActions}>
                <a className={`btn btn-primary ${s.wa}`} href={order.url} target="_blank" rel="noopener noreferrer">
                  <WhatsIcon /> Abrir WhatsApp novamente
                </a>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(order.message);
                      setCopied(true);
                    } catch {
                      setCopied(false);
                    }
                  }}
                >
                  {copied ? 'Mensagem copiada' : 'Copiar mensagem'}
                </button>
              </div>
              <details className={s.preview}>
                <summary>Ver mensagem enviada</summary>
                <pre>{order.message}</pre>
              </details>
            </div>
          )}
        </div>

        <aside className={s.side} aria-label="Resumo do pedido">
          <h3 className={s.sideTitle}>Resumo</h3>
          <ul className={s.sideList}>
            {ready.map(({ pizza, index, price }) => (
              <li key={pizza.id}>
                <span>
                  Pizza {index + 1} · {sizeById(pizza.sizeId)?.name}
                  <small>{price.toppings.map((t) => `${t.name} ×${t.portions}`).join(', ') || 'Sem ingredientes extras'}</small>
                </span>
                <strong>{formatBRL(price.total)}</strong>
              </li>
            ))}
          </ul>
          <div className={s.sideTotal}>
            <span>Total</span>
            <strong>{formatBRL(order?.record.total ?? total)}</strong>
          </div>
          {customer.mode === 'retirada' && <p className={s.small}>Retirada no balcão.</p>}
        </aside>
      </div>

      <div className={s.foot}>
        {step === 'dados' && (
          <>
            <button type="button" className="btn btn-outline" onClick={() => openPanel('cart')}>
              Voltar ao carrinho
            </button>
            <button type="submit" form="checkout-form" className="btn btn-primary">
              Continuar para pagamento
            </button>
          </>
        )}
        {step === 'pagamento' && (
          <>
            <button type="button" className="btn btn-outline" onClick={() => setStep('dados')}>
              Voltar
            </button>
            {payment === 'na-entrega' ? (
              <button type="button" className={`btn btn-primary ${s.wa}`} onClick={confirmOrder}>
                <WhatsIcon /> Confirmar e abrir WhatsApp
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={() => setStep('simulacao')}>
                Continuar para simulação
              </button>
            )}
          </>
        )}
        {step === 'simulacao' && (
          <button type="button" className="btn btn-outline" onClick={() => setStep('pagamento')}>
            Trocar forma de pagamento
          </button>
        )}
        {step === 'confirmado' && (
          <>
            <button type="button" className="btn btn-outline" onClick={close}>
              Fechar
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                useBuilder.getState().startNewOrder();
                close();
                useUi.getState().showToast('Novo pedido iniciado. Bom apetite!');
              }}
            >
              Fazer novo pedido
            </button>
          </>
        )}
      </div>
    </Dialog>
  );
}

function Field({ label, id, error, wide, children }: { label: string; id: string; error?: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={`${s.field} ${wide ? s.wide : ''} ${error ? s.invalid : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      <span id={`${id}-err`} className={s.error} aria-live="polite">
        {error}
      </span>
    </div>
  );
}

export const WhatsIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3a.4.4 0 0 0 0-.4l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.2c0-.2-.2-.2-.5-.4Z" />
  </svg>
);
