import { CRUSTS, DOUGHS, SIZES } from '../../data/sizes';
import { PRICES } from '../../data/pricing';
import { sauceById } from '../../data/sauces';
import { useActiveIndex, useActivePizza, useCanUndo } from '../../hooks/usePizzaBuilder';
import { useCart } from '../../hooks/useCart';
import { useBuilder } from '../../store/builderStore';
import { addIngredient, guardEdit } from '../../store/actions';
import { useUi } from '../../store/uiStore';
import type { CrustId, DoughId } from '../../types/pizza';
import { formatBRL, pad2 } from '../../utils/format';
import s from './PizzaSummary.module.css';

export function PizzaSummary({ className = '' }: { className?: string }) {
  const { pizza, price } = useActivePizza();
  const index = useActiveIndex();
  const canUndo = useCanUndo();
  const baking = useUi((u) => u.baking);
  const phase = useUi((u) => u.bakePhase);
  const { total } = useCart();
  const b = useBuilder.getState;
  const baked = pizza.status === 'baked';
  const sauce = sauceById(pizza.sauceId);

  return (
    <aside id="resumo" className={`${s.summary} ${className}`} aria-labelledby="summary-title">
      <div className={s.scroll}>
        <div className={s.head}>
          <span className={`mono ${s.kicker}`}>Pizza {pad2(index + 1)}</span>
          <h2 id="summary-title" className={`display ${s.title}`}>
            Your pizza
          </h2>
          {baked && <span className={s.readyTag}>Pronta</span>}
        </div>

        <div className={s.block}>
          <span className={s.label} id="size-label">
            Tamanho
          </span>
          <div className={s.sizes} role="radiogroup" aria-labelledby="size-label">
            {SIZES.map((sz) => (
              <button
                key={sz.id}
                type="button"
                role="radio"
                aria-checked={pizza.sizeId === sz.id}
                className={`${s.size} ${pizza.sizeId === sz.id ? s.sizeOn : ''}`}
                onClick={() => guardEdit(() => b().setSize(sz.id))}
                disabled={baking}
                title={`${sz.diameterCm} cm · ${sz.slices} fatias · ${formatBRL(PRICES.sizes[sz.id])}`}
              >
                <span className={s.sizeName}>{sz.name}</span>
                <span className={s.sizeCm}>{sz.diameterCm} cm</span>
              </button>
            ))}
          </div>
        </div>

        <dl className={s.rows}>
          <div className={s.row}>
            <dt>
              <label htmlFor="dough">Massa</label>
            </dt>
            <dd>
              <select id="dough" value={pizza.doughId} disabled={baking} onChange={(e) => guardEdit(() => b().setDough(e.target.value as DoughId))}>
                {DOUGHS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                    {PRICES.doughs[d.id] ? ` (+${formatBRL(PRICES.doughs[d.id])})` : ''}
                  </option>
                ))}
              </select>
            </dd>
          </div>
          <div className={s.row}>
            <dt>
              <label htmlFor="crust">Borda</label>
            </dt>
            <dd>
              <select id="crust" value={pizza.crustId} disabled={baking} onChange={(e) => guardEdit(() => b().setCrust(e.target.value as CrustId))}>
                {CRUSTS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {PRICES.crusts[c.id] ? ` (+${formatBRL(PRICES.crusts[c.id])})` : ''}
                  </option>
                ))}
              </select>
            </dd>
          </div>
          <div className={s.row}>
            <dt>Molho</dt>
            <dd className={s.value}>{sauce ? sauce.name : <em>Sem molho</em>}</dd>
          </div>
        </dl>

        <div className={s.toppingsHead}>
          <h3 className={s.label}>Ingredientes</h3>
          {price.toppings.length > 0 && !baked && (
            <button type="button" className={s.clear} onClick={() => guardEdit(() => b().clearToppings())} disabled={baking}>
              Limpar
            </button>
          )}
        </div>
        {price.toppings.length === 0 ? (
          <p className={s.empty}>Nenhum ainda. Arraste ou toque nos ingredientes à esquerda.</p>
        ) : (
          <ul className={s.toppings}>
            {price.toppings.map((t) => (
              <li key={t.ingredientId} className={s.topping}>
                <span className={s.tName}>{t.name}</span>
                <span className={s.stepper}>
                  <button type="button" onClick={() => guardEdit(() => b().removePortion(t.ingredientId))} disabled={baking} aria-label={`Remover uma porção de ${t.name}`}>
                    −
                  </button>
                  <span className={s.qty} aria-label={`${t.portions} porções`}>
                    ×{t.portions}
                  </span>
                  <button type="button" onClick={() => addIngredient(t.ingredientId)} disabled={baking} aria-label={`Adicionar uma porção de ${t.name}`}>
                    +
                  </button>
                </span>
                <span className={s.tPrice}>{formatBRL(t.total)}</span>
                <button type="button" className={s.remove} onClick={() => guardEdit(() => b().removeIngredient(t.ingredientId))} disabled={baking} aria-label={`Tirar ${t.name} da pizza`}>
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        )}
        <dl className={s.breakdown}>
          <div>
            <dt>Pizza {SIZES.find((x) => x.id === pizza.sizeId)?.name.toLowerCase()}</dt>
            <dd>{formatBRL(price.base)}</dd>
          </div>
          {price.dough > 0 && (
            <div>
              <dt>Massa</dt>
              <dd>+ {formatBRL(price.dough)}</dd>
            </div>
          )}
          {price.crust > 0 && (
            <div>
              <dt>Borda</dt>
              <dd>+ {formatBRL(price.crust)}</dd>
            </div>
          )}
          {price.sauce > 0 && (
            <div>
              <dt>Molho</dt>
              <dd>+ {formatBRL(price.sauce)}</dd>
            </div>
          )}
          {price.toppingsTotal > 0 && (
            <div>
              <dt>Ingredientes</dt>
              <dd>+ {formatBRL(price.toppingsTotal)}</dd>
            </div>
          )}
        </dl>
      </div>

      <div className={s.footer}>
        <div className={s.total}>
          <span>Total da pizza</span>
          <strong aria-live="polite">{formatBRL(price.total)}</strong>
        </div>

        {!baked ? (
          <button type="button" className={`btn btn-primary btn-block ${s.cta}`} onClick={() => useUi.getState().requestBake()} disabled={baking}>
            <span>{phase === 'idle' ? 'Finalizar pizza' : 'Assando…'}</span>
            <Arrow />
          </button>
        ) : (
          <>
            <button type="button" className={`btn btn-primary btn-block ${s.cta}`} onClick={() => useUi.getState().openPanel('cart')} disabled={baking}>
              <span>Fechar pedido · {formatBRL(total)}</span>
              <Arrow />
            </button>
            <div className={s.secondary}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  const r = b().addPizza();
                  useUi.getState().showToast(r.ok ? 'Nova pizza na mesa. Escolha o molho!' : r.reason, r.ok ? 'info' : 'warn');
                }}
                disabled={baking}
              >
                + Outra pizza
              </button>
              <button type="button" className="btn btn-outline" onClick={() => b().backToPrep()} disabled={baking}>
                Voltar ao preparo
              </button>
            </div>
          </>
        )}
        <button type="button" className={`btn btn-ghost btn-block ${s.undo}`} onClick={() => guardEdit(() => b().undo())} disabled={!canUndo || baking}>
          Desfazer última alteração
        </button>
      </div>
    </aside>
  );
}

const Arrow = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);
