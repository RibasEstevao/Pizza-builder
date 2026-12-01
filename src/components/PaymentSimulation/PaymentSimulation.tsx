import { useMemo } from 'react';
import { createRng } from '../../engine/random';
import { formatBRL } from '../../utils/format';
import s from './PaymentSimulation.module.css';

export type SimState = 'aguardando' | 'processando' | 'aprovado';

/**
 * SIMULAÇÃO DE PAGAMENTO — protótipo.
 * Não gera cobrança, não pede dados bancários nem de cartão.
 * O estado é controlado pelo checkout (o botão fica na barra inferior).
 */
export function PaymentSimulation({ method, amount, state }: { method: 'pix' | 'cartao'; amount: number; state: SimState }) {
  return (
    <div className={s.card}>
      {method === 'pix' ? <FakeQr /> : <FakeCard />}
      <div className={s.info}>
        <span className="lb">Valor</span>
        <span className={`display ${s.amount}`}>{formatBRL(amount)}</span>
        <span className={`mono ${s.code}`}>{method === 'pix' ? '00020126…DEMO-FORNO-0000' : '•••• •••• •••• DEMO'}</span>
        <p className={s.status} role="status" aria-live="polite">
          {state === 'aguardando' && 'Aguardando simulação. Toque no botão abaixo para fingir o pagamento.'}
          {state === 'processando' && (
            <span className={s.processing}>
              <span className={s.spinner} aria-hidden="true" /> Processando simulação…
            </span>
          )}
          {state === 'aprovado' && <span className={s.ok}>✓ Pagamento simulado com sucesso. Nenhum valor foi cobrado.</span>}
        </p>
      </div>
    </div>
  );
}

/** QR Code falso (padrão aleatório) com selo de demonstração. */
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
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!finder(x, y) && rng() > 0.5) out.push([x, y]);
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
      <svg viewBox="-1 -1 27 27" width="178" height="178" shapeRendering="crispEdges">
        <rect x={-1} y={-1} width={27} height={27} fill="#fff" />
        {cells.map(([x, y]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#2a2825" />
        ))}
        {finder(0, 0)}
        {finder(18, 0)}
        {finder(0, 18)}
      </svg>
      <span className={`display ${s.stamp}`}>Demo</span>
    </div>
  );
}

function FakeCard() {
  return (
    <div className={s.fakeCard} role="img" aria-label="Cartão ilustrativo">
      <span className={s.chip} />
      <span className={`mono ${s.cardNum}`}>•••• •••• •••• DEMO</span>
      <span className={s.cardName}>SIMULAÇÃO</span>
      <span className={`display ${s.stamp} ${s.stampCard}`}>Demo</span>
    </div>
  );
}
