import { CRUSTS, DOUGHS, SIZES, sizeById, crustById, doughById } from '../../data/sizes';
import { PRICES } from '../../data/pricing';
import { sauceById } from '../../data/sauces';
import { useActiveIndex, useActivePizza, useCanUndo } from '../../hooks/usePizzaBuilder';
import { useCart } from '../../hooks/useCart';
import { useBuilder } from '../../store/builderStore';
import { addIngredient, guardEdit } from '../../store/actions';
import { useUi } from '../../store/uiStore';
import type { CrustId, DoughId } from '../../types/pizza';
import { formatBRL, pad2 } from '../../utils/format';
import { baseWithOptions } from '../../utils/pricing';
import s from './PizzaSummary.module.css';

export function PizzaSummary({ className = '' }: { className?: string }) {
  const { pizza, price } = useActivePizza();
  const index = useActiveIndex();
  const canUndo = useCanUndo();
  const baking = useUi((u) => u.baking);
  const { total } = useCart();
  const b = useBuilder.getState;
  // Durante o forno a pizza já está marcada como assada, mas a tela mostra "Assando".
  const baked = pizza.status === 'baked' && !baking;
  const sauce = sauceById(pizza.sauceId);
  const size = sizeById(pizza.sizeId)!;
  const empty = price.toppings.length === 0;
  const status = baked ? { label: 'Pronta', cls: 'stt-ok' } : baking ? { label: 'Assando', cls: 'stt-hot' } : { label: 'Em montagem', cls: '' };

  return (
    <aside id="resumo" className={`${s.summary} ${baked ? s.isBaked : ''} ${className}`} aria-labelledby="summary-title">
      <div className={s.head}>
        <div>
          <span className={`lb ${s.kicker}`}>Pizza {pad2(index + 1)}</span>
          <h2 id="summary-title" className={`display ${s.title}`}>
            Your pizza
          </h2>
        </div>
        <span className={`stt ${status.cls}`}>{status.label}</span>
      </div>

      <div className={s.scroll}>
        {/* Celular, pizza pronta: resumo em uma linha no lugar dos controles. */}
        <p className={s.bakedLine}>
          {size.name} {size.diameterCm} cm · Massa {doughById(pizza.doughId)?.name.toLowerCase()} · Borda {crustById(pizza.crustId)?.name.toLowerCase()}
          {price.toppings.length > 0 && <> · {price.toppings.map((t) => t.name).join(', ')}</>}
        </p>

        <div className={s.controls}>
          <div>
            <span className={`lb ${s.blockLabel}`} id="size-label">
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
                  <b>{sz.name}</b>
                  <span className="mono">{sz.diameterCm} cm</span>
                </button>
              ))}
            </div>
          </div>

          <div className={s.rows}>
            <label htmlFor="dough">Massa</label>
            <select id="dough" value={pizza.doughId} disabled={baking} onChange={(e) => guardEdit(() => b().setDough(e.target.value as DoughId))}>
              {DOUGHS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                  {PRICES.doughs[d.id] ? ` (+${formatBRL(PRICES.doughs[d.id])})` : ''}
                </option>
              ))}
            </select>
            <label htmlFor="crust">Borda</label>
            <select id="crust" value={pizza.crustId} disabled={baking} onChange={(e) => guardEdit(() => b().setCrust(e.target.value as CrustId))}>
              {CRUSTS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {PRICES.crusts[c.id] ? ` (+${formatBRL(PRICES.crusts[c.id])})` : ''}
                </option>
              ))}
            </select>
            <b>Molho</b>
            <span className={s.value}>{sauce ? sauce.name : <em>Sem molho</em>}</span>
          </div>

          <div className={s.toppings}>
            <div className={s.toppingsHead}>
              <h3>Ingredientes</h3>
              {!empty && !baked && (
                <button type="button" className={s.clear} onClick={() => guardEdit(() => b().clearToppings())} disabled={baking}>
                  Limpar
                </button>
              )}
            </div>
            {empty ? (
              <p className={s.empty}>
                Só molho por enquanto.
                <br />
                Arraste um ingrediente até a pizza.
              </p>
            ) : (
              <ul>
                {price.toppings.map((t) => (
                  <li key={t.ingredientId} className={s.topping}>
                    <span className={s.tName}>{t.name}</span>
                    <span className={s.stepper}>
                      <button type="button" onClick={() => guardEdit(() => b().removePortion(t.ingredientId))} disabled={baking} aria-label={`Remover uma porção de ${t.name}`}>
                        −
                      </button>
                      <b className="mono" aria-label={`${t.portions} porções`}>
                        ×{t.portions}
                      </b>
                      <button type="button" onClick={() => addIngredient(t.ingredientId)} disabled={baking} aria-label={`Adicionar uma porção de ${t.name}`}>
                        +
                      </button>
                    </span>
                    <span className={`mono ${s.tPrice}`}>{formatBRL(t.total)}</span>
                    <button type="button" className={s.remove} onClick={() => guardEdit(() => b().removeIngredient(t.ingredientId))} disabled={baking} aria-label={`Tirar ${t.name} da pizza`}>
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <div className={s.footer}>
        <div className={`mono ${s.breakdown}`}>
          <span>Base {formatBRL(baseWithOptions(price))}</span>
          <span>Ingredientes {formatBRL(price.toppingsTotal)}</span>
        </div>
        <div className={s.total}>
          <b>Total da pizza</b>
          <strong className="display" aria-live="polite">
            {formatBRL(price.total)}
          </strong>
        </div>

        {!baked ? (
          <>
            <button
              type="button"
              className={`btn btn-primary btn-split btn-block ${s.cta}`}
              onClick={() => useUi.getState().requestBake()}
              disabled={baking || empty}
              title={empty ? 'Adicione ao menos um ingrediente' : undefined}
            >
              <span>{baking ? 'Assando…' : 'Finalizar pizza'}</span>
              <span aria-hidden="true">→</span>
            </button>
            <button type="button" className={`btn btn-ghost btn-block ${s.undo}`} onClick={() => guardEdit(() => b().undo())} disabled={!canUndo || baking}>
              Desfazer última alteração
            </button>
          </>
        ) : (
          <>
            <button type="button" className={`btn btn-primary btn-split btn-block ${s.cta}`} onClick={() => useUi.getState().openPanel('cart')} disabled={baking}>
              <span>Fechar pedido · {formatBRL(total)}</span>
              <span aria-hidden="true">→</span>
            </button>
            <div className={s.secondary}>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  const r = b().addPizza();
                  useUi.getState().showToast(r.ok ? 'Nova pizza na mesa. Escolha o molho!' : r.reason, r.ok ? 'info' : 'warn');
                }}
                disabled={baking}
              >
                + Outra pizza
              </button>
              <button type="button" className="btn" onClick={() => b().backToPrep()} disabled={baking}>
                Voltar ao preparo
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
