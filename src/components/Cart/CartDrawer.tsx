import { memo, useEffect, useState } from 'react';
import { crustById, doughById, sizeById } from '../../data/sizes';
import { sauceById } from '../../data/sauces';
import { renderPizzaSnapshot } from '../../engine/pizzaComposer';
import { useCart } from '../../hooks/useCart';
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

  return (
    <Dialog open={open} onClose={close} labelledBy="cart-title" variant="drawer">
      <div className={s.head}>
        <div>
          <span className={`mono ${s.kicker}`}>Seu pedido</span>
          <h2 id="cart-title" className={`display ${s.title}`}>
            Carrinho
          </h2>
        </div>
        <CloseButton onClick={close} />
      </div>
      <ul className={s.list}>
        {items.map(({ pizza, index, price, ready }) => (
          <CartItem key={pizza.id} pizza={pizza} index={index} price={price} ready={ready} onNavigate={close} />
        ))}
      </ul>
      <div className={s.footer}>
        {pendingCount > 0 && (
          <p className={s.note}>
            {pendingCount === 1 ? '1 pizza ainda está' : `${pendingCount} pizzas ainda estão`} em montagem e não {pendingCount === 1 ? 'entra' : 'entram'} no pedido. Toque em <strong>Finalizar pizza</strong> para incluir.
          </p>
        )}
        <div className={s.total}>
          <span>
            Total · {readyCount} {readyCount === 1 ? 'pizza' : 'pizzas'}
          </span>
          <strong>{formatBRL(total)}</strong>
        </div>
        <button type="button" className="btn btn-primary btn-block" disabled={readyCount === 0} onClick={() => openPanel('checkout')}>
          Finalizar pedido
        </button>
        <button
          type="button"
          className="btn btn-outline btn-block"
          onClick={() => {
            const r = useBuilder.getState().addPizza();
            useUi.getState().showToast(r.ok ? 'Nova pizza na mesa. Escolha o molho!' : r.reason, r.ok ? 'info' : 'warn');
            if (r.ok) close();
          }}
        >
          + Montar outra pizza
        </button>
      </div>
    </Dialog>
  );
}

function useSnapshot(pizza: PizzaConfig) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    // Gera a miniatura depois de abrir a gaveta, para a animação não engasgar.
    const t = window.setTimeout(() => setSrc(renderPizzaSnapshot(pizza, 144)), 30);
    return () => window.clearTimeout(t);
  }, [pizza]);
  return src;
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
  const snapshot = useSnapshot(pizza);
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
      <div className={s.thumb}>{snapshot ? <img src={snapshot} alt="" width={72} height={72} /> : <span className={s.thumbPh} />}</div>
      <div className={s.body}>
        <div className={s.row}>
          <h3 className={s.name}>
            Pizza {index + 1} <span>· {size.name} ({size.diameterCm} cm)</span>
          </h3>
          <strong className={s.price}>{formatBRL(price.total)}</strong>
        </div>
        <p className={s.meta}>
          Massa {doughById(pizza.doughId)?.name.toLowerCase()} · Borda {crustById(pizza.crustId)?.name.toLowerCase()} · {sauceById(pizza.sauceId)?.name ?? 'Sem molho'}
        </p>
        <p className={s.meta}>
          {price.toppings.length ? price.toppings.map((t) => `${t.name} ×${t.portions}`).join(', ') : 'Sem ingredientes extras'}
        </p>
        {(price.crust > 0 || price.dough > 0 || price.sauce > 0) && (
          <p className={s.extras}>
            Adicionais: {[price.dough > 0 && `massa ${formatBRL(price.dough)}`, price.crust > 0 && `borda ${formatBRL(price.crust)}`, price.sauce > 0 && `molho ${formatBRL(price.sauce)}`].filter(Boolean).join(' · ')}
          </p>
        )}
        <div className={s.actions}>
          <span className={`${s.status} ${ready ? s.ready : ''}`}>{ready ? 'Pronta' : 'Em montagem'}</span>
          <button type="button" className={s.link} onClick={edit}>
            Editar
          </button>
          <button
            type="button"
            className={`${s.link} ${s.danger}`}
            onClick={() => {
              if (!confirming) return setConfirming(true);
              st().removePizza(pizza.id);
              useUi.getState().showToast(`Pizza ${index + 1} removida do pedido.`);
            }}
          >
            {confirming ? 'Confirmar remoção' : 'Remover'}
          </button>
        </div>
      </div>
    </li>
  );
});
