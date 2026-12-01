import { memo, useMemo, useState } from 'react';
import { INGREDIENT_CATEGORIES, INGREDIENTS } from '../../data/ingredients';
import { getIngredientThumb } from '../../engine/pizzaComposer';
import { useIngredientDrag } from '../../hooks/useIngredientDrag';
import { selectActivePizza } from '../../store/builderStore';
import { useUi } from '../../store/uiStore';
import { guardEdit } from '../../store/actions';
import { useBuilder } from '../../store/builderStore';
import type { Ingredient, IngredientCategory } from '../../types/ingredient';
import { formatBRL } from '../../utils/format';
import { toppingUnitPrice } from '../../utils/pricing';
import p from '../common/panel.module.css';
import s from './ToppingsPanel.module.css';

type Filter = 'todos' | IngredientCategory;

export function ToppingsPanel() {
  const [filter, setFilter] = useState<Filter>('todos');
  const portions = useBuilder((st) => selectActivePizza(st).portions);
  const sizeId = useBuilder((st) => selectActivePizza(st).sizeId);
  const list = filter === 'todos' ? INGREDIENTS : INGREDIENTS.filter((i) => i.category === filter);

  return (
    <section aria-labelledby="toppings-title">
      <div className={p.sectionHead}>
        <h2 id="toppings-title" className={`display ${p.sectionTitle}`}>
          Toppings
        </h2>
        <span className={p.sectionNote}>Arraste ou toque</span>
      </div>
      <div className={s.filters} role="tablist" aria-label="Categorias de ingredientes">
        {[{ id: 'todos' as const, name: 'Todos' }, ...INGREDIENT_CATEGORIES].map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={filter === c.id}
            className={`${s.chip} ${filter === c.id ? s.chipOn : ''}`}
            onClick={() => setFilter(c.id)}
          >
            {c.name}
          </button>
        ))}
      </div>
      <ul className={s.grid}>
        {list.map((ing) => (
          <li key={ing.id}>
            <ToppingCard ing={ing} count={portions[ing.id] ?? 0} price={toppingUnitPrice(ing.id, sizeId)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

const ToppingCard = memo(function ToppingCard({ ing, count, price }: { ing: Ingredient; count: number; price: number }) {
  const thumb = useMemo(() => getIngredientThumb(ing.id), [ing.id]);
  const { onPointerDown, onClick } = useIngredientDrag(ing.id, thumb);
  const setHint = useUi((u) => u.setHint);
  const dragging = useUi((u) => u.dragging === ing.id);
  const full = count >= ing.maxPortions;
  const removeOne = () =>
    guardEdit(() => {
      useBuilder.getState().removePortion(ing.id);
      useUi.getState().showToast(count > 1 ? `Uma porção de ${ing.shortName} a menos.` : `${ing.name} saiu da pizza.`);
    });
  return (
    <div className={s.cardWrap}>
      <button
        type="button"
        className={`${s.card} ${count > 0 ? s.active : ''} ${dragging ? s.dragging : ''}`}
        onPointerDown={onPointerDown}
        onClick={onClick}
        onContextMenu={(e) => e.preventDefault()}
        onMouseEnter={() => setHint(`Arraste ${ing.shortName} até a pizza — ou clique para espalhar.`)}
        onMouseLeave={() => setHint(null)}
        aria-label={`Adicionar ${ing.name}, ${formatBRL(price)} a porção${count ? `, ${count} na pizza` : ''}`}
        aria-disabled={full}
      >
        {count === 0 && (
          <span className={s.grip} aria-hidden="true">
            <svg width="8" height="12" viewBox="0 0 8 12" fill="currentColor">
              <circle cx="2" cy="2" r="1.1" />
              <circle cx="6" cy="2" r="1.1" />
              <circle cx="2" cy="6" r="1.1" />
              <circle cx="6" cy="6" r="1.1" />
              <circle cx="2" cy="10" r="1.1" />
              <circle cx="6" cy="10" r="1.1" />
            </svg>
          </span>
        )}
        {count > 0 && <span className={s.badge} aria-hidden="true">×{count}</span>}
        <img className={s.thumb} src={thumb} alt="" width={44} height={44} draggable={false} />
        <span className={s.name}>{ing.name}</span>
        <span className={s.price}>+ {formatBRL(price)}</span>
      </button>
      {count > 0 && (
        <button
          type="button"
          className={s.minus}
          onClick={removeOne}
          onPointerDown={(e) => e.stopPropagation()}
          aria-label={`Tirar uma porção de ${ing.name} (${count} na pizza)`}
          title="Tirar uma porção"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" aria-hidden="true">
            <path d="M5 12h14" />
          </svg>
        </button>
      )}
    </div>
  );
});
