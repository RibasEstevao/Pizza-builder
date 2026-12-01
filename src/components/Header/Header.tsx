import { useLayoutEffect, useRef } from 'react';
import { STORE } from '../../data/store';
import { useCart } from '../../hooks/useCart';
import { useUi } from '../../store/uiStore';
import { formatBRL } from '../../utils/format';
import s from './Header.module.css';

export function Header() {
  const ref = useRef<HTMLElement>(null);
  const { readyCount, total, items } = useCart();
  const openPanel = useUi((u) => u.openPanel);

  // Expõe a altura do cabeçalho para o grid ocupar o restante da tela.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = () => document.documentElement.style.setProperty('--header-h', `${el.offsetHeight}px`);
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <header ref={ref} className={s.header}>
      <div className={s.brandRow}>
        <span className={s.brand}>
          <span className={s.dot} aria-hidden="true" />
          {STORE.name}
          <span className={s.tag}>{STORE.tagline}</span>
        </span>
        <button type="button" className={s.cart} onClick={() => openPanel('cart')} aria-label={`Abrir pedido: ${items.length} pizzas, ${readyCount} prontas, total ${formatBRL(total)}`}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M3 7h18l-2 12H5L3 7Z" />
            <path d="M8 7a4 4 0 0 1 8 0" />
          </svg>
          <span>Pedido</span>
          <span className={s.count}>{readyCount}</span>
          <span className={s.total}>{formatBRL(total)}</span>
        </button>
      </div>
      <div className={s.titleRow}>
        <h1 className={`display ${s.title}`}>
          Build your <span className={s.red}>pizza.</span>
        </h1>
        <p className={s.lede}>
          Escolha o molho e arraste os ingredientes até a pizza — ou toque para espalhar.
        </p>
      </div>
    </header>
  );
}
