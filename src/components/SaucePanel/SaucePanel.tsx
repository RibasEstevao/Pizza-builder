import { memo, useMemo } from 'react';
import { PRICES } from '../../data/pricing';
import { SAUCES } from '../../data/sauces';
import { getSauceThumb } from '../../engine/pizzaComposer';
import { selectActivePizza, useBuilder } from '../../store/builderStore';
import { chooseSauce } from '../../store/actions';
import { useUi } from '../../store/uiStore';
import type { Sauce } from '../../types/ingredient';
import { formatBRL } from '../../utils/format';
import p from '../common/panel.module.css';
import s from './SaucePanel.module.css';

export function SaucePanel() {
  const sauceId = useBuilder((st) => selectActivePizza(st).sauceId);
  return (
    <section aria-labelledby="sauce-title">
      <div className={p.sectionHead}>
        <h2 id="sauce-title" className={`display ${p.sectionTitle}`}>
          Sauce
        </h2>
        <span className="lb">Escolha 1</span>
      </div>
      <ul className={s.list}>
        {SAUCES.map((sauce) => (
          <li key={sauce.id}>
            <SauceCard sauce={sauce} selected={sauce.id === sauceId} />
          </li>
        ))}
      </ul>
    </section>
  );
}

const SauceCard = memo(function SauceCard({ sauce, selected }: { sauce: Sauce; selected: boolean }) {
  const thumb = useMemo(() => getSauceThumb(sauce.id), [sauce.id]);
  const price = PRICES.sauces[sauce.id];
  const setHint = useUi((u) => u.setHint);
  return (
    <button
      type="button"
      className={`${s.card} ${selected ? s.selected : ''}`}
      aria-pressed={selected}
      onClick={() => chooseSauce(sauce.id)}
      onMouseEnter={() => setHint(selected ? 'Clique de novo para tirar o molho.' : `Clique para espalhar ${sauce.name.toLowerCase()}.`)}
      onMouseLeave={() => setHint(null)}
      title={sauce.description}
    >
      <img className={s.thumb} src={thumb} alt="" width={30} height={30} />
      <span className={s.text}>
        <span className={s.name}>{sauce.name}</span>
        <span className={s.price}>{price > 0 ? `+ ${formatBRL(price)}` : 'Incluso'}</span>
      </span>
      <span className={s.short} aria-hidden="true">
        {sauce.shortName}
        {!selected && price > 0 && <small> +{price}</small>}
      </span>
      <span className={s.icon} aria-hidden="true">
        {selected ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
            <path d="M12 5v14M5 12h14" />
          </svg>
        )}
      </span>
    </button>
  );
});
