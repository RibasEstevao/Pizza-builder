import { memo, useEffect, useState } from 'react';
import { crustById, doughById, sizeById } from '../../data/sizes';
import { useCart } from '../../hooks/useCart';
import { usePizzaSnapshot } from '../../hooks/usePizzaSnapshot';
import { useBuilder } from '../../store/builderStore';
import { useUi } from '../../store/uiStore';
import type { PizzaConfig } from '../../types/pizza';
import { formatBRL } from '../../utils/format';
import type { PriceBreakdown } from '../../utils/pricing';
import { CloseButton, Dialog } from '../common/Dialog';
import s from './CartDrawer.module.css';

export function CartDrawer() {
  const open = useUi((u) => u.panel === 'cart');
  const openPanel = useUi((u) => u.openPanel);
  const { items, readyCount, pendingCount, total } = useCart();
  const close = () => openPanel('none');
  const pending = items.filter((i) => !i.ready);

  return (
    <Dialog open={open} onClose={close} labelledBy="cart-title" variant="drawer">
      <div className={s.head}>
        <div>
          <h2 id="cart-title" className={`display ${s.title}`}>
            Seu pedido
          </h2>
          <span className="lb">
            {items.length} {items.length === 1 ? 'pizza' : 'pizzas'}
          </span>
        </div>
        <CloseButton onClick={close} />
      </div>
      <div className={s.body}>
        <ul className={s.list}>
          {items.map(({ pizza, index, price, ready }) => (
            <CartItem key={pizza.id} pizza={pizza} index={index} price={price} ready={ready} onNavigate={close} />
          ))}
        </ul>
        {pendingCount > 0 && (
          <p className="note">
            {pendingCount === 1 ? `A Pizza ${pending[0].index + 1} ainda está` : `${pendingCount} pizzas ainda estão`} em montagem. Termine e asse antes de fechar o pedido.
          </p>
        )}
      </div>
      <div className={s.footer}>
        <div className={s.total}>
          <b>Total{readyCount !== items.length && readyCount > 0 ? ` · ${readyCount} prontas` : ''}</b>
          <strong className="display">{formatBRL(total)}</strong>
        </div>
        <button type="button" className="btn btn-primary btn-split btn-block" disabled={readyCount === 0} onClick={() => openPanel('checkout')}>
          <span>Finalizar pedido</span>
          <span aria-hidden="true">→</span>
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-block"
          onClick={() => {
            const r = useBuilder.getState().addPizza();
            useUi.getState().showToast(r.ok ? 'Nova pizza na mesa. Escolha o molho!' : r.reason, r.ok ? 'info' : 'warn');
            if (r.ok) close();
          }}
        >
          + Adicionar outra pizza
        </button>
      </div>
    </Dialog>
  );
}

const CartItem = memo(function CartItem({
  pizza,
  index,
  price,
  ready,
  onNavigate,
}: {
  pizza: PizzaConfig;
  index: number;
  price: PriceBreakdown;
  ready: boolean;
  onNavigate: () => void;
}) {
  const snapshot = usePizzaSnapshot(pizza);
  const [confirming, setConfirming] = useState(false);
  const size = sizeById(pizza.sizeId)!;
  const st = useBuilder.getState;

  useEffect(() => {
    if (!confirming) return;
    const t = window.setTimeout(() => setConfirming(false), 3500);
    return () => window.clearTimeout(t);
  }, [confirming]);

  const edit = () => {
    if (pizza.status === 'baked') st().backToPrep(pizza.id);
    else st().setActive(pizza.id);
    onNavigate();
  };

  return (
    <li className={s.item}>
      <div className={s.thumb}>{snapshot ? <img src={snapshot} alt="" width={64} height={64} /> : <span className={s.thumbPh} />}</div>
      <div className={s.info}>
        <div className={s.row}>
          <h3 className={s.name}>Pizza {index + 1}</h3>
          <span className={`stt ${ready ? 'stt-ok' : ''}`}>{ready ? 'Pronta' : 'Em montagem'}</span>
        </div>
        <p className={s.meta}>
          {size.name} {size.diameterCm} cm · {doughById(pizza.doughId)?.name} · Borda {crustById(pizza.crustId)?.name.replace('Recheada com ', '').toLowerCase()}
        </p>
        <p className={s.meta2}>{price.toppings.length ? price.toppings.map((t) => `${t.name}${t.portions > 1 ? ` ×${t.portions}` : ''}`).join(', ') : 'Sem ingredientes extras'}</p>
        <div className={s.actions}>
          <strong className={`mono ${s.price}`}>{formatBRL(price.total)}</strong>
          <button type="button" className={`btn ${s.small}`} onClick={edit}>
            Editar
          </button>
          <button
            type="button"
            className={`btn ${s.small} ${s.danger}`}
            onClick={() => {
              if (!confirming) return setConfirming(true);
              st().removePizza(pizza.id);
              useUi.getState().showToast(`Pizza ${index + 1} removida do pedido.`);
            }}
          >
            {confirming ? 'Confirmar' : 'Remover'}
          </button>
        </div>
      </div>
    </li>
  );
});
