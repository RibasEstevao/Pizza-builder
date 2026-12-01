import { useBuilder } from '../../store/builderStore';
import { useUi } from '../../store/uiStore';
import s from './PizzaTabs.module.css';

export function PizzaTabs() {
  const pizzas = useBuilder((st) => st.pizzas);
  const activeId = useBuilder((st) => st.activeId);
  const setActive = useBuilder((st) => st.setActive);
  const addPizza = useBuilder((st) => st.addPizza);
  const baking = useUi((u) => u.baking);

  return (
    <div className={s.tabs} role="tablist" aria-label="Pizzas do pedido">
      {pizzas.map((p, i) => (
        <button
          key={p.id}
          type="button"
          role="tab"
          aria-selected={p.id === activeId}
          className={`${s.tab} ${p.id === activeId ? s.on : ''}`}
          onClick={() => setActive(p.id)}
          disabled={baking && p.id !== activeId}
          title={p.status === 'baked' ? 'Pizza pronta' : 'Em montagem'}
        >
          Pizza {i + 1}
          {p.status === 'baked' && <span className={s.ready} aria-label="(pronta)" />}
        </button>
      ))}
      <button
        type="button"
        className={s.add}
        onClick={() => {
          const r = addPizza();
          if (!r.ok) useUi.getState().showToast(r.reason, 'warn');
          else useUi.getState().showToast('Nova pizza na mesa. Escolha o molho!');
        }}
        disabled={baking}
        aria-label="Adicionar nova pizza"
        title="Adicionar nova pizza"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
    </div>
  );
}
