import { lazy, Suspense } from 'react';
import s from './App.module.css';
import { Header } from './components/Header/Header';
import { SaucePanel } from './components/SaucePanel/SaucePanel';
import { ToppingsPanel } from './components/ToppingsPanel/ToppingsPanel';
import { PizzaWorkspace } from './components/PizzaWorkspace/PizzaWorkspace';
import { PizzaSummary } from './components/PizzaSummary/PizzaSummary';
import { MobileBar } from './components/MobileBar/MobileBar';
import { CartDrawer } from './components/Cart/CartDrawer';
import { useUi } from './store/uiStore';
import { OvenCard } from './components/PizzaWorkspace/OvenCard';
import { useActivePizza } from './hooks/usePizzaBuilder';

// O checkout só é carregado quando o cliente vai finalizar o pedido.
const Checkout = lazy(() => import('./components/Checkout/Checkout'));

export default function App() {
  const panel = useUi((u) => u.panel);
  const baking = useUi((u) => u.baking);
  const baked = useActivePizza().pizza.status === 'baked' && !baking;
  return (
    <div className={s.app}>
      <a className={s.skip} href="#resumo">
        Pular para o resumo da pizza
      </a>
      <Header />
      <main className={`${s.builder} ${baking ? s.isBaking : ''} ${baked ? s.isBaked : ''}`}>
        <aside className={`${s.panel} ${s.left}`} aria-label="Molhos e ingredientes">
          <SaucePanel />
          <div className={s.divider} />
          <ToppingsPanel />
        </aside>
        <PizzaWorkspace className={s.center} />
        <OvenCard />
        <PizzaSummary className={`${s.panel} ${s.right}`} />
      </main>
      <MobileBar />
      <CartDrawer />
      {panel === 'checkout' && (
        <Suspense fallback={null}>
          <Checkout />
        </Suspense>
      )}
    </div>
  );
}
