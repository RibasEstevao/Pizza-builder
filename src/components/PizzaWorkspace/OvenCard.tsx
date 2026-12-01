import { useActiveIndex } from '../../hooks/usePizzaBuilder';
import { useUi } from '../../store/uiStore';
import s from './OvenCard.module.css';

/** Celular: cartão "No forno" com barra de progresso enquanto a pizza assa (design 1o). */
export function OvenCard() {
  const phase = useUi((u) => u.bakePhase);
  const index = useActiveIndex();
  if (phase === 'idle') return null;
  return (
    <section className={s.card} aria-live="polite">
      <h2 className={`display ${s.title}`}>No forno</h2>
      <p className={s.text}>Pizza {index + 1} assa por alguns segundos. Você pode continuar depois.</p>
      <div className={s.track} aria-hidden="true">
        <span className={s.fill} />
      </div>
      <span className="lb">450 °C</span>
    </section>
  );
}
