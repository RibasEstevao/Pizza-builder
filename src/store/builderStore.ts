import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { ingredientById, MAX_PIECES_PER_PIZZA } from '../data/ingredients';
import { SAUCES } from '../data/sauces';
import { CRUSTS, DEFAULT_SIZE, DOUGHS, SIZES } from '../data/sizes';
import { constrainPlacement, placementSeed, placePortion } from '../engine/ingredientPlacement';
import type { IngredientId, SauceId } from '../types/ingredient';
import type { OrderRecord } from '../types/order';
import type { CrustId, DoughId, PizzaConfig, SizeId } from '../types/pizza';

export const MAX_PIZZAS = 8;
const HISTORY_LIMIT = 50;

export type ActionResult = { ok: true } | { ok: false; reason: string };

const uid = () => Math.random().toString(36).slice(2, 10);

export function createPizza(): PizzaConfig {
  return {
    id: uid(),
    sizeId: DEFAULT_SIZE,
    doughId: 'tradicional',
    crustId: 'tradicional',
    sauceId: 'tomate',
    portions: {},
    placements: [],
    status: 'prep',
    seed: Math.floor(Math.random() * 2 ** 31),
    rngCounter: 0,
  };
}

interface BuilderState {
  pizzas: PizzaConfig[];
  activeId: string;
  /** Histórico de desfazer por pizza (não persistido). */
  history: Record<string, PizzaConfig[]>;
  lastOrder: OrderRecord | null;

  setActive: (id: string) => void;
  addPizza: () => ActionResult;
  removePizza: (id: string) => void;

  setSize: (id: SizeId) => void;
  setDough: (id: DoughId) => void;
  setCrust: (id: CrustId) => void;
  setSauce: (id: SauceId | null) => void;
  addPortion: (id: IngredientId, focus?: { x: number; y: number }) => ActionResult;
  removePortion: (id: IngredientId) => void;
  removeIngredient: (id: IngredientId) => void;
  movePlacement: (placementId: string, x: number, y: number) => void;
  clearToppings: () => void;
  undo: () => void;

  bake: () => void;
  backToPrep: (id?: string) => void;

  completeOrder: (order: OrderRecord) => void;
  startNewOrder: () => void;
}

/** Aplica uma mudança na pizza ativa, guardando o estado anterior para desfazer. */
function mutateActive(
  get: () => BuilderState,
  set: (partial: Partial<BuilderState>) => void,
  fn: (p: PizzaConfig) => PizzaConfig | null,
) {
  const { pizzas, activeId, history } = get();
  const idx = pizzas.findIndex((p) => p.id === activeId);
  if (idx < 0) return false;
  const current = pizzas[idx];
  const next = fn(current);
  if (!next || next === current) return false;
  const list = pizzas.slice();
  list[idx] = next;
  const stack = [...(history[activeId] ?? []), current].slice(-HISTORY_LIMIT);
  set({ pizzas: list, history: { ...history, [activeId]: stack } });
  return true;
}

/** Ao editar uma pizza já finalizada, ela volta para o preparo. */
const editable = (p: PizzaConfig): PizzaConfig => (p.status === 'baked' ? { ...p, status: 'prep' } : p);

const safeStorage: StateStorage = {
  getItem: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  setItem: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* armazenamento indisponível (modo privado, cota cheia) */
    }
  },
  removeItem: (k) => {
    try {
      localStorage.removeItem(k);
    } catch {
      /* ignore */
    }
  },
};

/** Valida dados vindos do localStorage (ids desconhecidos são descartados). */
export function sanitizePizza(raw: unknown): PizzaConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Partial<PizzaConfig>;
  if (typeof p.id !== 'string') return null;
  const base = createPizza();
  const portions: PizzaConfig['portions'] = {};
  for (const [k, v] of Object.entries(p.portions ?? {})) {
    const ing = ingredientById(k);
    if (ing && typeof v === 'number' && v > 0) portions[ing.id] = Math.min(ing.maxPortions, Math.floor(v));
  }
  const placements = (Array.isArray(p.placements) ? p.placements : []).filter(
    (pl) =>
      pl &&
      ingredientById(pl.ingredientId) &&
      Number.isFinite(pl.x) &&
      Number.isFinite(pl.y) &&
      (portions[pl.ingredientId] ?? 0) > pl.portion,
  );
  return {
    ...base,
    id: p.id,
    sizeId: SIZES.some((s) => s.id === p.sizeId) ? p.sizeId! : base.sizeId,
    doughId: DOUGHS.some((d) => d.id === p.doughId) ? p.doughId! : base.doughId,
    crustId: CRUSTS.some((c) => c.id === p.crustId) ? p.crustId! : base.crustId,
    sauceId: p.sauceId === null ? null : SAUCES.some((s) => s.id === p.sauceId) ? p.sauceId! : base.sauceId,
    portions,
    placements,
    status: p.status === 'baked' ? 'baked' : 'prep',
    seed: typeof p.seed === 'number' ? p.seed : base.seed,
    rngCounter: typeof p.rngCounter === 'number' ? p.rngCounter : 0,
  };
}

const first = createPizza();

export const useBuilder = create<BuilderState>()(
  persist(
    (set, get) => ({
      pizzas: [first],
      activeId: first.id,
      history: {},
      lastOrder: null,

      setActive: (id) => {
        if (get().pizzas.some((p) => p.id === id)) set({ activeId: id });
      },

      addPizza: () => {
        const { pizzas } = get();
        if (pizzas.length >= MAX_PIZZAS) return { ok: false, reason: `Limite de ${MAX_PIZZAS} pizzas por pedido.` };
        const p = createPizza();
        set({ pizzas: [...pizzas, p], activeId: p.id });
        return { ok: true };
      },

      removePizza: (id) => {
        const { pizzas, activeId, history } = get();
        const idx = pizzas.findIndex((p) => p.id === id);
        if (idx < 0) return;
        let list = pizzas.filter((p) => p.id !== id);
        if (list.length === 0) list = [createPizza()];
        const nextActive = activeId === id ? list[Math.min(idx, list.length - 1)].id : activeId;
        const h = { ...history };
        delete h[id];
        set({ pizzas: list, activeId: nextActive, history: h });
      },

      setSize: (id) => mutateActive(get, set, (p) => (p.sizeId === id ? null : { ...editable(p), sizeId: id })),
      setDough: (id) => mutateActive(get, set, (p) => (p.doughId === id ? null : { ...editable(p), doughId: id })),
      setCrust: (id) => mutateActive(get, set, (p) => (p.crustId === id ? null : { ...editable(p), crustId: id })),
      setSauce: (id) => mutateActive(get, set, (p) => (p.sauceId === id ? null : { ...editable(p), sauceId: id })),

      addPortion: (id, focus) => {
        const ing = ingredientById(id);
        if (!ing) return { ok: false, reason: 'Ingrediente desconhecido.' };
        const pizza = get().pizzas.find((p) => p.id === get().activeId);
        if (!pizza) return { ok: false, reason: 'Nenhuma pizza ativa.' };
        const current = pizza.portions[id] ?? 0;
        if (current >= ing.maxPortions) return { ok: false, reason: `Máximo de ${ing.maxPortions} porções de ${ing.shortName}.` };
        if (pizza.placements.length + ing.piecesPerPortion > MAX_PIECES_PER_PIZZA)
          return { ok: false, reason: 'A pizza já está bem cheia — remova algo antes de adicionar mais.' };
        mutateActive(get, set, (p) => {
          const placements = placePortion(ing, p.placements, {
            focus,
            portion: current,
            seed: placementSeed(p.seed, p.rngCounter, id),
            idPrefix: `${id}-${p.rngCounter}`,
          });
          return {
            ...editable(p),
            portions: { ...p.portions, [id]: current + 1 },
            placements: [...p.placements, ...placements],
            rngCounter: p.rngCounter + 1,
          };
        });
        return { ok: true };
      },

      removePortion: (id) =>
        mutateActive(get, set, (p) => {
          const n = p.portions[id] ?? 0;
          if (n <= 0) return null;
          const portions = { ...p.portions };
          if (n === 1) delete portions[id];
          else portions[id] = n - 1;
          return {
            ...editable(p),
            portions,
            placements: p.placements.filter((pl) => !(pl.ingredientId === id && pl.portion === n - 1)),
          };
        }),

      removeIngredient: (id) =>
        mutateActive(get, set, (p) => {
          if (!p.portions[id]) return null;
          const portions = { ...p.portions };
          delete portions[id];
          return { ...editable(p), portions, placements: p.placements.filter((pl) => pl.ingredientId !== id) };
        }),

      movePlacement: (placementId, x, y) =>
        mutateActive(get, set, (p) => {
          const target = p.placements.find((pl) => pl.id === placementId);
          if (!target) return null;
          const moved = constrainPlacement(ingredientById(target.ingredientId)!, target, x, y);
          // A peça movida vai para o topo da sua camada.
          return { ...editable(p), placements: [...p.placements.filter((pl) => pl.id !== placementId), moved] };
        }),

      clearToppings: () =>
        mutateActive(get, set, (p) => (p.placements.length === 0 ? null : { ...editable(p), portions: {}, placements: [] })),

      undo: () => {
        const { pizzas, activeId, history } = get();
        const stack = history[activeId];
        if (!stack?.length) return;
        const prev = stack[stack.length - 1];
        set({
          pizzas: pizzas.map((p) => (p.id === activeId ? prev : p)),
          history: { ...history, [activeId]: stack.slice(0, -1) },
        });
      },

      bake: () => mutateActive(get, set, (p) => (p.status === 'baked' ? null : { ...p, status: 'baked' })),

      backToPrep: (id) => {
        const target = id ?? get().activeId;
        if (id) set({ activeId: id });
        mutateActive(get, set, (p) => (p.id !== target || p.status === 'prep' ? null : { ...p, status: 'prep' }));
      },

      completeOrder: (order) => set({ lastOrder: order }),

      startNewOrder: () => {
        const p = createPizza();
        set({ pizzas: [p], activeId: p.id, history: {}, lastOrder: null });
      },
    }),
    {
      name: 'pizza-builder:v1',
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s) => ({ pizzas: s.pizzas, activeId: s.activeId, lastOrder: s.lastOrder }),
      merge: (persisted, current) => {
        const saved = persisted as Partial<BuilderState> | undefined;
        const pizzas = (saved?.pizzas ?? []).map(sanitizePizza).filter((p): p is PizzaConfig => !!p);
        if (!pizzas.length) return current;
        const activeId = pizzas.some((p) => p.id === saved?.activeId) ? saved!.activeId! : pizzas[0].id;
        return { ...current, pizzas, activeId, lastOrder: saved?.lastOrder ?? null };
      },
    },
  ),
);

/** Seletores com igualdade por referência — componentes só re-renderizam quando a fatia muda. */
export const selectActivePizza = (s: BuilderState) => s.pizzas.find((p) => p.id === s.activeId) ?? s.pizzas[0];
export const selectCanUndo = (s: BuilderState) => (s.history[s.activeId]?.length ?? 0) > 0;
