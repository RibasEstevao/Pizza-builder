import { useEffect, useMemo, useState } from 'react';
import { createRng } from '../../engine/random';
import { formatBRL } from '../../utils/format';
import { WhatsIcon } from '../Checkout/Checkout';
import s from './PaymentSimulation.module.css';

type State = 'aguardando' | 'processando' | 'aprovado';

/**
 * SIMULAÇÃO DE PAGAMENTO — protótipo.
 * Não gera cobrança, não pede dados bancários nem de cartão.
 */
export function PaymentSimulation({ method, amount, onConfirm }: { method: 'pix' | 'cartao'; amount: number; onConfirm: () => void }) {
  const [state, setState] = useState<State>('aguardando');

  useEffect(() => {
    if (state !== 'processando') return;
    const t = window.setTimeout(() => setState('aprovado'), 1400);
    return () => window.clearTimeout(t);
  }, [state]);

  return (
    <div className={s.wrap}>
      <div className={s.banner}>
        <strong>SIMULAÇÃO</strong> — ambiente de demonstração. Nenhum valor será cobrado.
      </div>

      <div className={s.card}>
        {method === 'pix' ? <FakeQr /> : <FakeCard />}
        <div className={s.info}>
          <span className={s.method}>{method === 'pix' ? 'Pix (demonstração)' : 'Cartão (demonstração)'}</span>
          <span className={s.amount}>{formatBRL(amount)}</span>
          <p className={s.text}>
            {method === 'pix'
              ? 'Este QR Code é ilustrativo e não pode ser pago. Use o botão abaixo para simular a confirmação.'
              : 'Nenhum dado de cartão é solicitado nesta demonstração. Use o botão abaixo para simular a aprovação.'}
          </p>
        </div>
      </div>

      <div className={s.status} role="status" aria-live="polite">
        {state === 'aguardando' && (
          <button type="button" className="btn btn-primary" onClick={() => setState('processando')} data-autofocus>
            Simular {method === 'pix' ? 'pagamento via Pix' : 'aprovação do cartão'}
          </button>
        )}
        {state === 'processando' && (
          <span className={s.processing}>
            <span className={s.spinner} aria-hidden="true" /> Processando simulação…
          </span>
        )}
        {state === 'aprovado' && (
          <>
            <span className={s.ok}>✓ Aprovado (simulação) — nenhum valor foi cobrado.</span>
            <button type="button" className={`btn btn-primary ${s.wa}`} onClick={onConfirm}>
              <WhatsIcon /> Confirmar pedido e abrir WhatsApp
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/** QR Code falso (padrão aleatório) com marca d'água de demonstração. */
function FakeQr() {
  const cells = useMemo(() => {
    const rng = createRng(20251);
    const n = 25;
    const out: [number, number][] = [];
    const finder = (x: number, y: number) =>
      [
        [0, 0],
        [n - 7, 0],
        [0, n - 7],
      ].some(([fx, fy]) => x >= fx && x < fx + 7 && y >= fy && y < fy + 7);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!finder(x, y) && rng() > 0.52) out.push([x, y]);
    return out;
  }, []);
  const finder = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width={7} height={7} fill="#151413" />
      <rect x={x + 1} y={y + 1} width={5} height={5} fill="#fff" />
      <rect x={x + 2} y={y + 2} width={3} height={3} fill="#151413" />
    </g>
  );
  return (
    <div className={s.qr} aria-label="QR Code ilustrativo, não pagável" role="img">
      <svg viewBox="-1 -1 27 27" width="150" height="150" shapeRendering="crispEdges">
        <rect x={-1} y={-1} width={27} height={27} fill="#fff" />
        {cells.map(([x, y]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#151413" />
        ))}
        {finder(0, 0)}
        {finder(18, 0)}
        {finder(0, 18)}
      </svg>
      <span className={s.watermark}>DEMO</span>
    </div>
  );
}

function FakeCard() {
  return (
    <div className={s.fakeCard} role="img" aria-label="Cartão ilustrativo">
      <span className={s.chip} />
      <span className={s.cardNum}>•••• •••• •••• DEMO</span>
      <span className={s.cardName}>SIMULAÇÃO</span>
    </div>
  );
}
