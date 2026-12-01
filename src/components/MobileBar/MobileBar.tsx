import { sizeById } from '../../data/sizes';
import { useActivePizza } from '../../hooks/usePizzaBuilder';
import { useCart } from '../../hooks/useCart';
import { useUi } from '../../store/uiStore';
import { formatBRL } from '../../utils/format';
import s from './MobileBar.module.css';

/** Barra fixa no celular: preço sempre visível e ação principal ao alcance do polegar. */
export function MobileBar() {
  const { pizza, price } = useActivePizza();
  const { readyCount } = useCart();
  const baking = useUi((u) => u.baking);
  const ui = useUi.getState;
  const baked = pizza.status === 'baked' && !baking;
  const size = sizeById(pizza.sizeId)!;

  return (
    <div className={s.bar}>
      <div className={s.info}>
        <strong className={`display ${s.price}`}>{formatBRL(price.total)}</strong>
        <span className={`mono ${s.label}`}>
          {size.name} · {size.diameterCm} cm
        </span>
      </div>
      <button type="button" className={`btn ${s.cart}`} onClick={() => ui().openPanel('cart')} aria-label={`Ver pedido (${readyCount} prontas)`}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M5 8h14l-1.3 11.2a1 1 0 0 1-1 .8H7.3a1 1 0 0 1-1-.8L5 8Z" />
          <path d="M9 8V6a3 3 0 0 1 6 0v2" />
        </svg>
        <span className={s.badge}>{readyCount}</span>
      </button>
      {baked ? (
        <button type="button" className={`btn btn-primary ${s.cta}`} onClick={() => ui().openPanel('cart')} disabled={baking}>
          Fechar pedido
        </button>
      ) : (
        <button type="button" className={`btn btn-primary ${s.cta}`} onClick={() => ui().requestBake()} disabled={baking || price.toppings.length === 0}>
          {baking ? 'Assando…' : 'Finalizar pizza'}
        </button>
      )}
    </div>
  );
}
