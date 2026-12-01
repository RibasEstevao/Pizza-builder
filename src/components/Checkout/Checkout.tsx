import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { crustById, doughById, sizeById } from '../../data/sizes';
import { STORE } from '../../data/store';
import { useCart } from '../../hooks/useCart';
import { usePizzaSnapshot } from '../../hooks/usePizzaSnapshot';
import { useBuilder } from '../../store/builderStore';
import { useUi } from '../../store/uiStore';
import type { CustomerInfo, OrderRecord, PaymentMethod } from '../../types/order';
import type { PizzaConfig } from '../../types/pizza';
import { cepDigits, CepNotFoundError, lookupCep } from '../../utils/cep';
import { formatBRL, isValidPhone, maskCep, maskPhone } from '../../utils/format';
import { orderSummary, type PriceBreakdown } from '../../utils/pricing';
import { buildOrderMessage, buildWhatsAppUrl, generateOrderNumber } from '../../utils/whatsapp';
import { Dialog } from '../common/Dialog';
import { PaymentSimulation, type SimState } from '../PaymentSimulation/PaymentSimulation';
import s from './Checkout.module.css';

type Step = 'dados' | 'pagamento' | 'simulacao' | 'confirmado';

const STEPS = [
  { id: 'dados', label: 'Dados' },
  { id: 'pagamento', label: 'Pagamento' },
  { id: 'confirmado', label: 'Enviar' },
] as const;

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

const PAYMENTS: { id: PaymentMethod; title: string; text: string; demo: boolean }[] = [
  { id: 'pix', title: 'Pix', text: 'Aprovação na hora · QR Code', demo: true },
  { id: 'cartao', title: 'Cartão', text: 'Crédito ou débito', demo: true },
  { id: 'na-entrega', title: 'Pagamento na entrega', text: 'Dinheiro ou cartão com o entregador', demo: false },
];

export default function Checkout() {
  const openPanel = useUi((u) => u.openPanel);
  const { ready } = useCart();
  const lastOrder = useBuilder((st) => st.lastOrder);
  const [step, setStep] = useState<Step>('dados');
  const [customer, setCustomer] = useState<CustomerInfo>(() =>
    lastOrder ? { ...lastOrder.customer, address: { ...emptyCustomer().address, ...lastOrder.customer.address }, notes: '' } : emptyCustomer(),
  );
  // Endereço de um pedido anterior já vem "encontrado"; senão começa pedindo o CEP.
  const [cepStatus, setCepStatus] = useState<CepStatus>(() => (lastOrder?.customer.address.street && lastOrder.customer.address.city ? 'found' : 'idle'));
  /** Campos que vieram da busca (ficam resumidos num cartão em vez de inputs). */
  const [autoFields, setAutoFields] = useState(() => ({
    street: !!lastOrder?.customer.address.street,
    district: !!lastOrder?.customer.address.district,
  }));
  const lastLookup = useRef('');
  const [touched, setTouched] = useState(false);
  const [payment, setPayment] = useState<PaymentMethod>('pix');
  const [sim, setSim] = useState<SimState>('aguardando');
  const [order, setOrder] = useState<{ record: OrderRecord; message: string; url: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const errors = useMemo(() => validate(customer, cepStatus), [customer, cepStatus]);
  const pizzas = useMemo(() => ready.map((i) => i.pizza), [ready]);
  const sum = order ? order.record : orderSummary(pizzas, customer.mode);
  const close = () => openPanel('none');

  const set = <K extends keyof CustomerInfo>(k: K, v: CustomerInfo[K]) => setCustomer((c) => ({ ...c, [k]: v }));
  const setAddr = (k: keyof CustomerInfo['address'], v: string) => setCustomer((c) => ({ ...c, address: { ...c.address, [k]: v } }));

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
        setCustomer((c) => ({ ...c, address: { ...c.address, street: a.street, district: a.district, city: a.city, state: a.state } }));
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

  // Simulação: "processando" vira "aprovado" depois de um instante.
  useEffect(() => {
    if (sim !== 'processando') return;
    const t = window.setTimeout(() => setSim('aprovado'), 1400);
    return () => window.clearTimeout(t);
  }, [sim]);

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

  const useCepAgain = () => {
    lastLookup.current = '';
    setCepStatus('idle');
    window.setTimeout(() => document.getElementById('c-cep')?.focus(), 30);
  };

  const submitData = (e?: React.FormEvent) => {
    e?.preventDefault();
    setTouched(true);
    if (Object.keys(errors).length) {
      window.setTimeout(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0);
      return;
    }
    setStep('pagamento');
  };

  /** Confirma o pedido demonstrativo e abre o WhatsApp (sempre a partir de um clique, para não ser bloqueado). */
  const confirmOrder = () => {
    const number = generateOrderNumber();
    const message = buildOrderMessage({ orderNumber: number, customer, pizzas, payment });
    const url = buildWhatsAppUrl(message);
    const totals = orderSummary(pizzas, customer.mode);
    const record: OrderRecord = {
      number,
      createdAt: new Date().toISOString(),
      customer,
      payment,
      paymentSimulated: true,
      pizzaIds: pizzas.map((p) => p.id),
      ...totals,
    };
    useBuilder.getState().completeOrder(record);
    setOrder({ record, message, url });
    setStep('confirmado');
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const choosePayment = () => {
    if (payment === 'na-entrega') confirmOrder();
    else {
      setSim('aguardando');
      setStep('simulacao');
    }
  };

  const stepIndex = step === 'simulacao' ? 1 : STEPS.findIndex((x) => x.id === step);
  const fieldErr = (k: keyof Errors) => (touched ? errors[k] : undefined);
  const back = () => {
    if (step === 'pagamento') setStep('dados');
    else if (step === 'simulacao') setStep('pagamento');
    else close();
  };

  // ---------------- barra inferior (ação principal de cada etapa) ----------------
  let cta: React.ReactNode = null;
  if (step === 'dados')
    cta = (
      <button type="submit" form="checkout-form" className="btn btn-primary btn-split btn-block">
        <span>Continuar para pagamento</span>
        <span aria-hidden="true">→</span>
      </button>
    );
  else if (step === 'pagamento')
    cta =
      payment === 'na-entrega' ? (
        <button type="button" className="btn btn-green btn-split btn-block" onClick={choosePayment}>
          <span>Confirmar pedido e abrir WhatsApp</span>
          <span aria-hidden="true">→</span>
        </button>
      ) : (
        <button type="button" className="btn btn-primary btn-split btn-block" onClick={choosePayment}>
          <span>Continuar com {payment === 'pix' ? 'Pix' : 'cartão'}</span>
          <span aria-hidden="true">→</span>
        </button>
      );
  else if (step === 'simulacao')
    cta =
      sim === 'aprovado' ? (
        <button type="button" className="btn btn-green btn-split btn-block" onClick={confirmOrder}>
          <span>Confirmar pedido e abrir WhatsApp</span>
          <span aria-hidden="true">→</span>
        </button>
      ) : (
        <button type="button" className="btn btn-primary btn-split btn-block" onClick={() => setSim('processando')} disabled={sim === 'processando'}>
          <span>{sim === 'processando' ? 'Processando…' : 'Simular pagamento'}</span>
          <span aria-hidden="true">→</span>
        </button>
      );

  return (
    <Dialog open onClose={close} labelledBy="checkout-title" variant="page">
      <header className={s.bar}>
        <button type="button" className={s.brand} onClick={close} title="Voltar ao montador">
          <span className={s.dot} aria-hidden="true" />
          {STORE.name}
          <span className={`lb ${s.barTag}`}>· Finalizar pedido</span>
        </button>
        <ol className={s.steps} aria-label="Etapas">
          {STEPS.map((st, i) => {
            const done = i < stepIndex;
            return (
              <li key={st.id} className={`${done ? s.stepDone : ''} ${i === stepIndex ? s.stepOn : ''}`} aria-current={i === stepIndex ? 'step' : undefined}>
                <span className={s.stepDot}>{done ? '✓' : i + 1}</span>
                <span className={s.stepLabel}>{st.label}</span>
              </li>
            );
          })}
        </ol>
      </header>

      <div className={s.scroller}>
        <div className={s.content}>
          <main className={s.main}>
            {step !== 'dados' && step !== 'confirmado' && (
              <button type="button" className={s.back} onClick={back}>
                ← Voltar
              </button>
            )}

            {step === 'dados' && (
              <form id="checkout-form" onSubmit={submitData} noValidate className={s.form}>
                <h1 id="checkout-title" className={`display ${s.h1}`}>
                  Seus dados
                </h1>
                <div className={s.grid2}>
                  <Field label="Nome" error={fieldErr('name')} id="c-name">
                    <input id="c-name" data-autofocus autoComplete="name" value={customer.name} onChange={(e) => set('name', e.target.value)} aria-invalid={!!fieldErr('name')} aria-describedby="c-name-err" />
                  </Field>
                  <Field label="Telefone (WhatsApp)" error={fieldErr('phone')} id="c-phone">
                    <input id="c-phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(47) 99999-9999" value={customer.phone} onChange={(e) => set('phone', maskPhone(e.target.value))} aria-invalid={!!fieldErr('phone')} aria-describedby="c-phone-err" />
                  </Field>
                </div>

                <fieldset className={s.seg}>
                  <legend className="sr-only">Como prefere receber?</legend>
                  {(['entrega', 'retirada'] as const).map((m) => (
                    <label key={m} className={`${s.segItem} ${customer.mode === m ? s.segOn : ''}`}>
                      <input type="radio" name="mode" value={m} checked={customer.mode === m} onChange={() => set('mode', m)} className="sr-only" />
                      {m === 'entrega' ? 'Entrega' : 'Retirada'}
                    </label>
                  ))}
                </fieldset>

                {customer.mode === 'retirada' && <p className={s.hint}>Você retira no balcão da {STORE.name}. Sem taxa de entrega.</p>}

                {customer.mode === 'entrega' &&
                  (cepStatus === 'manual' ? (
                    <div className={s.address}>
                      <Field label="Rua" error={fieldErr('street')} id="c-street">
                        <input id="c-street" autoComplete="address-line1" value={customer.address.street} onChange={(e) => setAddr('street', e.target.value)} aria-invalid={!!fieldErr('street')} aria-describedby="c-street-err" />
                      </Field>
                      <div className={s.gridCity}>
                        <Field label="Bairro" error={fieldErr('district')} id="c-district">
                          <input id="c-district" value={customer.address.district} onChange={(e) => setAddr('district', e.target.value)} aria-invalid={!!fieldErr('district')} aria-describedby="c-district-err" />
                        </Field>
                        <Field label="Cidade" error={fieldErr('city')} id="c-city">
                          <input id="c-city" autoComplete="address-level2" value={customer.address.city} onChange={(e) => setAddr('city', e.target.value)} aria-invalid={!!fieldErr('city')} aria-describedby="c-city-err" />
                        </Field>
                        <Field label="UF" id="c-uf">
                          <input id="c-uf" autoComplete="address-level1" maxLength={2} value={customer.address.state} onChange={(e) => setAddr('state', e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} />
                        </Field>
                      </div>
                      <NumberComplement customer={customer} setAddr={setAddr} err={fieldErr('number')} />
                      <button type="button" className={s.link} onClick={useCepAgain}>
                        Tenho o CEP
                      </button>
                    </div>
                  ) : (
                    <div className={s.address}>
                      <div className={`${s.field} ${cepStatus === 'notfound' || fieldErr('cep') ? s.invalid : ''}`}>
                        <div className={s.labelRow}>
                          <label htmlFor="c-cep" className="lb">
                            CEP
                          </label>
                          <button type="button" className={s.link} onClick={fillManually}>
                            Não sei meu CEP
                          </button>
                        </div>
                        <div className={s.inputWrap}>
                          <input
                            id="c-cep"
                            className="mono"
                            inputMode="numeric"
                            autoComplete="postal-code"
                            placeholder="00000-000"
                            value={customer.address.cep}
                            onChange={(e) => onCepChange(e.target.value)}
                            aria-invalid={cepStatus === 'notfound' || !!fieldErr('cep')}
                            aria-describedby="c-cep-err"
                          />
                          <span className={s.adorn} aria-hidden="true">
                            {cepStatus === 'loading' && <span className={s.spinner} />}
                            {cepStatus === 'found' && <span className={s.okIcon}>✓</span>}
                            {cepStatus === 'notfound' && <span className={s.errIcon}>!</span>}
                          </span>
                        </div>
                        <span id="c-cep-err" className={s.error} aria-live="polite">
                          {cepStatus === 'notfound'
                            ? 'CEP não encontrado. Confira os números ou toque em “Não sei meu CEP” para preencher o endereço.'
                            : cepStatus === 'error'
                              ? 'Não conseguimos buscar o CEP agora. Toque em “Não sei meu CEP” para preencher o endereço.'
                              : cepStatus === 'loading'
                                ? ''
                                : fieldErr('cep')}
                        </span>
                        {cepStatus === 'idle' && !fieldErr('cep') && <span className={s.hint}>Digite o CEP e preenchemos rua, bairro e cidade.</span>}
                        {cepStatus === 'loading' && <span className={s.hint}>Buscando endereço…</span>}
                      </div>

                      {cepStatus === 'found' && (
                        <>
                          <div className={s.addrCard}>
                            <span>
                              <strong>{(autoFields.street && customer.address.street) || 'Endereço encontrado'}</strong>
                              <small>
                                {[autoFields.district && customer.address.district, [customer.address.city, customer.address.state].filter(Boolean).join('/')].filter(Boolean).join(' · ')}
                              </small>
                            </span>
                            <button type="button" className={s.link} onClick={fillManually}>
                              Alterar
                            </button>
                          </div>
                          {(!autoFields.street || !autoFields.district) && (
                            <div className={s.grid2}>
                              {!autoFields.street && (
                                <Field label="Rua" error={fieldErr('street')} id="c-street">
                                  <input id="c-street" autoComplete="address-line1" value={customer.address.street} onChange={(e) => setAddr('street', e.target.value)} aria-invalid={!!fieldErr('street')} aria-describedby="c-street-err" />
                                </Field>
                              )}
                              {!autoFields.district && (
                                <Field label="Bairro" error={fieldErr('district')} id="c-district">
                                  <input id="c-district" value={customer.address.district} onChange={(e) => setAddr('district', e.target.value)} aria-invalid={!!fieldErr('district')} aria-describedby="c-district-err" />
                                </Field>
                              )}
                            </div>
                          )}
                          <NumberComplement customer={customer} setAddr={setAddr} err={fieldErr('number')} />
                        </>
                      )}
                    </div>
                  ))}

                <Field label="Observações (opcional)" id="c-notes">
                  <textarea id="c-notes" rows={2} placeholder="Ex.: sem orégano, interfone quebrado…" value={customer.notes} onChange={(e) => set('notes', e.target.value)} maxLength={300} />
                </Field>
              </form>
            )}

            {step === 'pagamento' && (
              <div className={s.form}>
                <h1 id="checkout-title" className={`display ${s.h1}`}>
                  Pagamento
                </h1>
                <p className="note">Esta é uma demonstração. Nenhum pagamento real é processado e nada será cobrado.</p>
                <fieldset className={s.payments}>
                  <legend className="sr-only">Forma de pagamento</legend>
                  {PAYMENTS.map((p) => (
                    <label key={p.id} className={`${s.pay} ${payment === p.id ? s.payOn : ''}`}>
                      <input type="radio" name="payment" value={p.id} checked={payment === p.id} onChange={() => setPayment(p.id)} data-autofocus={payment === p.id ? '' : undefined} />
                      <span className={s.payText}>
                        <b>{p.title}</b>
                        <small>{p.text}</small>
                      </span>
                      {p.demo && <span className="stt stt-demo">Demonstração</span>}
                    </label>
                  ))}
                </fieldset>
              </div>
            )}

            {step === 'simulacao' && (payment === 'pix' || payment === 'cartao') && (
              <div className={s.form}>
                <h1 id="checkout-title" className={`display ${s.h1}`}>
                  {payment === 'pix' ? 'Pague com Pix' : 'Pague com cartão'}
                </h1>
                <p className="note">
                  {payment === 'pix'
                    ? 'Simulação. Nada é cobrado — este QR Code é ilustrativo e não funciona em apps de banco.'
                    : 'Simulação. Nada é cobrado — nenhum dado de cartão é pedido nesta demonstração.'}
                </p>
                <PaymentSimulation method={payment} amount={sum.total} state={sim} />
              </div>
            )}

            {step === 'confirmado' && order && (
              <div className={s.form}>
                <div className={s.check} aria-hidden="true">
                  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                </div>
                <h1 id="checkout-title" className={`display ${s.h1}`}>
                  Pedido #{order.record.number}
                </h1>
                <p className={s.lead}>
                  Quase lá! A pizzaria <strong>só recebe o pedido quando você tocar em Enviar</strong> no WhatsApp. Confira a mensagem e envie.
                </p>
                <p className="note">
                  Seu pedido ainda não foi enviado.
                  {order.record.payment !== 'na-entrega' ? ' O pagamento foi só uma simulação — nada foi cobrado.' : ' Pagamento na entrega.'}
                </p>
                <a className="btn btn-green btn-block" href={order.url} target="_blank" rel="noopener noreferrer">
                  Abrir WhatsApp novamente
                </a>
                <button
                  type="button"
                  className="btn btn-block"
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
                <button
                  type="button"
                  className={`btn btn-ghost ${s.newOrder}`}
                  onClick={() => {
                    useBuilder.getState().startNewOrder();
                    close();
                    useUi.getState().showToast('Novo pedido iniciado. Bom apetite!');
                  }}
                >
                  Fazer novo pedido
                </button>
                <details className={s.preview}>
                  <summary>Ver mensagem do pedido</summary>
                  <pre>{order.message}</pre>
                </details>
              </div>
            )}
          </main>

          <OrderSide pizzas={ready} subtotal={sum.subtotal} delivery={sum.delivery} total={sum.total} pickup={customer.mode === 'retirada'} />
        </div>
      </div>

      {cta && (
        <footer className={s.ctaBar}>
          <div className={s.ctaInner}>{cta}</div>
        </footer>
      )}
    </Dialog>
  );
}

function NumberComplement({
  customer,
  setAddr,
  err,
}: {
  customer: CustomerInfo;
  setAddr: (k: keyof CustomerInfo['address'], v: string) => void;
  err?: string;
}) {
  return (
    <div className={s.gridNum}>
      <Field label="Número" error={err} id="c-number">
        <input id="c-number" inputMode="numeric" value={customer.address.number} onChange={(e) => setAddr('number', e.target.value)} aria-invalid={!!err} aria-describedby="c-number-err" />
      </Field>
      <Field label="Complemento" id="c-comp">
        <input id="c-comp" autoComplete="address-line2" placeholder="Apto, bloco (opcional)" value={customer.address.complement} onChange={(e) => setAddr('complement', e.target.value)} />
      </Field>
    </div>
  );
}

/** "Seu pedido": lateral no desktop, resumo recolhível no topo do celular. */
function OrderSide({
  pizzas,
  subtotal,
  delivery,
  total,
  pickup,
}: {
  pizzas: { pizza: PizzaConfig; index: number; price: PriceBreakdown }[];
  subtotal: number;
  delivery: number;
  total: number;
  pickup: boolean;
}) {
  const body = (
    <>
      <ul className={s.sideList}>
        {pizzas.map(({ pizza, index, price }) => (
          <SideItem key={pizza.id} pizza={pizza} index={index} price={price} />
        ))}
      </ul>
      <dl className={`mono ${s.sideSums}`}>
        <div>
          <dt>Subtotal</dt>
          <dd>{formatBRL(subtotal)}</dd>
        </div>
        <div>
          <dt>{pickup ? 'Retirada' : 'Entrega'}</dt>
          <dd>{delivery ? formatBRL(delivery) : 'Grátis'}</dd>
        </div>
      </dl>
      <div className={s.sideTotal}>
        <b>Total</b>
        <strong className="display">{formatBRL(total)}</strong>
      </div>
    </>
  );
  return (
    <>
      <aside className={s.side} aria-label="Seu pedido">
        <h2 className={`display ${s.sideTitle}`}>Seu pedido</h2>
        {body}
      </aside>
      <details className={s.sideMobile}>
        <summary>
          <span>
            <b>Resumo</b> · {pizzas.length} {pizzas.length === 1 ? 'pizza' : 'pizzas'}
          </span>
          <span className="mono">{formatBRL(total)}</span>
        </summary>
        <div className={s.sideMobileBody}>{body}</div>
      </details>
    </>
  );
}

const SideItem = memo(function SideItem({ pizza, index, price }: { pizza: PizzaConfig; index: number; price: PriceBreakdown }) {
  const snap = usePizzaSnapshot(pizza, 96);
  const size = sizeById(pizza.sizeId)!;
  return (
    <li>
      {snap ? <img src={snap} alt="" width={48} height={48} /> : <span className={s.sidePh} />}
      <span className={s.sideInfo}>
        <b>Pizza {index + 1}</b>
        <small>
          {size.name} {size.diameterCm} cm · {doughById(pizza.doughId)?.name} · Borda {crustById(pizza.crustId)?.name.replace('Recheada com ', '').toLowerCase()}
        </small>
      </span>
      <span className="mono">{formatBRL(price.total)}</span>
    </li>
  );
});

function Field({ label, id, error, children }: { label: string; id: string; error?: string; children: React.ReactNode }) {
  return (
    <div className={`${s.field} ${error ? s.invalid : ''}`}>
      <label htmlFor={id} className="lb">
        {label}
      </label>
      {children}
      <span id={`${id}-err`} className={s.error} aria-live="polite">
        {error}
      </span>
    </div>
  );
}
