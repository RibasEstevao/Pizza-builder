import { useEffect, useMemo, useRef, useState } from 'react';
import { ingredientById } from '../../data/ingredients';
import { sizeById } from '../../data/sizes';
import { STORE } from '../../data/store';
import { usingPlaceholders } from '../../engine/assets/manifest';
import { getKraftUrl, getSteelTableUrl } from '../../engine/procedural/sceneTextures';
import { useActivePizza } from '../../hooks/usePizzaBuilder';
import { useBuilder } from '../../store/builderStore';
import { useUi } from '../../store/uiStore';
import { PizzaCanvas } from '../PizzaCanvas/PizzaCanvas';
import { PizzaTabs } from '../PizzaTabs/PizzaTabs';
import s from './PizzaWorkspace.module.css';

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Texturas geradas após a primeira pintura, para não atrasar o carregamento. */
function useSceneTextures() {
  const [urls, setUrls] = useState<{ table?: string; kraft?: string }>({});
  useEffect(() => {
    let alive = true;
    const run = () => {
      void getKraftUrl().then((kraft) => alive && setUrls((u) => ({ ...u, kraft })));
      void getSteelTableUrl().then((table) => alive && setUrls((u) => ({ ...u, table })));
    };
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(run, { timeout: 600 });
    else window.setTimeout(run, 50);
    return () => {
      alive = false;
    };
  }, []);
  return urls;
}

/** Orquestra a animação de forno: fecha a caixa, assa, abre com a pizza pronta. */
function useBakeSequence() {
  const phase = useUi((u) => u.bakePhase);
  const setPhase = useUi((u) => u.setBakePhase);
  const showToast = useUi((u) => u.showToast);
  useEffect(() => {
    const fast = reduced();
    let t = 0;
    if (phase === 'closing') {
      showToast('Fechando a caixa…');
      t = window.setTimeout(() => {
        useBuilder.getState().bake();
        setPhase('baking');
      }, fast ? 50 : 650);
    } else if (phase === 'baking') {
      showToast('Saindo do forno…');
      t = window.setTimeout(() => setPhase('opening'), fast ? 50 : 1500);
    } else if (phase === 'opening') {
      t = window.setTimeout(() => {
        setPhase('idle');
        showToast('Fresquinha, direto do forno. Pizza pronta no pedido!');
      }, fast ? 50 : 650);
    }
    return () => window.clearTimeout(t);
  }, [phase, setPhase, showToast]);
  return phase;
}

function useStatusMessage() {
  const toast = useUi((u) => u.toast);
  const hint = useUi((u) => u.hint);
  const { pizza } = useActivePizza();
  const [visibleToast, setVisibleToast] = useState<typeof toast>(null);
  useEffect(() => {
    if (!toast) return;
    setVisibleToast(toast);
    const t = window.setTimeout(() => setVisibleToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  if (hint) return { text: hint, tone: 'info' as const, key: `h-${hint}` };
  if (visibleToast) return { text: visibleToast.text, tone: visibleToast.tone, key: `t-${visibleToast.id}` };
  let text = 'Escolha um molho ou arraste os ingredientes até a pizza.';
  if (pizza.status === 'baked') text = 'Fresquinha, direto do forno.';
  else if (pizza.placements.length > 0) {
    const last = pizza.placements[pizza.placements.length - 1];
    text = `${ingredientById(last.ingredientId)?.name} na pizza. Arraste uma peça para reposicionar.`;
  } else if (pizza.sauceId) text = 'Agora arraste os ingredientes até a pizza — ou toque para espalhar.';
  return { text, tone: 'info' as const, key: `d-${text}` };
}

export function PizzaWorkspace({ className = '' }: { className?: string }) {
  const { pizza } = useActivePizza();
  const textures = useSceneTextures();
  const phase = useBakeSequence();
  const overPizza = useUi((u) => u.overPizza);
  const dragging = useUi((u) => u.dragging);
  const message = useStatusMessage();
  const size = sizeById(pizza.sizeId)!;
  const placeholders = useMemo(() => usingPlaceholders(), []);
  const liveRef = useRef<HTMLDivElement>(null);

  const closed = phase === 'closing' || phase === 'baking';

  return (
    <section
      className={`${s.ws} ${className}`}
      aria-label="Mesa de preparo"
      style={textures.table ? { backgroundImage: `url(${textures.table})` } : undefined}
    >
      <div className={s.top}>
        <span className={s.label}>
          <span className={s.star} aria-hidden="true">✦</span> Prep table
        </span>
        <PizzaTabs />
      </div>

      <div className={s.stage}>
        <div
          className={`${s.box} ${closed ? s.closed : ''} ${phase === 'baking' ? s.bakingNow : ''}`}
          style={textures.kraft ? ({ '--kraft': `url(${textures.kraft})` } as React.CSSProperties) : undefined}
          data-phase={phase}
        >
          <div className={s.flap} aria-hidden="true" />
          <div className={s.tray}>
            <span className={`${s.wall} ${s.wallTop}`} aria-hidden="true" />
            <span className={`${s.wall} ${s.wallRight}`} aria-hidden="true" />
            <span className={`${s.wall} ${s.wallBottom}`} aria-hidden="true" />
            <span className={`${s.wall} ${s.wallLeft}`} aria-hidden="true" />
            <div className={s.floor}>
              <PizzaCanvas pizza={pizza} />
              <div
                className={`${s.dropRing} ${dragging ? s.dropVisible : ''} ${overPizza ? s.dropActive : ''}`}
                style={{ width: `${size.visualRadius * 100}%` }}
                aria-hidden="true"
              />
            </div>
          </div>
          <div className={s.lid} aria-hidden="true">
            <span className={s.checker} />
            <span className={s.lidBrand}>
              <span className={s.lidStar}>✦</span>
              {STORE.name}
            </span>
            <span className={`${s.checker} ${s.checkerBottom}`} />
          </div>
        </div>
      </div>

      <div className={s.pillWrap}>
        <div ref={liveRef} key={message.key} className={`${s.pill} ${message.tone === 'warn' ? s.warn : ''}`} role="status" aria-live="polite">
          {message.text}
        </div>
      </div>

      {placeholders && (
        <span className={s.placeholderTag} title="Massa e ingredientes já são fotografias. Os molhos ainda são desenhados por código — substitua por fotos em public/assets (ver README).">
          Molhos provisórios
        </span>
      )}
    </section>
  );
}
