import { useActiveIndex, useActivePizza } from '../../hooks/usePizzaBuilder';
import { useCart } from '../../hooks/useCart';
import { useUi } from '../../store/uiStore';
import { formatBRL } from '../../utils/format';
import s from './MobileBar.module.css';

/** Barra fixa no celular: preço sempre visível e ação principal ao alcance do polegar. */
export function MobileBar() {
  const { pizza, price } = useActivePizza();
  const index = useActiveIndex();
  const { readyCount, total } = useCart();
  const baking = useUi((u) => u.baking);
  const ui = useUi.getState;
  const baked = pizza.status === 'baked';

  return (
    <div className={s.bar}>
      <div className={s.info}>
        <span className={s.label}>{baked ? `Pedido · ${readyCount} ${readyCount === 1 ? 'pizza' : 'pizzas'}` : `Pizza ${index + 1}`}</span>
        <strong className={s.price}>{formatBRL(baked ? total : price.total)}</strong>
      </div>
      <button type="button" className={`btn btn-outline ${s.cart}`} onClick={() => ui().openPanel('cart')} aria-label={`Ver pedido (${readyCount} prontas)`}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M3 7h18l-2 12H5L3 7Z" />
          <path d="M8 7a4 4 0 0 1 8 0" />
        </svg>
        {readyCount > 0 && <span className={s.badge}>{readyCount}</span>}
      </button>
      {baked ? (
        <button type="button" className={`btn btn-primary ${s.cta}`} onClick={() => ui().openPanel('cart')} disabled={baking}>
          Fechar pedido
        </button>
      ) : (
        <button type="button" className={`btn btn-primary ${s.cta}`} onClick={() => ui().requestBake()} disabled={baking}>
          {baking ? 'Assando…' : 'Finalizar pizza'}
        </button>
      )}
    </div>
  );
}
